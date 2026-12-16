# PROGRESS — TextHighlighter

> 새 세션에서 "PROGRESS.md 읽고 이어서 해줘" 라고 하면 이 파일부터 읽고 작업을 이어갑니다.
> **세션을 마칠 때마다 아래 '현재 상태 / 다음 할 일 / 최근 세션 로그'를 갱신하세요.**

_최초 생성: 2026-11-26 (자동 수집 정보 기반)_

## 프로젝트 개요
- **설명:** NOTAM HIGHLIGHTER (Offline Ready)  _(출처: README.md)_
- **유형:** iOS, Node/JS, Web(HTML)
- **경로:** `/Volumes/Data/Project/TextHighlighter`
- **먼저 읽을 문서:** `AGENTS.md`, `README.md`

## 현재 상태
- REFILE 연료 차이 배지: RQRD가 앞 페이지로 분리돼도 생성되도록 수정(js/pdf-engine.js), 실제 PDF로 화면 확인은 안 함
- iOS는 웹 pdf-engine.js를 그대로 쓰므로 별도 수정 없음

- 2026-12-09: 북마크 구분선, PAX LOAD 배지, 단일 웨이포인트(AT) 시간 배지, FIR ENTRY α+, 인사말 1개(영어권 제외), 뷰어 텍스트 선택 추가. 실제 PDF/기기 확인은 안 함 (tests/pdf-engine.test.cjs는 기존부터 processedPdfRevision 오류로 실패)

## 다음 할 일
- [ ] 페이지가 나뉜 REFILE PDF에서 배지(+9,000 lbs) 확인 — js/pdf-engine.js

## 주의사항 / 결정된 사항
- 웹(`js/`, `src/`) 로직을 바꾸면 `ios/TextHighlighter/PDFEngine.swift`에도 같은 변경을 수동 반영하고 `tests/native-pdf-engine.swift`로 검증한다. `.github/workflows/ios.yml`이 푸시 시 이를 자동 검사한다.
- iOS 빌드는 푸시된 커밋 기준으로 `scripts/ios-build.sh`를 쓴다.
- iOS 앱은 SwiftUI/PDFKit 네이티브 구현. WebKit·웹 자산 번들링을 다시 도입하지 않는다.
- pdf-engine.js 수정 시 index.html·sw.js의 ?v= 와 CACHE_NAME을 올려야 클라이언트에 반영됨

## 최근 세션 로그
<!-- 최신이 위로. 형식: YYYY-MM-DD — 한 일 / 남은 일 -->
- 2026-12-17 — PDF 리더를 iframe 겹치기 대신 직접 이동으로 변경(겹치기는 iPad 상단 흐림을 못 없앰, PDF 리더 단독은 안 흐림). manifest scope '/', 돌아오기 ✕는 PDFReader app.js(sessionStorage.fromHighlighter) / iPad 확인, 필요 시 홈 화면 재추가
- 2026-12-17 — PDF 리더 상단 그라데이션: 불투명 띠만으로는 남음. 뒤 페이지가 스크롤된 상태라서로 보고, 열 때 뒤 페이지를 display:none·스크롤 0으로 접고 닫을 때 위치 복원 / iPad 확인
- 2026-12-17 — 5번 카드(PDF 리더에서 보기)를 PDF 처리 전에도 항상 표시 / 실기 확인
- 2026-12-16 — 하이라이터 안 PDF 리더 상단 그라데이션(iPad 홈 화면 앱): 뒤 화면 숨김은 유지하고 불투명 띠(.pdf-reader-cap) 복원. 띠를 빼면 흐림이 다시 생김 / 실기 확인
- 2026-12-15 — 상단 흐림 재수정: 흐림의 정체는 상태 표시줄 아래로 비치는 하이라이터 화면(뷰포트 밖이라 오버레이가 못 덮음). 914f0c7의 상단 띠(.pdf-reader-cap) 제거하고, 오버레이가 열린 동안 html에 pdf-reader-open 클래스를 붙여 배경을 #1c1c1e로, 오버레이 외 본문은 visibility:hidden. app ?v=84, css ?v=98, CACHE v128 / 실기 확인
- 2026-12-15 — 하이라이터 안 PDF 리더 전체화면 상단이 흐리게(그라데이션) 보이던 문제: iOS WebKit은 맨 위에 불투명한 고정 띠가 없으면 위쪽 가장자리를 흐리게 처리함. PDF 리더의 #edgeCap과 같은 방식으로 오버레이 맨 위에 불투명 고정 띠(.pdf-reader-cap, 안전영역+12px) 추가. app ?v=83, css ?v=97, CACHE v127 / 실기 확인
- 2026-12-15 — PDF 리더 전체화면의 닫기 버튼을 별도 줄에서 왼쪽 아래 둥근 ✕로 옮겨 위쪽 빈 공간 제거. 5번 카드 배너 아래에 'PDF 리더 앱으로 설치' 링크 추가(Safari로 열어 홈 화면 추가). app ?v=82, css ?v=96, CACHE v126
- 2026-12-15 — 5번 카드 배너 설명 문구(하이라이트한 문서가 이 화면에서 바로 열려요.) 삭제. CACHE v125
- 2026-12-15 — PDF 리더 배너를 누르면 하이라이터 화면 안에서 PDF 리더를 전체화면(iframe, 닫기 버튼)으로 엶. iOS 홈 화면 앱은 앱마다 저장공간이 분리돼 새 탭/Safari로는 문서가 안 넘어가서. 배너 문구에서 홈 화면 추가 안내 제거. app.js ?v=81, css ?v=95, CACHE v124 / 실기 확인
- 2026-12-15 — 5번 카드의 PDF READER·SAVE/SHARE 버튼을 예전 PDF 리더 배너 모양으로 교체(1안 문구: PDF 리더에서 보기 / 하이라이트한 문서가 바로 열려요. 홈 화면에 추가하면 앱처럼 쓸 수 있어요. / 브라우저 공유 → 홈 화면에 추가). 누르면 하이라이트 문서 열림 유지. 저장은 RUN 버튼 자리의 SAVE / SHARE PDF / 실기 확인
- 2026-12-15 — PDF READER 버튼: 처리 완료(또는 복원) 때 결과 PDF를 같은 도메인 PDF 리더 보관함(IndexedDB 'pdfreader')에 넣고, 누르면 localStorage.openTabs에 넣어 PDF 리더가 그 문서를 열린 탭으로 시작. outinletter.github.io에서만 동작(pages.dev는 다른 도메인) / 실기 확인, PDF 리더 저장 구조 바뀌면 같이 수정
- 2026-12-15 — 상단 PDF 리더 배너(및 standalone 전환 스크립트) 삭제, 5번 PROCESSED DOCUMENT 카드의 OPEN PROCESSED PDF 버튼을 PDF 리더 링크(새 탭)로 대체 / 실기 확인
- 2026-12-15 — RUN ENGINE 처리 완료 후 저장 팝업(savePromptModal) 자동 표시 제거. iOS는 원래 팝업 없음 / 실기 확인
- 2026-12-15 — 화면 하단 앱 목록(More apps) 삭제. 상단 아이콘 3개는 유지 / 실기 확인
- 2026-12-14 — FIR 배지는 'FIR ENTRY HH:MMZ'로(α+만 삭제) 웹·iOS / 실기 확인
- 2026-12-14 — 날씨 섹션 출발·도착 공항 배지: 공항 역할(DEP/DEST, NOTAM 1 태그 포함) 기준으로 CFP ETD/ETA 시간 사용. FIR ENTRY α+ 글자 삭제해 시간만(Helvetica로 통일) 웹·iOS / 실기 확인
- 2026-12-13 — 배지 글꼴 통일: 캔버스로 그리는 배지(FIR ENTRY α 등)도 공항 이름 배지와 같은 Helvetica 일반체로, 한글만 한글 글꼴로 대체 / 실기 확인
- 2026-12-13 — PDF 리더 배너: iOS 홈 화면 앱에서 x-safari- 주소가 '유효하지 않은 주소'로 떠서 iOS 분기 제거, 일반 링크(target=_blank)로 열기. Android intent는 유지 / 실기 확인
- 2026-12-13 — 상단 SkyAtlas Pilot 아이콘을 'SkyAtlas Web'으로 바꾸고 링크를 웹 버전(outinletter.github.io/skyatlas-web/)으로, 새 창(target=_blank)에서 열기 / 실기 확인
- 2026-12-13 — PDF 리더 배너 문구 '브라우저에서 홈 화면에 추가', 홈 화면 앱에서 누르면 기본 브라우저로 열기(iOS는 x-safari-, Android는 intent) / 실기 확인
- 2026-12-13 — REST TIME 배지를 HOLD TIME(FOD 줄) 바로 아래로 이동, HOLD 없으면 기존 2ND 줄 / 실기 확인
- 2026-12-13 — 배지 글자 9→8, 모두 일반체(웹 Helvetica·캔버스 400, iOS systemFont) / 실기 확인
- 2026-12-13 — 오프라인 pdf.worker 로드 실패 원인: 같은 도메인(outinletter.github.io)의 PDF Reader 서비스 워커가 다른 앱 캐시를 지움. sw.js는 자기 캐시(notam-highlighter-*)만 지우도록 수정 / pdfreader sw.js도 같은 수정 필요
- 2026-12-13 — CFP FOD 줄 오른쪽에 HOLD TIME 배지(FOD 시간 - ALTN 시간 - FINAL RES 30분x130%) 웹·iOS 추가 / 실제 PDF·iOS 빌드 확인
- 2026-12-13 — WEATHER BRIEFING에서 ALTN 공항 이름 배지 추가(웹: NOTAM 1 [ALTN] 이름을 TAF 줄 이름 배지로, iOS: 날씨 섹션 [ALTN] 줄에 'ALTN 이름' 배지) / 실제 PDF·iOS 빌드 확인
- 2026-12-11 — 상단 PDF 리더(웹앱) 배너 추가, 조종사 앱 3개는 왼쪽 세로 배치(860px 미만은 가로) / 폰 실기 확인
- 2026-12-11 — 상단 앱 아이콘은 팝업 없이 App Store로 바로 연결 / 없음
- 2026-12-11 — 조종사용 앱 3개(SkyAtlas·ThreatBrief·CrewClocks)를 웹 상단으로 이동 / 없음
- 2026-12-10 — 웹 하단에 배포 앱 4개 추가(ThreatBrief·PilotNote·CrewClocks·LiteRec) / 없음
- 2026-11-26 — REFILE 배지 페이지 분리 대응 / 실기 확인 남음
- 2026-11-26 — PROGRESS.md 생성
