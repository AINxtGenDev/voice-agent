import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = (name) => readFileSync(new URL(`../public/${name}`, import.meta.url), 'utf8');
const source = (name) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');

// --- Wording: the operator page is German only -------------------------------------------------

// English function words, and the English words of the former page. None is a German word, and none
// occurs in a product or brand name. "not" and "start" are left out: "Not" and "Start" are German.
const english = new RegExp(`\\b(${[
  'the', 'and', 'your', 'you', 'with', 'this', 'that', 'are', 'been', 'could', 'please', 'is', 'to', 'of', 'for', 'when', 'only',
  'customer', 'customers', 'contact', 'contacts', 'save', 'saved', 'saving', 'delete', 'deleted', 'selected', 'select', 'choose',
  'loading', 'loaded', 'topic', 'mobile', 'number', 'product', 'permission', 'evidence', 'reference', 'recorded', 'documented',
  'calling', 'call', 'blocked', 'available', 'unavailable', 'microphone', 'connected', 'connecting', 'connection', 'ended',
  'stopped', 'stopping', 'ready', 'elapsed', 'usage', 'reported', 'assistant', 'voice', 'local', 'prototype', 'example', 'enter',
  'records', 'failed', 'request', 'check', 'checking', 'again', 'try', 'unable', 'denied', 'allow', 'access', 'speak', 'german',
  'finalization', 'unconfirmed', 'confirmed', 'provisional', 'paused', 'interrupted', 'invalid', 'session', 'received', 'waiting',
  'cancelled', 'heartbeat', 'duration', 'reached', 'finishing', 'conversation', 'before', 'begin', 'headphones', 'quiet', 'room',
  'invented', 'names', 'synthetic', 'examples', 'charges', 'documentation', 'development', 'database', 'exists', 'already',
  'unknown', 'placed', 'provider', 'configured', 'telephone', 'activation', 'requires', 'required', 'earlier', 'closure',
  'reconciliation', 'model', 'knowledge', 'busy',
].join('|')})\\b`, 'iu');

// Every quoted text in a script that can be wording: two or more words, or one capitalised word (a badge label).
// Comments and the code inside ${…} are left out. Lower-case single words are identifiers and state codes.
function wording(script) {
  const code = script.replace(/\/\*[\s\S]*?\*\//gu, '').replace(/\/\/.*$/gmu, '');
  return [...code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/gu)]
    .map(([, single, double, template]) => (single ?? double ?? template).replace(/\$\{[^}]*\}/gu, ' ').trim())
    .filter((text) => /\S\s+\S/u.test(text) || /^\p{Lu}\p{Ll}+$/u.test(text));
}

test('the operator page is worded in German only', () => {
  const html = page('index.html');
  const texts = [
    ...[...html.matchAll(/>([^<]+)</gu)].map(([, text]) => text.trim()).filter(Boolean),
    ...[...html.matchAll(/\b(?:placeholder|title|aria-label|alt)="([^"]*)"/gu)].map(([, text]) => text),
    ...wording(page('app.js')), ...wording(page('customers.js')),
  ];
  assert.ok(texts.length > 150, `the texts were found (${texts.length})`);
  for (const text of texts) assert.doesNotMatch(text, english, `English wording on the operator page: ${text}`);
  assert.match(html, /<html lang="de">/u);
});

test('the check for English wording recognises the former page', () => {
  for (const text of ['Save customer', 'Delete selected customer', 'Start voice test', 'Example Customer', 'Ended', 'Ready',
    'Enter the full name of the customer', 'Microphone live. Speak German whenever ready.', 'Not documented — calling blocked',
    'Earlier call closure requires reconciliation.', 'Telephone provider is not configured.']) assert.match(text, english, text);
  for (const text of ['In Not geraten', 'Beim Start des Tests', 'HPE AUSTRIA / MARKETING AGENT', 'HPE Private Cloud AI',
    'HPE Storage Alletra MP X10000', 'HPE Aruba Networking CX 6300', 'Dokumentation zur GPT-Live-Verbindung']) assert.doesNotMatch(text, english, text);
  assert.deepEqual(wording(`a("Two words"); b('Ended'); c('idle'); d(\`\${x} Kontakte geladen.\`); // 'a comment'`), ['Two words', 'Ended', 'Kontakte geladen.']);
});

test('the reasons the server gives for a blocked call are German, because the page shows them as they arrive', () => {
  const reasons = [...source('server.mjs').matchAll(/reason: '([^']+)'/gu)].map(([, text]) => text);
  assert.ok(reasons.length >= 2, 'the reasons were found in server.mjs');
  for (const reason of reasons) assert.doesNotMatch(reason, english, reason);
});

test('the microphone test leaves its initial badge once the server is idle', () => {
  // app.js replaces the badge with "Bereit" only while it shows one of its waiting phases.
  const initial = /<span id="phase" class="badge">([^<]+)<\/span>/u.exec(page('index.html'));
  const checking = /const waiting = \{ checking: '([^']+)'/u.exec(page('app.js'));
  assert.ok(initial, 'index.html has the phase badge');
  assert.ok(checking, 'app.js names its waiting phases');
  assert.equal(initial[1], checking[1]);
});

test('every call state the server can report has German wording on the page', () => {
  const telephony = source('telephony.mjs');
  const labels = (name) => {
    const object = new RegExp(`const ${name} = \\{([^}]+)\\}`, 'u').exec(page('customers.js'));
    assert.ok(object, `customers.js has ${name}`);
    return new Set([...object[1].matchAll(/(?:'([a-z-]+)'|([a-z]+)): '/gu)].map(([, quoted, bare]) => quoted ?? bare));
  };
  const listed = (pattern) => pattern.exec(telephony)?.[1].match(/[a-z-]+/gu) ?? [];
  const callStates = new Set([
    ...listed(/const terminal = new Set\(\[([^\]]+)\]\)/u),
    ...listed(/const rank = \{([^}]+)\}/u),
    ...[...telephony.matchAll(/(?:call\.state = |\bstate: )'([a-z-]+)'/gu)].map(([, state]) => state),
  ]);
  const liveStates = new Set([...telephony.matchAll(/liveState(?: =|:) '([a-z-]+)'/gu)].map(([, state]) => state));
  assert.ok(callStates.size >= 12 && liveStates.size >= 6, 'the states were found in telephony.mjs');
  assert.deepEqual([...callStates].filter((state) => !labels('callStates').has(state)), []);
  assert.deepEqual([...liveStates].filter((state) => !labels('liveStates').has(state)), []);
});

// --- Behaviour: the page scripts run against a small fake page and a fake fetch -----------------

const realSetTimeout = globalThis.setTimeout;
const realSetInterval = globalThis.setInterval;
const tick = (ms = 5) => new Promise((resolve) => realSetTimeout(resolve, ms));
const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
let serial = 0;

async function load(script, { fetch, getUserMedia, RTCPeerConnection = function () {} } = {}) {
  const html = page('index.html');
  const elements = new Map();
  const element = (id) => ({
    id, textContent: (id && new RegExp(`id="${id}"[^>]*>([^<]*)<`, 'u').exec(html)?.[1]) || '', value: '', disabled: false, hidden: false, checked: false,
    listeners: {}, children: [], dataset: {}, attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; }, removeAttribute(name) { delete this.attributes[name]; },
    addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); },
    fire(type) { return Promise.all((this.listeners[type] ?? []).map((listener) => listener({ preventDefault() {} }))); },
    focus() {}, reset() {}, play: async () => {}, append(child) { this.children.push(child); }, replaceChildren() { this.children = []; },
  });
  globalThis.document = {
    hidden: false, visibilityState: 'visible', activeElement: null, addEventListener() {},
    getElementById(id) { if (!elements.has(id)) elements.set(id, element(id)); return elements.get(id); },
    createElement: () => element(null),
  };
  globalThis.window = { addEventListener() {}, confirm: () => true, isSecureContext: true, RTCPeerConnection };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { mediaDevices: { getUserMedia }, sendBeacon() {} } });
  Object.assign(globalThis, { fetch, RTCPeerConnection, MediaStream: function () {} });
  // The scripts poll with setInterval and guard with long timeouts; neither may keep the test process alive.
  // The polling callbacks are kept: el.poll() runs them once, as the timer would.
  const intervals = [];
  globalThis.setInterval = (callback) => { intervals.push(callback); return 0; };
  globalThis.setTimeout = (...args) => { const timer = realSetTimeout(...args); timer.unref(); return timer; };
  try { await import(`${new URL(`../public/${script}`, import.meta.url).href}?load=${++serial}`); await tick(); }
  finally { Object.assign(globalThis, { setInterval: realSetInterval, setTimeout: realSetTimeout }); }
  const document = globalThis.document;
  const el = (id) => document.getElementById(id);
  el.poll = async () => { for (const callback of intervals) callback(); await tick(); };
  return el;
}

const contact = { id: 'contact-1', name: 'Maria Muster', mobile: '+436641234567', product: 'HPE Private Cloud AI', contactAllowed: true, permissionNote: '', recordedAt: '2026-12-20T15:00:00.000Z' };

// customers.js with one callable contact selected; `calls` answers POST /api/calls, `status` is the call the server reports.
async function contactsPage({ calls, status = () => null, routes = {} }) {
  const requests = [];
  const el = await load('customers.js', { fetch: async (path, options = {}) => {
    if (options.method === 'POST') requests.push(path);
    if (routes[path]) return routes[path](options);
    if (path === '/api/topics') return json(200, { topics: [] });
    if (path === '/api/customers' && options.method !== 'POST') return json(200, { customers: [contact] });
    if (path === '/api/calling-status') return json(200, { configured: true, provider: 'twilio', reason: null, call: status() });
    if (path === '/api/calls') return calls();
    throw new TypeError('Failed to fetch');
  } });
  el('customer-select').value = contact.id;
  el('topic-select').value = 'hpe-private-cloud-ai';
  await el('topic-select').fire('change');
  return { el, requests };
}

test('a call start without an answer says the outcome is unknown and does not suggest another attempt', async () => {
  let ringing = null;
  const { el, requests } = await contactsPage({ calls: async () => { ringing = { id: 'c', state: 'ringing', liveState: 'not-started', finalized: false }; throw new TypeError('Failed to fetch'); }, status: () => ringing });
  assert.equal(el('activate-agent').disabled, false, 'the page was ready to call');
  await el('activate-agent').fire('click');
  assert.deepEqual(requests, ['/api/calls']);
  assert.match(el('customer-status').textContent, /Ob der Anruf gestartet wurde, ist ungeklärt/u);
  assert.doesNotMatch(el('customer-status').textContent, /\b(unten|oben)\b/u, 'the call line is directly above this message, not below it');
  assert.equal(el('customer-status').dataset.tone, 'error');
  assert.doesNotMatch(el('customer-status').textContent, /erneut|nicht erreichbar/u, 'the call may be ringing');
  assert.match(el('calling-status').textContent, /^Anruf: läutet\. Sprachdienst: nicht gestartet\./u);
  assert.equal(el('activate-agent').disabled, true);
});

test('a repeated request that the server answers with a finished call is not reported as a started call', async () => {
  const failed = { id: 'c', state: 'failed', liveState: 'not-started', finalized: true };
  const { el } = await contactsPage({ calls: async () => json(200, { call: failed }), status: () => failed });
  await el('activate-agent').fire('click');
  assert.equal(el('customer-status').textContent, 'Kein neuer Anruf. Diese Anfrage ist bereits abgeschlossen: fehlgeschlagen.');
});

test('an accepted call start is reported as started', async () => {
  let dialing = null;
  const { el } = await contactsPage({ calls: async () => { dialing = { id: 'c', state: 'dialing', liveState: 'not-started', finalized: false }; return json(201, { call: dialing }); }, status: () => dialing });
  await el('activate-agent').fire('click');
  assert.match(el('customer-status').textContent, /^Anruf gestartet\./u);
  assert.equal(el('customer-status').dataset.tone, '', 'a started call is not shown as an error');
  assert.match(el('calling-status').textContent, /^Anruf: wird gewählt\./u);
});

test('a call whose start the provider did not confirm is not worded as an ended call', async () => {
  let unconfirmed = null;
  const { el } = await contactsPage({ calls: async () => {
    unconfirmed = { id: 'c', state: 'unconfirmed', liveState: 'not-started', finalized: false };
    return json(502, { error: 'Telephone provider could not confirm call creation. Check call status before retrying.' });
  }, status: () => unconfirmed });
  await el('activate-agent').fire('click');
  assert.match(el('customer-status').textContent, /^Der Telefonanbieter hat den Anruf nicht bestätigt\./u);
  assert.match(el('calling-status').textContent, /^Anruf: unbestätigt\. Sprachdienst: nicht gestartet\./u);
  assert.doesNotMatch(el('calling-status').textContent, /Ende/u);
});

test('the contact form validates in German itself, and a save without a valid answer is worded in German', async () => {
  const el = await load('customers.js', { fetch: async (path, options = {}) => {
    if (path === '/api/customers' && options.method === 'POST') return { ok: false, status: 502, json: async () => { throw new SyntaxError('Unexpected token <'); } };
    if (path === '/api/customers') return json(200, { customers: [] });
    return json(200, path === '/api/topics' ? { topics: [] } : { configured: true, provider: 'twilio', reason: null, call: null });
  } });
  assert.equal(el('customer-status').textContent, 'Noch keine Kontakte. Unten den ersten Kontakt speichern.');
  assert.equal(el('form-status').textContent, '', 'the form has said nothing yet');
  el('customer-name').value = 'Maria Muster';
  el('customer-mobile').value = '0664 123';
  await el('customer-form').fire('submit');
  // The form reports next to its own button; the line under the call buttons keeps its text.
  assert.match(el('form-status').textContent, /Mobilnummer mit Ländervorwahl/u, 'the page validates in German itself');
  assert.equal(el('form-status').dataset.tone, 'error');
  assert.equal(el('customer-status').textContent, 'Noch keine Kontakte. Unten den ersten Kontakt speichern.');
  assert.deepEqual([el('customer-name').attributes['aria-invalid'], el('customer-mobile').attributes['aria-invalid']], [undefined, 'true'], 'only the wrong field is marked');
  await el('customer-mobile').fire('input');
  assert.equal(el('customer-mobile').attributes['aria-invalid'], undefined, 'typing clears the mark');
  el('customer-mobile').value = '+43 664 1234567';
  await el('customer-form').fire('submit');
  assert.equal(el('form-status').textContent, 'Keine gültige Antwort vom Server. Verbindung prüfen und erneut versuchen.');
  assert.equal(el('form-status').dataset.tone, 'error');
  assert.equal(el('customer-mobile').attributes['aria-invalid'], undefined);
});

test('the form names the field that is wrong, renews the marks on every attempt, and marks a number that is already saved', async () => {
  const el = await load('customers.js', { fetch: async (path, options = {}) => {
    if (path === '/api/customers' && options.method === 'POST') return json(409, { error: 'A customer with this mobile number already exists.' });
    if (path === '/api/customers') return json(200, { customers: [] });
    return json(200, path === '/api/topics' ? { topics: [] } : { configured: true, provider: 'twilio', reason: null, call: null });
  } });
  const marks = () => [el('customer-name').attributes['aria-invalid'], el('customer-mobile').attributes['aria-invalid']];
  await el('customer-form').fire('submit');
  assert.match(el('form-status').textContent, /^Bitte einen Namen und eine Mobilnummer/u);
  assert.deepEqual(marks(), ['true', 'true']);
  el('customer-name').value = 'Maria Muster'; // Set without typing, as a password manager or autofill does.
  await el('customer-form').fire('submit');
  assert.match(el('form-status').textContent, /^Bitte die Mobilnummer mit Ländervorwahl eingeben/u);
  assert.deepEqual(marks(), [undefined, 'true'], 'the corrected field loses its mark on the next attempt');
  el('customer-name').value = '';
  el('customer-mobile').value = '+436641234567';
  await el('customer-form').fire('submit');
  assert.equal(el('form-status').textContent, 'Bitte einen Namen eingeben.');
  assert.deepEqual(marks(), ['true', undefined]);
  el('customer-name').value = 'Maria Muster';
  await el('customer-form').fire('submit');
  assert.equal(el('form-status').textContent, 'Ein Kontakt mit dieser Mobilnummer ist bereits gespeichert.');
  assert.deepEqual(marks(), [undefined, 'true'], 'the duplicate number is marked');
});

test('while the first answer about the telephone provider is pending, the page says so and does not report an unknown status', async () => {
  let answer;
  const pending = new Promise((resolve) => { answer = resolve; });
  const el = await load('customers.js', { fetch: async (path) => {
    if (path === '/api/calling-status') return pending;
    return json(200, path === '/api/topics' ? { topics: [] } : { customers: [contact] });
  } });
  const choose = async () => { el('customer-select').value = contact.id; el('topic-select').value = 'hpe-private-cloud-ai'; await el('topic-select').fire('change'); };
  await choose();
  assert.equal(el('calling-status').textContent, 'Telefonanbieter wird geprüft …');
  assert.equal(el('calling-status').dataset.tone, '');
  assert.equal(el('activate-agent').disabled, true, 'no call can start before the status is known');
  answer({ ok: false, status: 503, json: async () => ({ error: 'unavailable' }) });
  await tick();
  await choose();
  assert.equal(el('calling-status').textContent, 'Anrufstatus unbekannt. Neue Anrufe bleiben gesperrt.');
  assert.equal(el('calling-status').dataset.tone, 'error');
  assert.deepEqual([el('activate-agent').disabled, el('delete-customer').disabled], [true, true], 'an unknown status blocks calling and deleting');
});

test('the regular poll settles the call status even while the contact list is still loading', async () => {
  const el = await load('customers.js', { fetch: async (path) => {
    if (path === '/api/customers') return new Promise(() => {});
    return json(200, path === '/api/topics' ? { topics: [] } : { configured: false, provider: null, reason: 'Telefonanbieter ist nicht eingerichtet.', call: null });
  } });
  assert.equal(el('calling-status').textContent, 'Telefonanbieter wird geprüft …', 'the page start waits for the list as well');
  await el.poll();
  assert.equal(el('calling-status').textContent, 'Telefonanbieter ist nicht eingerichtet. Es kann kein Anruf gestartet werden.');
  assert.equal(el('calling-status').dataset.tone, 'error', 'a page that cannot call does not look ready');
});

test('the call line is written only when it changes, because it is a live region and is rendered with every poll', async () => {
  const { el } = await contactsPage({ calls: async () => json(500, {}) });
  const line = el('calling-status');
  let writes = 0;
  let text = line.textContent;
  Object.defineProperty(line, 'textContent', { get: () => text, set: (value) => { writes++; text = value; } });
  await el.poll();
  await el.poll();
  assert.equal(writes, 0, 'unchanged text is not written again');
  assert.equal(text, 'Bereit. „Anruf starten“ ruft den ausgewählten Kontakt an.');
});

test('the two message lines of the contacts card do not contradict each other', async () => {
  const saved = { ...contact, id: 'contact-2', name: 'Max Muster', mobile: '+436601234567' };
  let dialing = null;
  const { el } = await contactsPage({
    calls: async () => { dialing = { id: 'c', state: 'dialing', liveState: 'not-started', finalized: false }; return json(201, { call: dialing }); },
    status: () => dialing,
    routes: { '/api/customers': (options) => (options.method === 'POST' ? json(201, { customer: saved }) : json(200, { customers: [contact] })) },
  });
  assert.equal(el('customer-status').textContent, '1 Kontakt geladen.');
  el('customer-name').value = saved.name;
  el('customer-mobile').value = saved.mobile;
  await el('customer-form').fire('submit');
  assert.equal(el('form-status').textContent, 'Kontakt gespeichert. Es wurde kein Anruf gestartet.', 'the save is reported next to the save button');
  assert.equal(el('form-status').dataset.tone, '');
  assert.equal(el('customer-status').textContent, '2 Kontakte geladen.', 'the size of the list is no longer out of date');
  el('customer-select').value = contact.id;
  await el('activate-agent').fire('click');
  assert.match(el('customer-status').textContent, /^Anruf gestartet\./u);
  assert.equal(el('form-status').textContent, '', '"no call was started" is gone once a call starts');
});

test('a message about a call or a deletion is not replaced by the size of the list', async () => {
  const { el } = await contactsPage({ calls: async () => json(500, {}), routes: {
    '/api/customers/delete': async () => json(409, { error: 'A call is active or unresolved.' }),
    '/api/customers': (options) => (options.method === 'POST' ? json(201, { customer: { ...contact, id: 'contact-2' } }) : json(200, { customers: [contact] })),
  } });
  await el('delete-customer').fire('click');
  assert.equal(el('customer-status').textContent, 'Löschen gesperrt, solange ein Anruf läuft oder ungeklärt ist.');
  assert.equal(el('customer-status').dataset.tone, 'error');
  el('customer-name').value = 'Max Muster';
  el('customer-mobile').value = '+436601234567';
  await el('customer-form').fire('submit');
  assert.equal(el('customer-status').textContent, 'Löschen gesperrt, solange ein Anruf läuft oder ungeklärt ist.', 'the save did not wipe the error');
});

test('failures to load the list and to stop a call take the error tone', async () => {
  const running = { id: 'c', state: 'in-progress', liveState: 'active', finalized: false };
  const { el } = await contactsPage({ calls: async () => json(500, {}), status: () => running, routes: {
    '/api/customers': async () => { throw new TypeError('Failed to fetch'); },
    '/api/calls/stop': async () => json(502, { error: 'Provider did not confirm.' }),
  } });
  assert.match(el('customer-status').textContent, /^Kontakte konnten nicht geladen werden\./u);
  assert.equal(el('customer-status').dataset.tone, 'error');
  assert.equal(el('stop-call').disabled, false);
  await el('stop-call').fire('click');
  assert.match(el('customer-status').textContent, /^Ende des Anrufs nicht bestätigt\./u);
  assert.equal(el('customer-status').dataset.tone, 'error');
});

test('the introduction preview shows a sentence only for a chosen topic', async () => {
  const opening = 'Guten Tag! Darf ich mit Ihnen ein Gespräch zum Thema HPE Private Cloud AI führen?';
  const pageWith = (topics) => load('customers.js', { fetch: async (path) => {
    if (path === '/api/topics') return topics();
    return json(200, path === '/api/customers' ? { customers: [] } : { configured: true, provider: 'twilio', reason: null, call: null });
  } });
  const el = await pageWith(async () => json(200, { topics: [{ id: 'hpe-private-cloud-ai', opening }] }));
  const hint = el('opening-preview').textContent;
  assert.match(hint, /^Sobald ein Thema gewählt ist/u, 'no topic is chosen, so no topic is named');
  assert.doesNotMatch(page('index.html'), /id="opening-preview">[^<]*HPE /u, 'the page does not start with one topic\'s sentence');
  el('topic-select').value = 'hpe-private-cloud-ai';
  await el('topic-select').fire('change');
  assert.equal(el('opening-preview').textContent, opening);
  el('topic-select').value = '';
  await el('topic-select').fire('change');
  assert.equal(el('opening-preview').textContent, hint);

  const failed = await pageWith(async () => { throw new TypeError('Failed to fetch'); });
  failed('topic-select').value = 'hpe-private-cloud-ai';
  await failed('topic-select').fire('change');
  assert.equal(failed('opening-preview').textContent, 'Die Vorstellung zu diesem Thema konnte nicht geladen werden.');

  // A topic chosen (or restored by the browser) before the topics have arrived.
  let arrive;
  const slow = await pageWith(() => new Promise((resolve) => { arrive = resolve; }));
  slow('topic-select').value = 'hpe-private-cloud-ai';
  await slow('topic-select').fire('change');
  assert.equal(slow('opening-preview').textContent, 'Die Vorstellung wird geladen …', 'a pending answer is not reported as a failure');
  arrive(json(200, { topics: [{ id: 'hpe-private-cloud-ai', opening }] }));
  await tick();
  assert.equal(slow('opening-preview').textContent, opening, 'the sentence appears once the topics arrive');
});

// app.js up to the request that creates the session, with a microphone and a peer connection that do nothing.
async function microphoneTest({ session, getUserMedia, status = { state: 'idle', maxDurationSeconds: 60 } }) {
  const stream = { getTracks: () => [{ stop() {} }], getAudioTracks: () => [{}] };
  const peer = function () {
    return { iceGatheringState: 'complete', connectionState: 'new', localDescription: { sdp: 'v=0 fake' }, addEventListener() {}, removeEventListener() {}, addTrack() {}, close() {},
      createDataChannel: () => ({ readyState: 'connecting', addEventListener() {}, send() {}, close() {} }), createOffer: async () => ({}), setLocalDescription: async () => {}, setRemoteDescription: async () => {} };
  };
  const el = await load('app.js', { RTCPeerConnection: peer, getUserMedia: getUserMedia ?? (async () => stream), fetch: async (path) => {
    if (path === '/api/session') return session();
    if (path === '/api/version') return json(200, { version: '0.0.0', releaseDate: '2026-12-20', liveModel: 'm', knowledgeVersion: 'k' });
    return typeof status === 'function' ? status() : json(200, status);
  } });
  if (status.state === 'idle') assert.equal(el('phase').textContent, 'Bereit', 'the idle server replaced the initial badge');
  assert.equal(el('app-version').textContent, 'Version 0.0.0 · 2026-12-20 · Modell m · Wissensstand k');
  el('test-permission').checked = true;
  el('topic-select').value = 'hpe-private-cloud-ai';
  await el('test-permission').fire('change');
  await el('start').fire('click');
  await tick(20);
  return el;
}

test('a microphone test that OpenAI rejects shows the provider code, the only diagnostic there is', async () => {
  const el = await microphoneTest({ session: async () => json(502, { error: 'OpenAI rejected session creation (insufficient_quota). Check model access and billing.' }) });
  assert.equal(el('phase').textContent, 'Keine Verbindung');
  assert.equal(el('status').textContent, 'Der Sprachdienst hat den Start abgelehnt (insufficient_quota). Modellzugang und Abrechnung bei OpenAI prüfen.');
  assert.deepEqual([el('phase').dataset.tone, el('status').dataset.tone], ['error', 'error']);
});

test('a microphone test that failed to start keeps its message when the server still reports an earlier test as closed', async () => {
  // The server keeps the state `closed` and the usage of the last test until the next one starts.
  const earlier = { state: 'closed', id: 'earlier-test', usage: { seconds: 12.3 }, maxDurationSeconds: 60 };
  const el = await microphoneTest({ status: earlier, getUserMedia: async () => { throw Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' }); } });
  assert.equal(el('phase').textContent, 'Keine Verbindung');
  assert.match(el('status').textContent, /^Der Mikrofonzugriff wurde verweigert\./u, 'the reason stays readable');
  assert.equal(el('usage').textContent, 'Nicht verfügbar', 'the earlier test\'s usage is not shown for this attempt');
  await el.poll();
  assert.equal(el('phase').textContent, 'Keine Verbindung', 'later polls with the same earlier test change nothing');
});

const denied = async () => { throw Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' }); };
const closedTest = (id, seconds) => json(200, { state: 'closed', id, usage: { seconds }, maxDurationSeconds: 60 });

test('after a failed start, a test that closes later is shown: a session the server ran is not hidden', async () => {
  // The answer to the start request can be lost while the server creates the session and later closes it.
  let answer = () => closedTest('earlier-test', 12.3);
  const el = await microphoneTest({ status: () => answer(), getUserMedia: denied });
  assert.equal(el('phase').textContent, 'Keine Verbindung');
  answer = () => closedTest('test-of-this-attempt', 4.5);
  await el.poll();
  assert.equal(el('phase').textContent, 'Beendet');
  assert.equal(el('usage').textContent, '4,5 s · endgültig', 'its usage is reported');
  assert.equal(el('phase').dataset.tone, '');
});

test('after a failed start and an unreachable server, the page leaves "Server nicht erreichbar" when the server answers again', async () => {
  let answer = () => closedTest('earlier-test', 12.3);
  const el = await microphoneTest({ status: () => answer(), getUserMedia: denied });
  answer = () => { throw new TypeError('Failed to fetch'); };
  await el.poll();
  assert.equal(el('phase').textContent, 'Server nicht erreichbar');
  assert.equal(el('phase').dataset.tone, 'error');
  answer = () => closedTest('earlier-test', 12.3);
  await el.poll();
  assert.equal(el('phase').textContent, 'Beendet', 'the error badge does not stay while the start button is enabled');
  assert.equal(el('phase').dataset.tone, '');
});

test('a test cancelled before the session exists keeps "Abgebrochen" when the server still reports an earlier test as closed', async () => {
  let release;
  const waiting = new Promise((resolve) => { release = resolve; });
  const el = await microphoneTest({ status: () => closedTest('earlier-test', 12.3), getUserMedia: () => waiting });
  assert.equal(el('phase').textContent, 'Verbindet');
  await el('stop').fire('click');
  assert.equal(el('phase').textContent, 'Abgebrochen');
  await el.poll();
  assert.equal(el('phase').textContent, 'Abgebrochen', 'the earlier closed test does not replace the cancellation');
  assert.equal(el('usage').textContent, 'Nicht verfügbar');
  release({ getTracks: () => [{ stop() {} }], getAudioTracks: () => [{}] });
  await tick();
});

test('microphone test errors are worded in German whatever the server or the browser says', async () => {
  const cases = [
    [{ session: async () => json(502, { error: 'Session setup failed. Check server status before continuing.' }) }, /^Der Sprachdienst konnte nicht gestartet werden\./u],
    [{ session: async () => json(409, { error: 'A telephone call is active or unresolved.' }) }, /^Ein Test oder Anruf läuft noch/u],
    [{ session: async () => json(403, { error: 'Unexpected request origin.' }) }, /^Der Server konnte die Anfrage nicht ausführen\.$/u],
    [{ session: async () => { throw new TypeError('Failed to fetch'); } }, /^Verbindung fehlgeschlagen\./u],
    [{ getUserMedia: async () => { throw Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' }); } }, /^Der Mikrofonzugriff wurde verweigert\./u],
    [{ getUserMedia: async () => { throw Object.assign(new Error('Requested device not found'), { name: 'NotFoundError' }); } }, /^Kein Mikrofon gefunden\./u],
    [{ getUserMedia: async () => { throw Object.assign(new Error('Could not start audio source'), { name: 'NotReadableError' }); } }, /^Das Mikrofon konnte nicht gestartet werden\./u],
  ];
  for (const [options, expected] of cases) {
    const el = await microphoneTest(options);
    assert.match(el('status').textContent, expected);
    assert.doesNotMatch(el('status').textContent, english);
  }
});

// --- Structure and styles: the points the polish pass measured ----------------------------------

test('the contacts card puts choosing a contact and the call buttons before the form for a new contact', () => {
  const html = page('index.html');
  const at = (id) => { const index = html.indexOf(`id="${id}"`); assert.ok(index > 0, id); return index; };
  const order = ['customer-select', 'customer-details', 'activate-agent', 'stop-call', 'delete-customer', 'calling-status', 'customer-status',
    'customer-form', 'customer-name', 'save-customer', 'form-status'];
  assert.deepEqual([...order].sort((a, b) => at(a) - at(b)), order);
});

test('every label on the page belongs to a form field', () => {
  const html = page('index.html');
  const targets = [...html.matchAll(/<label\b([^>]*)>/gu)].map(([, attributes]) => /\bfor="([^"]+)"/u.exec(attributes)?.[1]);
  assert.ok(targets.length >= 8, 'the labels were found');
  for (const id of targets) {
    assert.ok(id, 'a label without "for" names no field');
    assert.match(html, new RegExp(`<(?:input|select|textarea)\\b[^>]*\\bid="${id}"`, 'u'), `label for="${id}"`);
  }
  // The audio player is not a form field; it takes its name from a plain caption.
  assert.match(html, /<p id="audio-label" class="label">[^<]+<\/p><audio id="audio" aria-labelledby="audio-label"/u);
});

test('the form reports in its own live region, its fields are tied to it, and deleting is marked as the destructive action', () => {
  const html = page('index.html');
  const form = /<form id="customer-form"[^>]*>([\s\S]*?)<\/form>/u.exec(html)?.[1];
  assert.ok(form, 'the form was found');
  assert.match(form, /<p id="form-status" role="status" aria-live="polite"><\/p>/u, 'empty at first, announced when it changes');
  assert.match(form, /<input id="customer-name"[^>]*aria-describedby="form-status"/u);
  assert.match(form, /<input id="customer-mobile"[^>]*aria-describedby="mobile-help form-status"/u);
  assert.match(html, /<button id="delete-customer" class="danger"/u);
  // `required` outside a form makes the browser report the empty topic select as invalid from the start.
  assert.match(html, /<select id="topic-select" aria-required="true">/u);
});

test('the styles keep the measured floors: text size, border and error contrast, hover only for pointers', () => {
  const css = page('styles.css');
  const luminance = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => { const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (light + 0.05) / (dark + 0.05); };
  const fields = /input:not\(\[type="checkbox"\]\), textarea, select \{([^}]+)\}/u.exec(css)?.[1];
  assert.ok(fields, 'the rule for text fields was found');
  assert.ok(Number(/font-size: (\d+)px/u.exec(fields)[1]) >= 16, 'below 16px, Safari on the iPhone zooms into a focused field');
  assert.ok(contrast(/border: 1px solid (#[0-9a-f]{6})/u.exec(fields)[1], '#ffffff') >= 3, 'field borders reach 3:1 on the white card');
  const error = /^\[data-tone="error"\] \{ color: (#[0-9a-f]{6})/mu.exec(css)?.[1];
  assert.ok(error, 'the error tone was found');
  assert.ok(contrast(error, '#ffffff') >= 4.5 && contrast(error, '#f4f6f1') >= 4.5, 'error text reaches 4.5:1 on the card and on the page');
  const outsidePointerQuery = css.split('\n').filter((line) => !line.startsWith('@media (hover: hover)')).join('\n');
  assert.doesNotMatch(outsidePointerQuery, /:hover/u, 'a hover style outside the pointer query sticks to the last pressed button on a touch screen');
  const sizes = [...css.matchAll(/font-size: (\d+)px/gu)].map(([, size]) => Number(size));
  assert.ok(Math.min(...sizes) >= 12, `no text below 12px (smallest: ${Math.min(...sizes)}px)`);
  const badge = /^\.badge\[data-tone="error"\] \{ background: (#[0-9a-f]{6}); color: (#[0-9a-f]{6})/mu.exec(css);
  assert.ok(badge && contrast(badge[1], badge[2]) >= 4.5, 'the error badge reaches 4.5:1');
  // The tone is an attribute rule. A colour set by id on one of the message lines, or by the badge class after the
  // tone rule, would win over it.
  for (const [, selector, body] of css.matchAll(/^([^{@\n]+)\{([^}]*)\}/gmu)) {
    if (/#(status|calling-status|customer-status|form-status)\b/u.test(selector)) assert.doesNotMatch(body, /(^|[;\s])color:/u, `${selector.trim()} must not set a colour`);
  }
  assert.ok(css.indexOf('.badge[data-tone="error"]') > css.indexOf('.badge {'), 'the badge tone comes after the badge rule');
  assert.match(css, /^button\.danger \{[^}]*color: #[0-9a-f]{6}/mu, 'the delete button has its own style');
});
