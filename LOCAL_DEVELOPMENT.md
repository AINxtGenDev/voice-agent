# Local Voice Prototype

## Scope and current evidence

As of 24 September 2026, the repository includes a loopback-only Node.js server and a browser WebRTC interface. Authentication and model listing succeeded with the configured project. After funding, a short WebSocket test started and finalized without provider errors (reported duration: 0 seconds). Browser WebRTC with synthetic silence connected successfully and the server confirmed closure with 18.0 seconds of final voice usage. Real microphone conversation quality and backend delegation remain unverified. Manage funding through [OpenAI billing](https://platform.openai.com/settings/organization/billing). See the official [billing error guidance](https://developers.openai.com/api/docs/guides/spend-limits).

This prototype is for synthetic development conversations. Customer names, international mobile numbers, the selected product, and contact permission records are stored privately in `.private/customers.sqlite` (owner-only permissions). The interface supports saving, selecting, and deleting customers. „Anruf starten“ (until release 0.2.1 “… start conversation”) stays disabled until both a topic and a customer are chosen; the server also rejects call and session requests without a supported topic. Telephone activation remains disabled until a carrier integration is configured. It includes a permission-first telephone adapter (not live-call verified) and a curated HPE lookup connected through client delegation. Login, production hosting, complete HPE manual ingestion, reports, and email remain unimplemented. Do not expose it through a reverse proxy or bind it to the network. The public Pages directory remains `docs/`.

## 1. Install and test

Use Node.js 22.17 or later, then run from the repository root:

```bash
npm ci
npm test
```

The tests use synthetic credentials and mock providers; they do not call OpenAI. The built-in `node:sqlite` module is used for customer storage (experimental in the tested Node 22 runtime). `ws` and `twilio` are the external runtime dependencies, pinned in the lockfile. The prototype uses native JavaScript modules to avoid a build step; TypeScript remains a proposed choice for the full application.

## 2. Configure the external credential

Set the path to your existing file, without copying the secret into this repository:

```bash
export OPENAI_API_KEY_FILE=/absolute/path/to/private/.env
export OPENAI_API_KEY_NAME=voice
```

The loader supports either `voice=...` or a record containing `name: voice` followed by `API-key: ...`. It requires exactly one match and a regular file with owner-only permissions (`0600` or `0400`). It reads the file as text and never executes it. An explicitly set `OPENAI_API_KEY` takes precedence over file configuration; unset a stale value if necessary. All variables belong to the server environment.

## 3. Verify access and session startup

```bash
npm run check:access
npm run test:live
```

The first command checks authentication and model visibility. The second is a **paid** WebSocket protocol test: it opens `gpt-live-1.2`, sends approximately one second of synthetic silence, requests closure, and requires a final event with usage. It does not use a microphone or verify speech quality, browser WebRTC, or backend delegation. Run it only after billing is ready; do not repeatedly retry billing failures.

## 4. Start the browser interface

```bash
npm start
```

Open `http://127.0.0.1:3000` on the same machine. Select the HPE topic, explicitly check the paid local-test opt-in, then select **Start voice test**, permit microphone access, and answer the German permission question with a short, clear answer before asking a product question. Select **End test** and verify server-confirmed closure and final voice usage. Headphones avoid feedback. The long-lived key remains on the server.

For another computer, use an authenticated SSH tunnel to the loopback service rather than exposing the unauthenticated server. The phone workflow and production authentication remain future work.

## 5. Controls and failure handling

- One session is reserved before contacting OpenAI; concurrent requests are rejected.
- The default duration is 60 seconds, measured from creation start. `MAX_SESSION_SECONDS` accepts 1–300. The server requests closure at the deadline and after 15 seconds without a browser heartbeat.
- Stop, tab hiding, and page exit release microphone input. The server observes finalization through a separate control connection. A transport disconnect alone is not success.
- Ambiguous creation or missing finalization enters `unconfirmed`, blocking new sessions in the current process. **Restarting clears in-memory state and is not evidence of provider closure.** Check the provider's session state and usage before restarting after an uncertain outcome.
- Timers and cleanup are best effort under network/process failures; they are not a guaranteed spending cap. Configure project spending controls. Client delegation uses the bounded local HPE lookup; no separate Responses model is invoked by this implementation.
- No audio or transcripts are persisted by this application. `store:false` disables optional Live session storage; it is not a claim about all provider retention. No raw provider error messages are logged.

## Verification record

Automated checks cover concurrency, ambiguous creation, finalization timeout, heartbeat loss, late callbacks, shutdown, duration enforcement, credential selection, file permissions, Host/Origin restrictions, and sanitized billing errors. Browser checks verified initial readiness, 390px layout without horizontal overflow, microphone denial, and cancellation while permission was pending. A funded browser WebRTC test with synthetic audio subsequently verified session startup and server-confirmed closure (18.0 seconds). Real microphone speech, interruption quality, and backend delegation still require acceptance testing. Additional regressions cover malformed sideband events, preservation of final usage, and a fixed smoke-test finalization deadline.

Implementation references: [WebRTC](https://developers.openai.com/api/docs/guides/voice-webrtc?api=live), [WebSocket](https://developers.openai.com/api/docs/guides/voice-websockets?api=live), [server controls](https://developers.openai.com/api/docs/guides/voice-server-controls?api=live), [session lifecycle](https://developers.openai.com/api/docs/guides/live-conversations), and [delegation limits](https://developers.openai.com/api/docs/guides/live-delegation).

## HPE agent integration checkpoint — 24 September 2026

- Shared German instructions identify the assistant as created by Werner, ask permission first, and require friendly, respectful conduct. Curated HPE facts retain their source/version metadata; complete handbooks are not ingested.
- Telephone setup is off by default. To configure it privately, set `ENABLE_TELEPHONY=true`, `TWILIO_CREDENTIAL_FILE`, and `TWILIO_PUBLIC_BASE_URL` to a public HTTPS origin. Regional defaults are `TWILIO_REGION=ie1` and `TWILIO_EDGE=dublin`; the credentials and callback validation token must belong to the intended region. An IE1 API key ID/secret is not interchangeable with the regional account Auth Token expected by this loader.
- The telephone callback gateway listens only on `127.0.0.1:3001`. An independently configured HTTPS proxy must route only `/twilio/status`, `/twilio/permission`, and the `/twilio/media` WebSocket there. Never publish the unauthenticated operator service on port 3000. No proxy, host, or carrier account configuration was changed in this checkpoint.
- Before Live media can connect, Twilio reads the exact German introduction and obtains a final Gather speech result. Only an explicitly recognized affirmative answer enables the stream. Ambiguity or no answer receives at most one clarification. This uses carrier speech recognition and can incur additional carrier charges; real recognition and playback remain unverified.
- New call requests require a persisted idempotency key. Unresolved calls block further spending across restarts. Reconcile provider state before manually changing any unresolved journal; no automatic redial or automatic journal deletion is implemented.
- The browser prototype has a permission response deadline and gates lookup through client delegation. Transcript fragments do not define complete turns, so this is not an assured pre-playback consent filter. Browser voice state also remains in memory; do not restart after uncertain provider closure without reconciliation.
- `npm run test:agent-live` is an explicit paid, bounded 15-second synthetic-silence test. It emits flags and usage only. The run on 24 September started, acknowledged instructions, produced audio, and closed with 14 seconds reported usage and zero provider errors. The transcript-based introduction check did **not** pass; exact spoken wording and conversation behavior remain unverified. The command therefore exited with failure as intended.
- Offline tests and the browser UI check are separate evidence: contact save/select and unchecked opt-in were exercised with a temporary database and paid requests disabled. Desktop keyboard focus and 320px layout passed; no horizontal overflow. The initial cross-site document-navigation rejection was corrected while keeping API origin checks.

## Call reports and meeting goal — 24 September 2026

- The introduction now states that the conversation is recorded as a short written summary; the customer's "Ja" covers both. The agent's goal is a follow-up meeting with HPE experts: it asks for preferred days/times, online or on-site, main interest, and an e-mail address (spelled and repeated). It never confirms a fixed appointment.
- Telephone calls use Responses delegation to `gpt-5.6-terra` with reasoning effort `medium`. The backend answers product questions only through the application-owned `search_hpe_knowledge` function. The browser microphone test keeps client delegation because its consent gate depends on client delegation boundaries.
- Calls default to 900 seconds (`MAX_CALL_SECONDS`, 1–1800); the agent receives a wrap-up instruction about 120 seconds before the limit. `MAX_SESSION_SECONDS` still applies only to the browser test.
- Agent and customer transcripts are held in memory during the call. After the call, `gpt-5.6-terra` (`store: false`, default reasoning effort medium) summarizes them and a Markdown report is written to `reports/` (owner-only, ignored by Git) with date, time (Europe/Vienna), duration, contact, product, outcome, and meeting details. Duration comes from Twilio's `CallDuration`, or from local timing if that callback does not arrive within 20 seconds. The transcript itself is not stored. If the customer objects to notes or declines the conversation, only metadata is written. A failed summary still writes a metadata report.
- Verified offline only, with mocked Live, Twilio, and OpenAI responses. Real transcripts, backend tool calls, summary quality, and carrier duration remain unverified.

## QuickSpecs knowledge — 25 September 2026

- Three topics are supported: HPE Private Cloud AI, HPE Alletra Storage MP X10000, and HPE Aruba Networking CX 6300. The knowledge search is scoped to the selected topic, so facts never mix products.
- 41 reviewed facts in `src/hpe-quickspecs-facts.mjs` come from the QuickSpecs PDFs: Private Cloud AI a50009216enw V11 (2026-07-06), Alletra MP X10000 a50009215enw V11 (2026-09-08), CX 6300 a00073540enw V46 (2026-08-03). PDFs were downloaded through the browser (HPE rejects command-line downloads) and extracted with the `hpe-quickspecs` skill's parser. Each fact carries a verbatim quote and page citation; every quote and every number was checked against the cited pages. Prices and performance figures were excluded.
- Known document inconsistencies are stated with page references rather than resolved: Alletra lists 16 JBOFs (pages 2, 5) but "eight storage shelves" (page 11), and 4 vs. 10+2 accelerator nodes.
- Private Cloud AI hardware questions are now answered from QuickSpecs V11, with the notice that the Developer Portal describes a different configuration.
- The `hpe-quickspecs` skill's library search returned only generic navigation links at the time; it was repaired afterwards (outside this repository) and was not used for these facts.

## QuickSpecs knowledge update — 20 December 2026

- Private Cloud AI now follows QuickSpecs a50009216enw V13 (2026-12-07, 13 pages) and Alletra MP X10000 follows a50009215enw V13 (2026-11-02, 24 pages). The operator downloaded both PDFs; they are not committed. CX 6300 stays at V46 (2026-08-03) at the operator's request and was not re-reviewed.
- `src/hpe-quickspecs-facts.mjs` now holds 46 facts: 15 for Private Cloud AI, 17 for X10000 and 14 for CX 6300. Every Private Cloud AI and X10000 fact was checked again against the new PDF: the quote is on a cited page word for word, and every number in the German text is on the cited pages. Table columns were checked against the rendered pages. A second reviewer then read every fact against its pages for meaning.
- Private Cloud AI changes:
  - Small and the RTX Expansion Rack are available air-gapped.
  - Expansion-rack worker nodes are listed with 2 Xeon 64-core CPUs each; all CPU counts now say "per node".
  - Air-gapped is offered with Alletra X10000 storage.
  - New facts: the shared responsibility model (pages 9, 10), kept apart for connected systems, air-gapped systems and the Developer System; and the changes of versions 12 and 13 (page 12).
- X10000 changes:
  - Two Data Intelligence Node variants (DL380 Gen11 with 2 L40S; DL380a Gen12 with up to 8 RTX PRO 6000), as one node or a three-node cluster.
  - The accelerator node is licensed for 2 PB.
  - Replication is described as bi-directional asynchronous.
  - Tech Care is offered as Essential and Critical, in a fact of its own that keeps HPE's conditions.
  - Juniper QFX switches are validated for S3 over RDMA.
  - Effective capacity is stated with its assumption.
  - New facts: external key management, and the changes of versions 12 and 13.
  - Removed: the sentence that limits rise with future software versions, which is gone from the document.
- A Private Cloud AI question that names updates, firmware or installation still gets no operating instructions. It now gets the responsibility fact when it asks who is responsible (`verantwort`, `zuständig`, `aufgabenteilung`).
- X10000 V13 contradicts itself in several places. The facts follow the specification tables and the V13 change note (page 21), and the accelerator fact states its contradiction openly:
  - JBOFs: 16 per cluster (pages 2, 5; 384 drives) but "eight (8) storage shelves" (page 12).
  - Accelerator nodes: "up to 4" (page 4), 8 per cluster (pages 5, 6, 21), and "ten (10) active" plus one or two for high availability (page 15).
  - Usable capacity for capacity-aligned accelerator configurations: 9 PB (page 6) but 8 PB (page 15). No fact states either.
  - Tech Care: "only one level … is currently available" (page 16), followed by two levels.
  - The 5-year Base SKU S3Q51AAE is listed (page 14) and also named as removed (page 21).
  - "Designed to scale to hundreds of nodes" (page 3) against a maximum of 16 (page 4).
  - Data Intelligence licensing is "ordered separately" (page 6) and "included with the hardware SKU" (page 16). No fact states either.
- Private Cloud AI V13 has two: "What's New" (page 3) still names only the air-gapped Large option, and the example template on page 7 gives Small H200 GPUs instead of RTX Pro 6000. The facts follow the tables.
- Not covered by any fact: KV cache, the Catalyst Store limits, and DMR options.
- HPE refuses command-line and automated-browser downloads of the PDFs; a person has to download them. The web version of a QuickSpecs has the same text but no page numbers.
- The repository has no test that compares facts with the PDFs, because the PDFs are not committed. The comparison was run from outside the repository.

Protocol sources reviewed on 24 September 2026: [Twilio Gather](https://www.twilio.com/docs/voice/twiml/gather), [Twilio Media Streams](https://www.twilio.com/docs/voice/media-streams/websocket-messages), [Live transcripts and lifecycle](https://developers.openai.com/api/docs/guides/live-conversations), [Live delegation](https://developers.openai.com/api/docs/guides/live-delegation), [Twilio Call resource (`CallDuration`)](https://www.twilio.com/docs/voice/api/call-resource), [GPT-5.6 Terra](https://developers.openai.com/api/docs/models/gpt-5.6-terra), [Structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs), [Responses `store`](https://developers.openai.com/api/docs/guides/conversation-state).
