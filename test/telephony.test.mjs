import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter, once } from 'node:events';
import { readdirSync, readFileSync } from 'node:fs';
import http from 'node:http';
import twilio from 'twilio';
import WebSocket from 'ws';
import { createTelephony } from '../src/telephony.mjs';
import { GOODBYE, openingForTopic, permissionMessages } from '../src/conversation-policy.mjs';
import { audioPath, loadVoicePrompts, promptFile, requiredPromptTexts, trimRecording } from '../src/voice-prompts.mjs';

const accountSid = `AC${'a'.repeat(32)}`;
const callSid = `CA${'b'.repeat(32)}`;
const streamSid = `MZ${'c'.repeat(32)}`;
const authToken = 'offline-test-token';
const publicBaseUrl = 'https://voice.example';
const destination = { customerId: 'fixture', mobile: '+436641234567' };
// Default Live stand-in: never connects, so no test can reach a real provider by accident.
class PendingLive extends EventEmitter {
  static OPEN = 1;
  static instances = [];
  constructor() { super(); this.readyState = 0; this.bufferedAmount = 0; this.sent = []; PendingLive.instances.push(this); }
  send(raw) { this.sent.push(raw); throw new Error('Not connected'); }
  close() { this.terminate(); }
  terminate() { if (this.readyState === 3) return; this.readyState = 3; this.emit('close', 1006, Buffer.alloc(0)); }
  open() { this.readyState = 1; this.emit('open'); }
}
// Stand-in recordings; the committed ones are checked separately.
const prompts = new Map(requiredPromptTexts().map(text => [text, { file: promptFile(text), data: Buffer.from(`wav:${text}`) }]));
const playUrl = (text) => `https://voice.example${audioPath(prompts.get(text).data)}`;
function fixture(overrides = {}) {
  let request;
  let hangups = 0;
  const calls = () => ({ async update() { hangups++; return { status: 'completed' }; } });
  calls.create = async (options) => { request = options; return { sid: callSid }; };
  const client = { calls };
  const app = createTelephony({ accountSid, authToken, publicBaseUrl, fromNumber: '+436641234568', apiKey: 'test-key', client, closeTimeoutMs: 20, WebSocketImpl: PendingLive, prompts, ...overrides });
  return { app, client, request: () => request, hangups: () => hangups };
}

test('outbound reservation prevents concurrent dial; carrier duration and signed callbacks are fixed', async () => {
  const f = fixture();
  try {
    const pending = f.app.start(destination);
    await assert.rejects(f.app.start(destination), /reserved/);
    await pending;
    assert.equal(f.request().timeLimit, 900);
    assert.equal(f.request().timeout, 20);
    assert.equal(f.request().statusCallback, 'https://voice.example/twilio/status');
    assert.ok(f.request().twiml.startsWith(`<?xml version="1.0" encoding="UTF-8"?><Response><Pause length="2"/><Play>${playUrl(openingForTopic())}</Play><Gather`));
    assert.doesNotMatch(f.request().twiml, /<Say/u);
    assert.match(f.request().twiml, /<Gather[^>]*speechTimeout="auto"/u);
    assert.doesNotMatch(f.request().twiml, /<Stream/u);
    assert.equal(f.app.status().call.finalized, false);
    await f.app.stop();
    assert.equal(f.hangups(), 1);
    assert.equal(f.app.status().call.finalized, true);
  } finally { await f.app.shutdown(); }
});

test('ambiguous outbound creation cannot be retried, and durable reservation precedes provider call', async () => {
  let paidRequests = 0;
  const calls = () => ({ update: async () => ({ status: 'completed' }) });
  calls.create = async () => { paidRequests++; throw new Error('network timeout'); };
  const f = fixture({ client: { calls } });
  try {
    await assert.rejects(f.app.start(destination));
    assert.equal(f.app.status().call.state, 'unconfirmed');
    assert.equal(f.app.status().call.finalized, false);
    await assert.rejects(f.app.start(destination), /reserved/);
    assert.equal(paidRequests, 1);
  } finally { await f.app.shutdown(); }
  const blocked = fixture({ client: { calls }, onState() { throw new Error('Storage unavailable'); } });
  await assert.rejects(blocked.app.start(destination), /Storage/);
  assert.equal(paidRequests, 1);
});

async function listen(app) {
  await new Promise((resolve) => app.gateway.listen(0, '127.0.0.1', resolve));
  return app.gateway.address().port;
}
function callback(port, params, valid = true) {
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname: '127.0.0.1', port, path: '/twilio/status', method: 'POST', headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'X-Twilio-Signature': valid ? twilio.getExpectedTwilioSignature(authToken, 'https://voice.example/twilio/status', params) : 'invalid',
    } }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
    req.on('error', reject);
    req.end(new URLSearchParams(params).toString());
  });
}
const delay = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms));

test('gateway rejects unsigned callbacks and unknown calls; terminal status cannot regress', async () => {
  const f = fixture();
  const port = await listen(f.app);
  try {
    await f.app.start(destination);
    const params = { AccountSid: accountSid, CallSid: callSid, CallStatus: 'completed' };
    assert.equal(await callback(port, params, false), 403);
    assert.equal(await callback(port, { ...params, CallSid: `CA${'d'.repeat(32)}` }), 403);
    assert.equal(await callback(port, params), 204);
    await delay();
    assert.equal(f.app.status().call.state, 'completed');
    assert.equal(await callback(port, { ...params, CallStatus: 'ringing' }), 204);
    assert.equal(f.app.status().call.state, 'completed');
  } finally { await f.app.shutdown(); }
});

test('only the signed reserved stream starts Live; audio codec and both-leg finalization are verified', async (t) => {
  const logged = [];
  t.mock.method(console, 'log', (line) => { logged.push(JSON.parse(line)); });
  class MockLive extends EventEmitter {
    static OPEN = 1;
    static instances = [];
    constructor() { super(); this.readyState = 1; this.bufferedAmount = 0; this.sent = []; MockLive.instances.push(this); queueMicrotask(() => this.emit('open')); }
    send(raw) {
      const event = JSON.parse(raw);
      this.sent.push(event);
      if (event.type === 'session.start') queueMicrotask(() => this.emit('message', Buffer.from(JSON.stringify({ type: 'session.started', session: { model: event.session.model, audio: event.session.audio, expires_at: 1797800000 } }))));
      if (event.type === 'session.close') queueMicrotask(() => this.emit('message', Buffer.from('{"type":"session.closed","reason":"client_closed","usage":{"seconds":2}}')));
    }
    close() { this.readyState = 3; this.emit('close'); }
    terminate() { this.close(); }
  }
  const f = fixture({ WebSocketImpl: MockLive });
  const port = await listen(f.app);
  try {
    await f.app.start(destination);
    const consent = await permission(port, 'Ja, gerne.');
    assert.equal(consent.status, 200);
    const nonce = /name="reservation" value="([a-f0-9]+)"/u.exec(consent.body)[1];
    const media = new WebSocket(`ws://127.0.0.1:${port}/twilio/media`, { headers: { 'X-Twilio-Signature': twilio.getExpectedTwilioSignature(authToken, 'wss://voice.example/twilio/media', {}) } });
    await once(media, 'open');
    media.send(JSON.stringify({ event: 'start', start: { accountSid, callSid, streamSid, customParameters: { reservation: nonce }, mediaFormat: { encoding: 'audio/x-mulaw', sampleRate: 8000, channels: 1 } } }));
    await delay();
    assert.equal(MockLive.instances.length, 1);
    assert.deepEqual(MockLive.instances[0].sent[0].session.audio.format, { type: 'audio/pcmu', rate: 8000 });
    assert.equal(MockLive.instances[0].sent[0].session.store, false);
    assert.equal(MockLive.instances[0].sent[0].session.model, 'gpt-live-1.2');
    assert.equal(MockLive.instances[0].sent[0].session.audio.output.voice, 'cedar');
    media.send(JSON.stringify({ event: 'media', streamSid, media: { payload: '/w==' } }));
    await delay();
    assert.equal(MockLive.instances[0].sent.at(-1).type, 'session.input_audio.append');
    await f.app.stop();
    assert.equal(f.app.status().call.finalized, true);
    assert.equal(f.app.status().call.liveState, 'closed');
    // The log records what the provider resolved and why the session ended.
    const { model, voice, expiresAt } = logged.find((entry) => entry.event === 'live.session.started');
    assert.deepEqual({ model, voice, expiresAt }, { model: 'gpt-live-1.2', voice: 'cedar', expiresAt: 1797800000 });
    assert.equal(logged.find((entry) => entry.event === 'live.session.closed').reason, 'client_closed');
    assert.deepEqual(f.app.status().call.usage, { seconds: 2 });
    assert.equal(f.hangups(), 1);
  } finally { await f.app.shutdown(); }
});

test('audio arriving in the same chunk as start does not abort the call', async () => {
  class MockLive extends EventEmitter {
    static OPEN = 1;
    static instances = [];
    constructor() { super(); this.readyState = 1; this.bufferedAmount = 0; this.sent = []; MockLive.instances.push(this); queueMicrotask(() => this.emit('open')); }
    send(raw) {
      const event = JSON.parse(raw);
      this.sent.push(event);
      if (event.type === 'session.start') queueMicrotask(() => this.emit('message', Buffer.from('{"type":"session.started"}')));
      if (event.type === 'session.close') queueMicrotask(() => this.emit('message', Buffer.from('{"type":"session.closed","usage":{"seconds":2}}')));
    }
    close() { this.readyState = 3; this.emit('close'); }
    terminate() { this.close(); }
  }
  const f = fixture({ WebSocketImpl: MockLive });
  const port = await listen(f.app);
  try {
    await f.app.start(destination);
    const consent = await permission(port, 'Ja');
    const nonce = /name="reservation" value="([a-f0-9]+)"/u.exec(consent.body)[1];
    const media = new WebSocket(`ws://127.0.0.1:${port}/twilio/media`, { headers: { 'X-Twilio-Signature': twilio.getExpectedTwilioSignature(authToken, 'wss://voice.example/twilio/media', {}) } });
    await once(media, 'open');
    // Twilio sends start and the first audio frames back to back; cork so the server reads them in one chunk.
    media._socket.cork();
    media.send(JSON.stringify({ event: 'start', start: { accountSid, callSid, streamSid, customParameters: { reservation: nonce }, mediaFormat: { encoding: 'audio/x-mulaw', sampleRate: 8000, channels: 1 } } }));
    for (let i = 0; i < 3; i++) media.send(JSON.stringify({ event: 'media', streamSid, media: { payload: '/w==' } }));
    media._socket.uncork();
    await delay();
    assert.equal(f.hangups(), 0);
    assert.equal(MockLive.instances.length, 1);
    assert.equal(f.app.status().call.liveState, 'active');
    media.send(JSON.stringify({ event: 'media', streamSid, media: { payload: '/w==' } }));
    await delay();
    assert.equal(MockLive.instances[0].sent.at(-1).type, 'session.input_audio.append');
  } finally { await f.app.shutdown(); }
});

test('early signed callback waits for create result without losing final state', async () => {
  let release;
  const calls = () => ({ update: async () => ({ status: 'completed' }) });
  calls.create = () => new Promise((resolve) => { release = resolve; });
  const f = fixture({ client: { calls } });
  const port = await listen(f.app);
  try {
    const creation = f.app.start(destination);
    const early = callback(port, { AccountSid: accountSid, CallSid: callSid, CallStatus: 'completed' });
    await delay(10);
    release({ sid: callSid });
    await creation;
    assert.equal(await early, 204);
    await delay();
    assert.equal(f.app.status().call.finalized, true);
    assert.equal(f.app.status().call.state, 'completed');
  } finally { await f.app.shutdown(); }
});

test('signed stream with incorrect reservation ends the call and closes Live', async () => {
  class MockLive extends EventEmitter {
    static OPEN = 1;
    static instances = [];
    constructor() { super(); this.readyState = 1; this.bufferedAmount = 0; this.sent = []; MockLive.instances.push(this); queueMicrotask(() => this.emit('open')); }
    send(raw) {
      const event = JSON.parse(raw);
      this.sent.push(event);
      if (event.type === 'session.start') queueMicrotask(() => this.emit('message', Buffer.from('{"type":"session.started"}')));
      if (event.type === 'session.close') queueMicrotask(() => this.emit('message', Buffer.from('{"type":"session.closed","usage":{"seconds":1}}')));
    }
    close() { this.readyState = 3; this.emit('close'); }
    terminate() { this.close(); }
  }
  const f = fixture({ WebSocketImpl: MockLive });
  const port = await listen(f.app);
  try {
    await f.app.start(destination);
    await permission(port, 'Ja');
    const media = new WebSocket(`ws://127.0.0.1:${port}/twilio/media`, { headers: { 'X-Twilio-Signature': twilio.getExpectedTwilioSignature(authToken, 'wss://voice.example/twilio/media', {}) } });
    await once(media, 'open');
    media.send(JSON.stringify({ event: 'start', start: { accountSid, callSid, streamSid, customParameters: { reservation: '0'.repeat(64) }, mediaFormat: { encoding: 'audio/x-mulaw', sampleRate: 8000, channels: 1 } } }));
    await delay(50);
    assert.equal(f.hangups(), 1);
    assert.ok(MockLive.instances[0].sent.some(e => e.type === 'session.close'));
    assert.equal(f.app.status().call.liveState, 'closed');
    assert.equal(f.app.status().call.finalized, true);
  } finally { await f.app.shutdown(); }
});

test('consent is answered at once while Live starts in parallel; agent audio before the stream is dropped', async () => {
  class MockLive extends EventEmitter {
    static OPEN = 1;
    static instances = [];
    constructor() { super(); this.readyState = 1; this.bufferedAmount = 0; this.sent = []; MockLive.instances.push(this); queueMicrotask(() => this.emit('open')); }
    send(raw) {
      const event = JSON.parse(raw);
      this.sent.push(event);
      if (event.type === 'session.start') queueMicrotask(() => this.emit('message', Buffer.from('{"type":"session.started"}')));
      if (event.type === 'session.close') queueMicrotask(() => this.emit('message', Buffer.from('{"type":"session.closed","usage":{"seconds":2}}')));
    }
    close() { this.readyState = 3; this.emit('close'); }
    terminate() { this.close(); }
  }
  const f = fixture({ WebSocketImpl: MockLive });
  const port = await listen(f.app);
  try {
    await f.app.start(destination);
    const consent = await permission(port, 'Ja');
    // The thanks and first question are spoken before the stream connects.
    assert.ok(consent.body.includes(`<Response><Play>${playUrl(permissionMessages('hpe-private-cloud-ai')[0])}</Play><Connect><Stream`));
    await delay();
    assert.equal(MockLive.instances.length, 1);
    assert.equal(f.app.status().call.liveState, 'active');
    MockLive.instances[0].emit('message', Buffer.from(JSON.stringify({ type: 'session.output_audio.delta', delta: 'AAAA' })));
    const nonce = /name="reservation" value="([a-f0-9]+)"/u.exec(consent.body)[1];
    const media = new WebSocket(`ws://127.0.0.1:${port}/twilio/media`, { headers: { 'X-Twilio-Signature': twilio.getExpectedTwilioSignature(authToken, 'wss://voice.example/twilio/media', {}) } });
    const received = [];
    media.on('message', raw => received.push(JSON.parse(raw)));
    await once(media, 'open');
    media.send(JSON.stringify({ event: 'start', start: { accountSid, callSid, streamSid, customParameters: { reservation: nonce }, mediaFormat: { encoding: 'audio/x-mulaw', sampleRate: 8000, channels: 1 } } }));
    await delay();
    assert.equal(f.hangups(), 0);
    assert.deepEqual(received, []);
    assert.equal(MockLive.instances[0].sent[0].session.instructions.includes('Ihre erste Äußerung'), false);
    MockLive.instances[0].emit('message', Buffer.from(JSON.stringify({ type: 'session.output_audio.delta', delta: 'BBBB' })));
    await delay();
    assert.deepEqual(received, [{ event: 'media', streamSid, media: { payload: 'BBBB' } }]);
  } finally { await f.app.shutdown(); }
});

test('hangup while Live is still connecting finalizes the call and frees the line', async () => {
  PendingLive.instances.length = 0;
  const f = fixture();
  const port = await listen(f.app);
  try {
    await f.app.start(destination);
    await permission(port, 'Ja');
    assert.equal(f.app.status().call.liveState, 'connecting');
    assert.equal(await callback(port, { AccountSid: accountSid, CallSid: callSid, CallStatus: 'completed', CallDuration: '9' }), 204);
    await delay(50);
    assert.equal(PendingLive.instances[0].readyState, 3);
    assert.equal(f.app.status().call.finalized, true);
    // A late open of the abandoned socket must not start a session.
    PendingLive.instances[0].open();
    assert.deepEqual(PendingLive.instances[0].sent, []);
    await f.app.start(destination);
  } finally { await f.app.shutdown(); }
});

test('if the media stream never arrives after consent, the call is ended', async () => {
  PendingLive.instances.length = 0;
  const f = fixture({ startupTimeoutMs: 30 });
  const port = await listen(f.app);
  try {
    await f.app.start(destination);
    await permission(port, 'Ja');
    await delay(100);
    assert.equal(f.hangups(), 1);
    assert.equal(PendingLive.instances[0].readyState, 3);
    assert.equal(f.app.status().call.finalized, true);
  } finally { await f.app.shutdown(); }
});

function permission(port, speech, { attempt = 0, valid = true } = {}) {
  const path = `/twilio/permission?attempt=${attempt}`;
  const params = { AccountSid: accountSid, CallSid: callSid, ...(speech === null ? {} : { SpeechResult: speech }) };
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname: '127.0.0.1', port, path, method: 'POST', headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'X-Twilio-Signature': valid ? twilio.getExpectedTwilioSignature(authToken, `https://voice.example${path}`, params) : 'invalid',
    } }, (res) => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('error', reject);
    req.end(new URLSearchParams(params).toString());
  });
}

test('permission callback rejects forged and replayed responses before enabling media', async () => {
  const f = fixture();
  const port = await listen(f.app);
  try {
    await f.app.start(destination);
    assert.equal((await permission(port, 'Ja', { valid: false })).status, 403);
    assert.equal(f.app.status().call.permission, 'pending');
    const accepted = await permission(port, 'Ja, gerne');
    assert.equal(accepted.status, 200);
    assert.match(accepted.body, /<Stream/);
    assert.equal(f.app.status().call.permission, 'granted');
    assert.equal((await permission(port, 'Ja')).status, 409);
  } finally { await f.app.shutdown(); }
});

test('refusal never opens media; silence and ambiguity receive at most one clarification', async () => {
  for (const speech of ['Nein danke', 'Ja, aber nicht jetzt', null, 'Vielleicht']) {
    const f = fixture();
    const port = await listen(f.app);
    try {
      await f.app.start(destination);
      let result = await permission(port, speech);
      assert.doesNotMatch(result.body, /<Stream/);
      if (/<Gather/.test(result.body)) {
        assert.ok(permissionMessages('hpe-private-cloud-ai').slice(1).some(text => result.body.includes(`<Play>${playUrl(text)}</Play><Gather`)));
        result = await permission(port, null, { attempt: 1 });
      }
      assert.ok(result.body.includes(`<Play>${playUrl(GOODBYE)}</Play><Hangup/>`));
      assert.doesNotMatch(result.body, /<Say/);
      assert.doesNotMatch(result.body, /<Gather|<Stream/);
      assert.equal(f.app.status().call.permission, 'denied');
      assert.equal(f.app.status().call.liveState, 'not-started');
    } finally { await f.app.shutdown(); }
  }
});

test('carrier prompts are Live-voice recordings served unsigned, and only the known files', async () => {
  const f = fixture();
  const port = await listen(f.app);
  const get = (path, method = 'GET') => new Promise((resolve, reject) => {
    http.request({ hostname: '127.0.0.1', port, path, method }, (res) => { const chunks = []; res.on('data', c => chunks.push(c)); res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], etag: res.headers.etag, cache: res.headers['cache-control'], modified: res.headers['last-modified'], body: Buffer.concat(chunks).toString() })); }).on('error', reject).end();
  });
  try {
    const openingPath = audioPath(prompts.get(openingForTopic()).data);
    const opening = await get(openingPath);
    assert.equal(opening.status, 200);
    assert.equal(opening.type, 'audio/wav');
    assert.equal(opening.body, `wav:${openingForTopic()}`);
    assert.equal((await get(audioPath(prompts.get(GOODBYE).data), 'HEAD')).status, 200);
    // The URL names the audio itself, so Twilio may keep it without asking again.
    assert.equal(opening.cache, 'public, max-age=31536000, immutable');
    const revalidated = await new Promise((resolve, reject) => http.request({ hostname: '127.0.0.1', port, path: openingPath, headers: { 'If-None-Match': opening.etag } }, (res) => { res.resume(); resolve({ status: res.statusCode, cache: res.headers['cache-control'] }); }).on('error', reject).end());
    assert.deepEqual(revalidated, { status: 304, cache: 'public, max-age=31536000, immutable' });
    assert.equal(opening.modified, 'Thu, 08 Oct 2026 00:00:00 GMT');
    const conditional = (headers) => new Promise((resolve, reject) => http.request({ hostname: '127.0.0.1', port, path: openingPath, headers }, (res) => { res.resume(); resolve(res.statusCode); }).on('error', reject).end());
    assert.equal(await conditional({ 'If-Modified-Since': opening.modified }), 304);
    assert.equal(await conditional({ 'If-Modified-Since': 'Wed, 07 Oct 2026 00:00:00 GMT' }), 200);
    assert.equal(await conditional({ 'If-None-Match': '"0000000000000000"', 'If-Modified-Since': opening.modified }), 200, 'a mismatching ETag wins over the date');
    for (const [text, { data }] of prompts) assert.equal((await get(audioPath(data))).body, `wav:${text}`);
    assert.equal((await get(`/twilio/audio/${promptFile(openingForTopic())}`)).status, 404, 'text-named URLs are gone');
    assert.equal((await get('/twilio/audio/0000000000000000.wav')).status, 404);
    assert.equal((await get(audioPath(prompts.get(GOODBYE).data), 'POST')).status, 404);
    assert.equal((await get('/twilio/audio/../voice-prompts.mjs')).status, 404);
  } finally { await f.app.shutdown(); }
  // Fail closed: no recordings, no telephony (a second voice is never substituted).
  assert.throws(() => createTelephony({ accountSid, authToken, publicBaseUrl, fromNumber: '+436641234568', apiKey: 'test-key', client: {}, prompts: loadVoicePrompts(new URL('file:///nonexistent/')) }), /Missing voice recordings/);
  const incomplete = new Map(prompts); incomplete.delete(GOODBYE);
  assert.throws(() => createTelephony({ accountSid, authToken, publicBaseUrl, fromNumber: '+436641234568', apiKey: 'test-key', client: {}, prompts: incomplete }), /Missing voice recordings/);
});

test('a recording belongs to one Live model and voice, so a change to either needs new recordings', () => {
  assert.equal(promptFile(GOODBYE), promptFile(GOODBYE, 'gpt-live-1.2', 'cedar'));
  assert.notEqual(promptFile(GOODBYE), promptFile(GOODBYE, 'gpt-live-1', 'cedar'));
  assert.notEqual(promptFile(GOODBYE), promptFile(GOODBYE, 'gpt-live-1.2', 'marin'));
  assert.equal(new Set(requiredPromptTexts().map((text) => promptFile(text))).size, requiredPromptTexts().length);
  // Model and voice are named once; a second literal elsewhere could drift from the recordings.
  for (const dir of ['../src/', '../scripts/']) {
    for (const file of readdirSync(new URL(dir, import.meta.url)).filter((name) => name.endsWith('.mjs') && name !== 'conversation-policy.mjs')) {
      assert.doesNotMatch(readFileSync(new URL(dir + file, import.meta.url), 'utf8'), /['"](?:gpt-live-\d[\d.]*|cedar)['"]/u, `${dir}${file} names the Live model or telephone voice itself`);
    }
  }
});

test('a capture that stops while the voice is still sounding is recognised as cut off', () => {
  const silence = (samples) => Buffer.alloc(samples, 0xff);
  const voice = Buffer.alloc(4000, 0x00);
  const complete = trimRecording(Buffer.concat([silence(3000), voice, silence(24000)]));
  assert.equal(complete.cut, false);
  assert.equal(complete.audio.length, 1200 + 4000 + 1200, '150 ms of silence kept on each side');
  assert.equal(trimRecording(Buffer.concat([silence(3000), voice, silence(1200)])).cut, false);
  assert.equal(trimRecording(Buffer.concat([silence(3000), voice, silence(143)])).cut, true, '18 ms after the voice is too little');
  assert.equal(trimRecording(Buffer.concat([silence(3000), voice])).cut, true);
});

test('every carrier prompt has a committed recording in the expected format', () => {
  const recorded = loadVoicePrompts();
  assert.equal(recorded.size, requiredPromptTexts().length);
  assert.deepEqual(readdirSync(new URL('../voice/', import.meta.url)).sort(), [...recorded.values()].map(({ file }) => file).sort(), 'no recording without a sentence');
  assert.equal(new Set([...recorded.values()].map(({ data }) => audioPath(data))).size, recorded.size, 'each recording has its own URL');
  for (const { data } of recorded.values()) {
    assert.equal(data.toString('ascii', 0, 4), 'RIFF');
    assert.equal(data.readUInt16LE(20), 7); // μ-law
    assert.equal(data.readUInt32LE(24), 8000);
    assert.ok(data.length > 58 + 8000, 'at least one second of audio');
    assert.equal(data.readUInt32LE(4), data.length - 8);
    assert.equal(data.readUInt32LE(16), 18);
    assert.equal(data.readUInt32LE(54), data.length - 58);
    assert.equal(data.readUInt32LE(46), data.length - 58);
  }
});

test('permission withdrawal persists contact suppression and never opens Live', async () => {
  const suppressed = [];
  const f = fixture({ onSuppression: id => suppressed.push(id) });
  const port = await listen(f.app);
  try {
    await f.app.start(destination);
    const result = await permission(port, 'Bitte nicht mehr anrufen');
    assert.deepEqual(suppressed, ['fixture']);
    assert.match(result.body, /<Hangup/);
    assert.doesNotMatch(result.body, /<Stream/);
  } finally { await f.app.shutdown(); }
});

test('finished call hands off carrier duration and dialogue once; objection drops content; backend is Terra', async () => {
  class MockLive extends EventEmitter {
    static OPEN = 1;
    static instances = [];
    constructor() { super(); this.readyState = 1; this.bufferedAmount = 0; this.sent = []; MockLive.instances.push(this); queueMicrotask(() => this.emit('open')); }
    send(raw) {
      const event = JSON.parse(raw);
      this.sent.push(event);
      if (event.type === 'session.start') queueMicrotask(() => this.emit('message', Buffer.from('{"type":"session.started"}')));
      if (event.type === 'session.close') queueMicrotask(() => this.emit('message', Buffer.from('{"type":"session.closed","usage":{"seconds":180}}')));
    }
    close() { this.readyState = 3; this.emit('close'); }
    terminate() { this.close(); }
  }
  for (const objection of [false, true]) {
    MockLive.instances = [];
    const finished = [];
    const f = fixture({ WebSocketImpl: MockLive, onFinished: data => finished.push(data) });
    const port = await listen(f.app);
    try {
      await f.app.start(destination);
      const consent = await permission(port, 'Ja, gerne.');
      const nonce = /name="reservation" value="([a-f0-9]+)"/u.exec(consent.body)[1];
      const media = new WebSocket(`ws://127.0.0.1:${port}/twilio/media`, { headers: { 'X-Twilio-Signature': twilio.getExpectedTwilioSignature(authToken, 'wss://voice.example/twilio/media', {}) } });
      await once(media, 'open');
      media.send(JSON.stringify({ event: 'start', start: { accountSid, callSid, streamSid, customParameters: { reservation: nonce }, mediaFormat: { encoding: 'audio/x-mulaw', sampleRate: 8000, channels: 1 } } }));
      await delay();
      const live = MockLive.instances[0];
      const delegation = live.sent[0].session.delegation;
      assert.equal(delegation.type, 'responses');
      assert.equal(delegation.responses.model, 'gpt-5.6-terra');
      assert.deepEqual(delegation.responses.reasoning, { effort: 'medium' });
      assert.equal(delegation.responses.tools[0].name, 'search_hpe_knowledge');
      const emit = event => live.emit('message', Buffer.from(JSON.stringify(event)));
      emit({ type: 'session.output_transcript.delta', delta: 'Was interessiert Sie besonders?' });
      emit({ type: 'session.input_transcript.delta', delta: objection ? 'Bitte nicht aufschreiben. ' : 'Inferenz. ' });
      emit({ type: 'session.input_transcript.delta', delta: 'Dienstag vormittags passt.' });
      emit({ type: 'response.event', delegation_id: 'r1', event: { type: 'response.output_item.done', item: { type: 'function_call', call_id: 'call_1', name: 'search_hpe_knowledge', arguments: '{"query":"Inferenz"}' } } });
      await delay();
      assert.deepEqual(live.sent.slice(-2).map(e => e.type), ['response.item.create', 'response.create']);
      assert.equal(await callback(port, { AccountSid: accountSid, CallSid: callSid, CallStatus: 'completed', CallDuration: '187' }), 204);
      await delay(50);
      assert.equal(await callback(port, { AccountSid: accountSid, CallSid: callSid, CallStatus: 'completed', CallDuration: '187' }), 204);
      await delay();
      assert.equal(finished.length, 1);
      const [data] = finished;
      assert.equal(data.durationSeconds, 187);
      assert.equal(data.durationSource, 'carrier');
      assert.equal(data.outcome, 'completed');
      assert.ok(Date.parse(data.answeredAt) <= Date.parse(data.endedAt));
      if (objection) {
        assert.equal(data.summaryAllowed, false);
        assert.deepEqual(data.dialogue, []);
      } else {
        assert.equal(data.summaryAllowed, true);
        assert.deepEqual(data.dialogue.map(turn => turn.speaker), ['agent', 'customer', 'agent', 'customer']);
        assert.match(data.dialogue[0].text, /KI-Sprachassistent, erstellt von Werner/);
        assert.equal(data.dialogue[1].text, 'Ja, gerne.');
        assert.equal(data.dialogue[3].text, 'Inferenz. Dienstag vormittags passt.');
      }
    } finally { await f.app.shutdown(); }
  }
});

test('a dropped Live connection ends the call, writes a report, and does not block the next call', async () => {
  class MockLive extends EventEmitter {
    static OPEN = 1;
    static instances = [];
    constructor() { super(); this.readyState = 1; this.bufferedAmount = 0; this.sent = []; MockLive.instances.push(this); queueMicrotask(() => this.emit('open')); }
    send(raw) {
      if (this.readyState !== 1) throw new Error('closed');
      const event = JSON.parse(raw);
      this.sent.push(event);
      if (event.type === 'session.start') queueMicrotask(() => this.emit('message', Buffer.from('{"type":"session.started"}')));
    }
    drop() { this.readyState = 3; this.emit('close', 1006, Buffer.alloc(0)); }
    close() { this.drop(); }
    terminate() { this.drop(); }
  }
  const finished = [];
  const f = fixture({ WebSocketImpl: MockLive, onFinished: data => finished.push(data) });
  const port = await listen(f.app);
  try {
    await f.app.start(destination);
    const consent = await permission(port, 'Ja, gerne.');
    const nonce = /name="reservation" value="([a-f0-9]+)"/u.exec(consent.body)[1];
    const media = new WebSocket(`ws://127.0.0.1:${port}/twilio/media`, { headers: { 'X-Twilio-Signature': twilio.getExpectedTwilioSignature(authToken, 'wss://voice.example/twilio/media', {}) } });
    await once(media, 'open');
    media.send(JSON.stringify({ event: 'start', start: { accountSid, callSid, streamSid, customParameters: { reservation: nonce }, mediaFormat: { encoding: 'audio/x-mulaw', sampleRate: 8000, channels: 1 } } }));
    await delay();
    assert.equal(f.app.status().call.liveState, 'active');
    MockLive.instances[0].drop();
    await delay(50);
    assert.equal(f.hangups(), 1);
    const call = f.app.status().call;
    assert.equal(call.finalized, true);
    assert.equal(call.state, 'completed');
    assert.equal(call.liveDropped, true);
    assert.equal(await callback(port, { AccountSid: accountSid, CallSid: callSid, CallStatus: 'completed', CallDuration: '133' }), 204);
    await delay();
    assert.equal(finished.length, 1);
    assert.equal(finished[0].liveDropped, true);
    assert.equal(finished[0].durationSeconds, 133);
    await f.app.start(destination);
  } finally { await f.app.shutdown(); }
});

test('without a carrier duration the report falls back to local timing after the wait', async () => {
  const finished = [];
  const f = fixture({ onFinished: data => finished.push(data), reportWaitMs: 30 });
  const port = await listen(f.app);
  try {
    await f.app.start(destination);
    await permission(port, 'Nein danke');
    assert.equal(await callback(port, { AccountSid: accountSid, CallSid: callSid, CallStatus: 'completed' }), 204);
    await delay(80);
    assert.equal(finished.length, 1);
    assert.equal(finished[0].durationSource, 'local');
    assert.equal(finished[0].permission, 'denied');
    assert.equal(finished[0].summaryAllowed, false);
  } finally { await f.app.shutdown(); }
});

test('a silent caller is nudged once, and a silent line is hung up', async () => {
  class MockLive extends EventEmitter {
    static OPEN = 1;
    static instances = [];
    constructor() { super(); this.readyState = 1; this.bufferedAmount = 0; this.sent = []; MockLive.instances.push(this); queueMicrotask(() => this.emit('open')); }
    send(raw) {
      const event = JSON.parse(raw);
      this.sent.push(event);
      if (event.type === 'session.start') queueMicrotask(() => this.emit('message', Buffer.from('{"type":"session.started"}')));
      if (event.type === 'session.close') queueMicrotask(() => this.emit('message', Buffer.from('{"type":"session.closed","usage":{"seconds":1}}')));
    }
    close() { this.readyState = 3; this.emit('close'); }
    terminate() { this.close(); }
  }
  const f = fixture({ WebSocketImpl: MockLive, nudgeMs: 20, idleMs: 80 });
  const port = await listen(f.app);
  try {
    await f.app.start(destination);
    const consent = await permission(port, 'Ja');
    const nonce = /name="reservation" value="([a-f0-9]+)"/u.exec(consent.body)[1];
    const media = new WebSocket(`ws://127.0.0.1:${port}/twilio/media`, { headers: { 'X-Twilio-Signature': twilio.getExpectedTwilioSignature(authToken, 'wss://voice.example/twilio/media', {}) } });
    await once(media, 'open');
    media.send(JSON.stringify({ event: 'start', start: { accountSid, callSid, streamSid, customParameters: { reservation: nonce }, mediaFormat: { encoding: 'audio/x-mulaw', sampleRate: 8000, channels: 1 } } }));
    await delay(40);
    const nudges = () => MockLive.instances[0].sent.filter(e => e.type === 'session.instructions.append' && /noch nicht geantwortet/.test(e.content)).length;
    assert.equal(nudges(), 1);
    assert.equal(f.hangups(), 0);
    await delay(100);
    assert.equal(nudges(), 1);
    assert.equal(f.hangups(), 1);
    assert.equal(f.app.status().call.finalized, true);
  } finally { await f.app.shutdown(); }
});
