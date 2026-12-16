/**
 * Application UI Handlers & State Management
 */

let resolvedWorkerUrl = '';
let libsReady = false;

const PRESETS=['3 PCT','A/C','ACTUAL','AGTOW','ALERT LEVEL','ALTN','AMD','AMEND','AMDT','APMS','APPLY','789','781','CAUTION','CCF','CDL','CFP PLAN','CHANGES','CLOSURE','CRZ','DIFFERENCE','DISC','DO NOT USE','EDTO','EFB','ELDW','EMERGENCY','ENTRY POINT','ERA','ETP','EXC SKED','FOD','FOM','ILS','KAL','KE NOT','KE ROUTE','LDW','MEL','MINIMA','MOD TURB','MTOW','NO AFFECTED','NO KE','NO COMPANY','NO OPS RTE', 'NOT TO','OUT OF SERVICE','OUTAGE','OVC','RA','REFILE','RQRD','RUNWAY','SH','TAKE OFF WEIGHT','TOW','TRIP','TS','UNRELIABLE','UNSERVICEABLE','WX DEV'];

let activeHlColorRGB = [1.0, 0.45, 0.65];
window.activeHlColorRGB = activeHlColorRGB;

// Default marker mode: highlight
let highlightMode = 'highlight';
let customLineHighlight = false;
window.customLineHighlight = customLineHighlight;

let sel=new Set(), custom=[], pdfBytes=null, fname='document', done=false, outBytes=null;
let detectedAirports = [];
let iataAirports = [];
let bmEnabled = false;
let processingMode = 'keywords';
let bookmarkPolicy = 'generate';
let extractedFileDate = '';
let extractedFlightNum = '';
let extractedAcReg = '';
let extractedRoute = '';

async function updateCommitVersion() {
  try {
    const response = await fetch('https://api.github.com/repos/outinletter/texthighlighter/commits/main', {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store'
    });
    if (!response.ok) return;
    const commit = await response.json();
    const hash = commit?.sha?.slice(0, 7);
    if (hash) document.getElementById('commitVersion')?.replaceChildren(hash);
  } catch (error) {
    console.info('Commit version update unavailable while offline.');
  }
}

function canRun(){return (sel.size>0 || bmEnabled) && pdfBytes!==null;}
function updRun(){document.getElementById('runBtn').className='action-btn run-btn'+(canRun()?' active':'');}
function handleBtn(){if(done)dlPDF();else runHL();}

function invalidateResult() {
  done = false;
  updRun();
}

function setStatus(cls,txt){
  const b=document.getElementById('sb');
  b.className='status-bar'+(cls?' '+cls:'');
  document.getElementById('st').textContent=txt;
}

function selectColor(name, rgbArray) {
    activeHlColorRGB = rgbArray;
    window.activeHlColorRGB = rgbArray;

    document.querySelectorAll('.color-chip').forEach(chip => chip.classList.remove('active'));
    document.getElementById('chip-' + name).classList.add('active');

    invalidateResult();
}

function setHighlightMode(mode) {
  highlightMode = mode === 'highlight' ? 'highlight' : 'underline';

  document.querySelectorAll('input[name="markerMode"]').forEach(input => {
    input.checked = input.value === highlightMode;
  });

  invalidateResult();
}

function setCustomMode(mode) {
  customLineHighlight = mode === 'line';
  window.customLineHighlight = customLineHighlight;
  document.querySelectorAll('input[name="customMode"]').forEach(input => {
    input.checked = input.value === mode;
  });
  invalidateResult();
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.crossOrigin = 'anonymous';
    s.onload = () => resolve(src);
    s.onerror = () => reject(new Error('Failed to load: ' + src));
    document.head.appendChild(s);
  });
}

async function initLibraries() {
  try {
    if (!window.pdfjsLib) await loadScript('./vendor/pdf.min.js');
    resolvedWorkerUrl = './vendor/pdf.worker.min.js';
    if (!window.PDFLib) await loadScript('./vendor/pdf-lib.min.js');
  } catch (err) {
    console.error('Local PDF library load failed:', err);
    setStatus('error', 'Failed to load local PDF libraries.');
    return;
  }

  if (!window.pdfjsLib || !window.PDFLib) {
    setStatus('error', 'Required PDF libraries are unavailable.');
    return;
  }

  if (window.location.protocol === 'file:') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = '';
  } else {
    pdfjsLib.GlobalWorkerOptions.workerSrc = resolvedWorkerUrl || './vendor/pdf.worker.min.js';
  }

  libsReady = true;
  setStatus('ready', 'Engine ready. Upload PDF to start.');
}

function updBadge(){
  const t=sel.size,el=document.getElementById('selCount');
  const customCount = custom.filter(word => sel.has(word)).length;
  const presetCount = PRESETS.filter(word => sel.has(word) && !custom.includes(word)).length;
  el.textContent = custom.length ? `${presetCount} + ${customCount}` : t;
  el.title = `기본 키워드 ${presetCount}개 / 사용자 키워드 ${customCount}개 (쉼표 구분, 중복 제외)`;
  const allWords = new Set([...PRESETS, ...custom]);
  el.className='badge-count'+(t>0&&[...allWords].every(word => sel.has(word))?' all':'');
}

function toggleDD(){
  const m=document.getElementById('dropMenu'),b=document.getElementById('dropBtn');
  const o=m.style.display==='none';
  m.style.display=o?'block':'none';
  b.classList.toggle('open',o);
}

function toggleAllWords(){
  const selectAll = [...new Set([...PRESETS, ...custom])].some(word => !sel.has(word));
  PRESETS.forEach((w, i) => {
    selectAll ? sel.add(w) : sel.delete(w);
    const checkbox = document.getElementById(`p${i}`);
    if (checkbox) checkbox.checked = selectAll;
  });
  custom.forEach(w => selectAll ? sel.add(w) : sel.delete(w));
  document.querySelectorAll('#customWordList input').forEach(input => { input.checked = selectAll; });
  const button = document.getElementById('toggleAllWords');
  if (button) button.textContent = selectAll ? 'Deselect All' : 'Select All';
  updBadge();
  invalidateResult();
}

function syncCustomWordSelection(word) {
  sel.add(word);
  const index = custom.indexOf(word);
  const checkbox = index >= 0 ? document.getElementById(`cw${index}`) : null;
  if (checkbox) checkbox.checked = true;
}

function addCustom(){
  const inp=document.getElementById('cwInput');
  const words = inp.value.split(',').map(w=>w.replace(/\s+/g, ' ').trim().toUpperCase()).filter(w=>w);

  words.forEach(w => {
    // custom 배열에 없으면 추가 (화면 태그 표시용)
    if(!custom.includes(w)) {
      custom.push(w);
    }
    // sel Set에 추가 (실제 하이라이트 대상)
    syncCustomWordSelection(w);

    // 만약 PRESETS에 있는 단어라면, 해당 체크박스도 찾아 체크해줌 (UI 동기화)
    const presetIndex = PRESETS.indexOf(w);
    if (presetIndex !== -1) {
      const checkbox = document.getElementById(`p${presetIndex}`);
      if (checkbox) checkbox.checked = true;
    }
  });

  inp.value='';
  renderCustomWordOptions();
  custom.forEach(syncCustomWordSelection);
  renderTags();
  updBadge();
  invalidateResult();
}

function renderTags(){
  const list=document.getElementById('tagList');list.innerHTML='';
  list.style.display = custom.length ? '' : 'none';
  const tc=[['#eee5c9','#403a2b'],['#d0e5d7','#2c4034'],['#ebd5dc','#45333b'],['#d1e3eb','#2d3c45'],['#ecddcf','#45382d'],['#dfd6eb','#3c3348']];
  const tagFrag = document.createDocumentFragment();
  custom.forEach((w,i)=>{
    const[bg,fg]=tc[i%tc.length];
    const t=document.createElement('div');t.className='tag';
    t.style.cssText=`background:${bg};color:${fg}`;
    t.innerHTML=`${w}<span class="tag-remove" onclick="rmCustom(${i})">✕</span>`;
    tagFrag.appendChild(t);
  });
  list.appendChild(tagFrag);
}

function renderCustomWordOptions(){
  const list = document.getElementById('customWordList');
  if (!list) return;
  list.innerHTML = custom.length ? '<div class="menu-section">CUSTOM WORDS</div>' : '';
  custom.forEach((word, index) => {
    const item = document.createElement('div');
    item.className = 'menu-item';
    item.innerHTML = `<input type="checkbox" id="cw${index}" ${sel.has(word) ? 'checked' : ''}><label for="cw${index}" style="cursor:pointer;flex:1">${word}</label>`;
    item.querySelector('input').addEventListener('change', event => {
      event.target.checked ? sel.add(word) : sel.delete(word);
      updBadge(); invalidateResult();
    });
    list.appendChild(item);
  });
}

function rmCustom(i){sel.delete(custom[i]);custom.splice(i,1);renderCustomWordOptions();renderTags();updBadge();invalidateResult();}

function loadFile(file){
  bookmarkPolicy = 'generate';
  document.querySelector('input[name="bookmarkPolicy"][value="generate"]').checked = true;
  fname=file.name.replace(/\.pdf$/i,'');
  document.getElementById('fileName').textContent=file.name;
  document.getElementById('uploadArea').classList.add('has-file');
  pdfBytes=null; done=false; outBytes=null; 
  detectedAirports=[]; iataAirports=[];
  extractedFileDate = ''; extractedFlightNum = ''; extractedAcReg = ''; extractedRoute = '';
  document.getElementById('pdfOpenMessage').textContent = '';
  updRun();
  setStatus('processing','Loading local memory dump...');
  const r=new FileReader();
  r.onload=e=>{
    const loadedBytes=new Uint8Array(e.target.result);
    pdfBytes=loadedBytes;
    updRun();
    setStatus('ready',`${file.name} loaded. Press RUN to start with automatic auto-decoding.`);
  };
  r.onerror=()=>{
    setStatus('error','Failed to read local document.');
  };
  r.readAsArrayBuffer(file);
}

let processedPdfViewerWindow = null;
let pendingProcessedPdfBuffer = null;
let pendingProcessedPdfName = '';
let processedPdfViewerReady = false;
let lastProcessedPdfBytes = null;
let lastProcessedPdfName = '';
let processedPdfRevision = 0;

function getAvailableProcessedPdf() {
  if (done && outBytes) return { bytes: outBytes, name: processedPdfDownloadName() };
  if (lastProcessedPdfBytes) return { bytes: lastProcessedPdfBytes, name: lastProcessedPdfName };
  return null;
}

// PDF 리더(outinletter.github.io/pdfreader)는 같은 도메인이라 IndexedDB·localStorage를 함께 쓴다.
// 처리된 문서를 PDF 리더 보관함에 넣어 두고, PDF READER를 누르면 그 문서가 열린 탭으로 시작하게 한다.
const PDF_READER_SHARED = location.hostname === 'outinletter.github.io';
let pdfReaderReadyId = '';
let pdfReaderSaving = Promise.resolve();
function prepareForPdfReader() {
  const processed = getAvailableProcessedPdf();
  if (!PDF_READER_SHARED || !processed || !window.indexedDB) return;
  pdfReaderSaving = new Promise(resolve => {
  const id = `${processed.name}|${processed.bytes.byteLength}|0`;
  const request = indexedDB.open('pdfreader', 1);
  request.onupgradeneeded = () => {
    const db = request.result;
    db.createObjectStore('files', { keyPath: 'id' });
    db.createObjectStore('meta', { keyPath: 'id' });
  };
  request.onsuccess = () => {
    const db = request.result;
    const tx = db.transaction(['files', 'meta'], 'readwrite');
    const file = new File([processed.bytes], processed.name, { type: 'application/pdf' });
    tx.objectStore('files').put({ id, blob: file });
    const metaStore = tx.objectStore('meta');
    metaStore.get(id).onsuccess = event => {
      if (!event.target.result) metaStore.put({ id, name: processed.name, size: file.size, opened: Date.now(), lastPage: 1, fit: 'width', scale: 1.2, rot: 0, annots: [], bms: [] });
    };
    tx.oncomplete = () => { pdfReaderReadyId = id; db.close(); resolve(); };
    tx.onerror = () => { db.close(); resolve(); };
  };
  request.onerror = () => resolve();
  });
}
window.prepareForPdfReader = prepareForPdfReader;

function openInPdfReader() {
  if (!pdfReaderReadyId) return;
  try {
    const state = JSON.parse(localStorage.openTabs || 'null') || {};
    const ids = (state.ids || []).filter(id => id !== pdfReaderReadyId);
    ids.push(pdfReaderReadyId);
    localStorage.openTabs = JSON.stringify({ ids, active: pdfReaderReadyId });
  } catch (error) {
    console.warn('Could not hand the processed PDF to PDF Reader.', error);
  }
}

async function openPdfReaderInApp(event) {
  if (!PDF_READER_SHARED) return;
  event.preventDefault();
  await pdfReaderSaving;
  openInPdfReader();
  const scrollY = window.scrollY;
  const overlay = document.createElement('div');
  overlay.className = 'pdf-reader-overlay';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'pdf-reader-close';
  close.textContent = '✕';
  close.setAttribute('aria-label', '닫기');
  const frame = document.createElement('iframe');
  frame.src = 'https://outinletter.github.io/pdfreader/';
  frame.title = 'PDF 리더';
  close.addEventListener('click', () => { overlay.remove(); document.body.style.overflow = ''; document.documentElement.classList.remove('pdf-reader-open'); window.scrollTo(0, scrollY); });
  // iOS는 맨 위에 불투명한 고정 띠가 없으면 위쪽 가장자리를 흐리게 처리한다.
  const cap = document.createElement('div');
  cap.className = 'pdf-reader-cap';
  overlay.append(cap, close, frame);
  document.body.append(overlay);
  document.body.style.overflow = 'hidden';
  document.documentElement.classList.add('pdf-reader-open');
  window.scrollTo(0, 0);
}

async function restoreProcessedPdf() {
  try {
    const restoreRevision = processedPdfRevision;
    const record = await window.processedPdfStore?.load();
    if (!record?.buffer || restoreRevision !== processedPdfRevision || done) return;
    lastProcessedPdfBytes = new Uint8Array(record.buffer);
    lastProcessedPdfName = record.name || 'processed_highlighted.pdf';
    const card = document.getElementById('previewCard');
    card.style.display = 'flex';
    card.style.flexDirection = 'column';
    document.getElementById('pdfOpenMessage').textContent = 'Previous processed document restored.';
    prepareForPdfReader();
  } catch (error) {
    console.warn('Could not restore the previous processed PDF.', error);
  }
}

function openPdfViewerWindow() {
  const cloudflarePages = location.hostname === 'texthighlighter.pages.dev' || location.hostname.endsWith('.pages.dev');
  processedPdfViewerWindow = window.open(cloudflarePages ? './pdf-viewer' : './pdf-viewer.html', '_blank');
  processedPdfViewerReady = false;
  if (!processedPdfViewerWindow) {
    document.getElementById('pdfOpenMessage').textContent = 'Your browser blocked the new tab. Allow pop-ups for this site, then tap OPEN PROCESSED PDF.';
  }
  return processedPdfViewerWindow;
}

function deliverProcessedPdfToViewer() {
  if (!pendingProcessedPdfBuffer || !processedPdfViewerReady || !processedPdfViewerWindow || processedPdfViewerWindow.closed) return;
  const buffer = pendingProcessedPdfBuffer;
  const name = pendingProcessedPdfName;
  pendingProcessedPdfBuffer = null;
  pendingProcessedPdfName = '';
  const targetOrigin = window.location.origin === 'null' ? '*' : window.location.origin;
  processedPdfViewerWindow.postMessage({ type: 'load-processed-pdf', buffer, name }, targetOrigin, [buffer]);
  document.getElementById('pdfOpenMessage').textContent = '';
}

function openProcessedPdfInNewPage() {
  const processed = getAvailableProcessedPdf();
  if (!processed) return;
  if (!processedPdfViewerWindow || processedPdfViewerWindow.closed) openPdfViewerWindow();
  if (!processedPdfViewerWindow) return;
  pendingProcessedPdfBuffer = processed.bytes.slice().buffer;
  pendingProcessedPdfName = processed.name;
  document.getElementById('pdfOpenMessage').textContent = 'Opening the processed PDF in a new tab…';
  deliverProcessedPdfToViewer();
}

function handlePdfViewerMessage(event) {
  const sameOrigin = event.origin === window.location.origin || (window.location.origin === 'null' && event.origin === 'null');
  if (!sameOrigin || !processedPdfViewerWindow || event.source !== processedPdfViewerWindow || event.data?.type !== 'pdf-viewer-ready') return;
  processedPdfViewerReady = true;
  const processed = getAvailableProcessedPdf();
  if (processed) {
    pendingProcessedPdfBuffer = processed.bytes.slice().buffer;
    pendingProcessedPdfName = processed.name;
  }
  deliverProcessedPdfToViewer();
}

function processedPdfDownloadName() {
  let routeCode = '';
  if (detectedAirports && detectedAirports.length === 2) routeCode = `_${detectedAirports[0]}_${detectedAirports[1]}`;
  else if (iataAirports && iataAirports.length === 2) routeCode = `_${iataAirports[0]}_${iataAirports[1]}`;
  const routeSuffix = extractedRoute ? `_${extractedRoute}` : '';
  if (extractedFileDate && extractedFlightNum) return `${extractedFileDate}_${extractedFlightNum}${routeSuffix}${routeCode}_highlighted.pdf`;
  if (extractedFlightNum) return `${extractedFlightNum}${routeSuffix}${routeCode}_highlighted.pdf`;
  return `${fname}_highlighted.pdf`;
}

function dlPDF(){
  const processed = getAvailableProcessedPdf();
  if (!processed) return;
  if (window.webkit?.messageHandlers?.savePDF) {
    const reader = new FileReader();
    reader.onload = () => window.webkit.messageHandlers.savePDF.postMessage({
      name: processed.name,
      data: reader.result.split(',')[1]
    });
    reader.onerror = () => setStatus('error', 'Failed to read PDF for saving.');
    reader.readAsDataURL(new Blob([processed.bytes], { type: 'application/pdf' }));
    return;
  }
  window.savePdfFile(processed.bytes, processed.name).catch(e => setStatus('error', 'Failed to write PDF: ' + e.message));
}

function showSavePrompt() {
  const modal = document.getElementById('savePromptModal');
  if (!modal || !getAvailableProcessedPdf()) return;
  document.getElementById('savePromptName').textContent = getAvailableProcessedPdf().name;
  modal.hidden = false;
}

function hideSavePrompt() {
  document.getElementById('savePromptModal').hidden = true;
}

function visitorId() {
  try {
    let id = localStorage.getItem('visitorId');
    if (!id) { id = crypto.randomUUID(); localStorage.setItem('visitorId', id); }
    return id;
  } catch (e) { return ''; }
}

function connectVisitorCount() {
  const el = document.getElementById('visitorCount');
  if (!el || !('WebSocket' in window) || !/^https?:$/.test(location.protocol)) return;
  let retry = 0;
  const open = () => {
    let socket;
    try { socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/visitors?vid=${visitorId()}`); } catch (e) { return; }
    socket.onmessage = event => {
      try {
        const { live, week } = JSON.parse(event.data);
        if (live > 0) { el.textContent = `실시간 ${live} · 주간 ${week}`; el.hidden = false; retry = 0; }
      } catch (e) {}
    };
    socket.onclose = () => {
      el.hidden = true;
      if (retry < 6) setTimeout(open, Math.min(30000, 2000 * 2 ** retry++));
    };
  };
  open();
}

// 이벤트 리스너 바인딩 및 초기화
document.addEventListener('DOMContentLoaded', () => {
  restoreProcessedPdf();
  initLibraries();
  window.addEventListener('message', handlePdfViewerMessage);
  document.getElementById('openProcessedPdfButton')?.addEventListener('click', openProcessedPdfInNewPage);
  document.getElementById('pdfReaderLink')?.addEventListener('click', openPdfReaderInApp);
  const settingsCard = document.getElementById('highlightSettingsHeading').closest('.card');
  const resizeTagBox = () => {
    document.getElementById('tagList').style.height = `${Math.ceil(settingsCard.getBoundingClientRect().height)}px`;
  };
  new ResizeObserver(resizeTagBox).observe(settingsCard);
  resizeTagBox();
  updateCommitVersion();
  connectVisitorCount();
  document.getElementById('savePromptSave').addEventListener('click', () => { hideSavePrompt(); dlPDF(); });
  document.getElementById('savePromptClose').addEventListener('click', hideSavePrompt);
  document.querySelectorAll('input[name="bookmarkPolicy"]').forEach(input => input.addEventListener('change', e => {
    if (!e.target.checked) return;
    bookmarkPolicy = e.target.value;
    invalidateResult();
  }));

  const pl = document.getElementById('presetList');
  const frag = document.createDocumentFragment();
  PRESETS.forEach((w, i) => {
    const d = document.createElement('div');
    d.className = 'menu-item';
    d.innerHTML = `<input type="checkbox" id="p${i}"><label for="p${i}" style="cursor:pointer;flex:1">${w}</label>`;
    d.querySelector('input').addEventListener('change', e => {
      e.target.checked ? sel.add(w) : sel.delete(w);
      updBadge(); invalidateResult();
    });
    frag.appendChild(d);
  });
  pl.appendChild(frag);
  renderCustomWordOptions();

  document.querySelectorAll('input[name="engineMode"]').forEach(modeInput => {
    modeInput.addEventListener('change', e => {
      if (!e.target.checked) return;
      processingMode = e.target.value;
      bmEnabled = processingMode === 'bookmarks';
      if(processingMode === 'keywords'){
        PRESETS.forEach(w=>sel.add(w));
        pl.querySelectorAll('input').forEach(c=>c.checked=true);
        custom.forEach(w=>sel.add(w));
      } else {
        sel.clear();
        pl.querySelectorAll('input').forEach(c=>c.checked=false);
      }
      updBadge(); invalidateResult();
    });
  });
  PRESETS.forEach(w => sel.add(w));
  pl.querySelectorAll('input').forEach(c => c.checked = true);
  updBadge();

  setHighlightMode('highlight');
  document.querySelectorAll('input[name="markerMode"]').forEach(input => {
    input.addEventListener('change', event => setHighlightMode(event.target.value));
  });
  document.querySelectorAll('input[name="customMode"]').forEach(input => {
    input.addEventListener('change', event => setCustomMode(event.target.value));
  });

  document.getElementById('cwInput').addEventListener('keydown', e => {
    if(e.key === 'Enter') addCustom();
  });

  const ua = document.getElementById('uploadArea');
  const fi = document.getElementById('fi');

  ua.addEventListener('click', e => {
    if(e.target.id !== 'fi') fi.click();
  });

  fi.addEventListener('change', e => {
    if(e.target.files[0]) {
      loadFile(e.target.files[0]);
      e.target.value = ''; 
    }
  });

  ua.addEventListener('dragover', e => { e.preventDefault(); ua.style.borderColor='#3b82f6'; });
  ua.addEventListener('dragleave', () => { ua.style.borderColor=''; });
  ua.addEventListener('drop', e => {
    e.preventDefault(); ua.style.borderColor='';
    if(e.dataTransfer.files[0]?.type === 'application/pdf') loadFile(e.dataTransfer.files[0]);
  });

  document.addEventListener('click', e => {
    if(!e.target.closest('.dropdown-wrap')){
      document.getElementById('dropMenu').style.display='none';
      document.getElementById('dropBtn').classList.remove('open');
    }
  });
});

