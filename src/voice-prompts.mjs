import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { TOPICS, openingForTopic, permissionMessages, GOODBYE, LIVE_MODEL, LIVE_VOICE } from './conversation-policy.mjs';

// Every sentence the carrier plays before Live takes over, pre-recorded with the Live
// voice (scripts/render-voice-prompts.mjs) so the caller hears one voice throughout.
export function requiredPromptTexts() {
  const texts = new Set([GOODBYE]);
  for (const topicId of Object.keys(TOPICS)) {
    texts.add(openingForTopic(topicId));
    for (const message of permissionMessages(topicId)) texts.add(message);
  }
  return [...texts];
}

// The file name on disk follows the Live model, the voice and the text, so a change to any of them needs a new recording (the served URL follows the audio).
export const promptFile = (text, model = LIVE_MODEL, voice = LIVE_VOICE) => `${createHash('sha256').update(`${model}\n${voice}\n${text}`).digest('hex').slice(0, 16)}.wav`;

// The served URL names the audio itself, so it never changes content and Twilio may cache it for good.
export const audioPath = (data) => `/twilio/audio/${createHash('sha256').update(data).digest('hex').slice(0, 16)}.wav`;

export const DEFAULT_PROMPT_DIR = new URL('../voice/', import.meta.url);

// Fails closed: without a recording for every sentence the carrier would need a second voice.
export function loadVoicePrompts(dir = DEFAULT_PROMPT_DIR) {
  const prompts = new Map();
  const missing = [];
  for (const text of requiredPromptTexts()) {
    const file = promptFile(text);
    try { prompts.set(text, { file, data: readFileSync(new URL(file, dir)) }); } catch { missing.push(file); }
  }
  if (missing.length) throw new Error(`Missing voice recordings: ${missing.join(', ')}. Run scripts/render-voice-prompts.mjs.`);
  return prompts;
}

// G.711 μ-law magnitude, enough to tell speech from line silence.
const level = (byte) => { const u = ~byte & 0xff; return (((u & 0x0f) << 3) + 0x84 << ((u & 0x70) >> 4)) - 0x84; };
const PAD = 1_200; // 150 ms of silence kept before and after the voice.

// Cuts a raw capture down to the voice plus PAD on each side. `cut` is true when fewer than PAD
// silent samples follow the voice: the capture then ended while the voice was still sounding.
export function trimRecording(audio) {
  let start = 0;
  let end = audio.length;
  while (start < end && level(audio[start]) < 200) start++;
  while (end > start && level(audio[end - 1]) < 200) end--;
  return { audio: audio.subarray(Math.max(0, start - PAD), Math.min(audio.length, end + PAD)), cut: audio.length - end < PAD };
}

// RIFF/WAVE header for 8 kHz mono G.711 μ-law, the format Live produces for telephony.
export function mulawWav(audio) {
  const samples = audio.subarray(0, audio.length - (audio.length % 2)); // RIFF chunks are word-aligned.
  const header = Buffer.alloc(58);
  header.write('RIFF', 0); header.writeUInt32LE(50 + samples.length, 4); header.write('WAVE', 8);
  header.write('fmt ', 12); header.writeUInt32LE(18, 16); header.writeUInt16LE(7, 20); header.writeUInt16LE(1, 22);
  header.writeUInt32LE(8000, 24); header.writeUInt32LE(8000, 28); header.writeUInt16LE(1, 32); header.writeUInt16LE(8, 34); header.writeUInt16LE(0, 36);
  header.write('fact', 38); header.writeUInt32LE(4, 42); header.writeUInt32LE(samples.length, 46);
  header.write('data', 50); header.writeUInt32LE(samples.length, 54);
  return Buffer.concat([header, samples]);
}
