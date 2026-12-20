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
    listeners: {}, children: [],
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
  globalThis.setInterval = () => 0;
  globalThis.setTimeout = (...args) => { const timer = realSetTimeout(...args); timer.unref(); return timer; };
  try { await import(`${new URL(`../public/${script}`, import.meta.url).href}?load=${++serial}`); await tick(); }
  finally { Object.assign(globalThis, { setInterval: realSetInterval, setTimeout: realSetTimeout }); }
  return (id) => globalThis.document.getElementById(id);
}

const contact = { id: 'contact-1', name: 'Maria Muster', mobile: '+436641234567', product: 'HPE Private Cloud AI', contactAllowed: true, permissionNote: '', recordedAt: '2026-12-20T15:00:00.000Z' };

// customers.js with one callable contact selected; `calls` answers POST /api/calls, `status` is the call the server reports.
async function contactsPage({ calls, status = () => null }) {
  const requests = [];
  const el = await load('customers.js', { fetch: async (path, options = {}) => {
    if (options.method === 'POST') requests.push(path);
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
  assert.equal(el('customer-status').textContent, 'Noch keine Kontakte. Oben den ersten Kontakt speichern.');
  el('customer-name').value = 'Maria Muster';
  el('customer-mobile').value = '0664 123';
  await el('customer-form').fire('submit');
  assert.match(el('customer-status').textContent, /Mobilnummer mit Ländervorwahl/u, 'the page validates in German itself');
  el('customer-mobile').value = '+43 664 1234567';
  await el('customer-form').fire('submit');
  assert.equal(el('customer-status').textContent, 'Keine gültige Antwort vom Server. Verbindung prüfen und erneut versuchen.');
});

// app.js up to the request that creates the session, with a microphone and a peer connection that do nothing.
async function microphoneTest({ session, getUserMedia }) {
  const stream = { getTracks: () => [{ stop() {} }], getAudioTracks: () => [{}] };
  const peer = function () {
    return { iceGatheringState: 'complete', connectionState: 'new', localDescription: { sdp: 'v=0 fake' }, addEventListener() {}, removeEventListener() {}, addTrack() {}, close() {},
      createDataChannel: () => ({ readyState: 'connecting', addEventListener() {}, send() {}, close() {} }), createOffer: async () => ({}), setLocalDescription: async () => {}, setRemoteDescription: async () => {} };
  };
  const el = await load('app.js', { RTCPeerConnection: peer, getUserMedia: getUserMedia ?? (async () => stream), fetch: async (path) => {
    if (path === '/api/session') return session();
    if (path === '/api/version') return json(200, { version: '0.0.0', releaseDate: '2026-12-20', liveModel: 'm', knowledgeVersion: 'k' });
    return json(200, { state: 'idle', maxDurationSeconds: 60 });
  } });
  assert.equal(el('phase').textContent, 'Bereit', 'the idle server replaced the initial badge');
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
