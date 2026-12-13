const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../js/pdf-engine.js'), 'utf8');
const context = vm.createContext({ console: { log() {} } });
const cut = (from, to) => source.slice(source.indexOf(from), source.indexOf(to));
vm.runInContext(cut('const PAX_CLASS_LABELS', '/** Map CFP waypoint names'), context);
vm.runInContext(cut('const FIR_GREETINGS = {', 'function firEntryTime(') .replace(/async function drawRightBadgeLine[\s\S]*$/, ''), context);

// Passenger load factor
assert.equal(JSON.stringify(context.paxLoadFromText('BUSINESS 22/23 ECONOMY 228/254')), JSON.stringify(['BIZ 96%', 'ECO 90%']));
const detected = context.detectPassengerLoad([{ text: 'BUSINESS 22/23' }, { text: 'x' }, { text: 'ECONOMY 228/254' }]);
assert.equal(detected.text, 'PAX LOAD  BIZ 96% / ECO 90%');
assert.equal(detected.line.text, 'ECONOMY 228/254');
assert.equal(context.detectPassengerLoad([{ text: 'no pax here' }]), null);
assert.equal(context.paxLoadFromText('ECONOMY 300/254').length, 0, 'Over capacity is not a load factor');

// FOD hold time: FOD - ALTN - 30min x 130%
assert.equal(context.fodHoldBadge('FOD 12345 02.07\nALTN/RKTU 0063 00.24 0108 0105'), 'HOLD TIME 01:04');
assert.equal(context.fodHoldBadge('FOD 12345 01.00\nALTN/RKTU 0063 00.24'), 'HOLD TIME -00:03');
assert.equal(context.fodHoldBadge('FOD 12345 02.07'), null);

// Single waypoint times
const map = new Map([['NYMPH', '04.20'], ['57N30', '03.55']]);
assert.equal(JSON.stringify(context.singleWaypointTimes('AT NYMPH (SR8)', map, [], '')), JSON.stringify(['04.20']));
assert.equal(JSON.stringify(context.singleWaypointTimes('- BE AWARE OF HIGH SR AT 57N30 (SR8)', map, [], '')), JSON.stringify(['03.55']));
assert.equal(JSON.stringify(context.singleWaypointTimes('FROM NYMPH TO 57N30', map, [], '')), JSON.stringify([]));
assert.equal(JSON.stringify(context.singleWaypointTimes('AT LEAST ONE', map, [], '')), JSON.stringify([]));

// Greetings: one good-day-level phrase, none for English-speaking FIRs
assert.equal(JSON.stringify(context.firGreeting('RJJJ')), JSON.stringify(['Konnichiwa (곤니치와)']));
assert.equal(JSON.stringify(context.firGreeting('EDGG')), JSON.stringify(['Guten Tag (구텐 탁)']));
for (const fir of ['KZNY', 'CZEG', 'EGTT', 'YMMM', 'NZZC', 'EISN']) assert.equal(JSON.stringify(context.firGreeting(fir)), JSON.stringify([]), fir);
assert.equal(context.firEntryLabel('12:34Z'), 'FIR ENTRY α+12:34Z');
console.log('Dispatch badge checks passed');
