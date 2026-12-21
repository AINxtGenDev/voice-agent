# Session Status

Updated: 2026-12-21 (Europe/Vienna).

This is a public project status record. Keep credentials, customer information, recipient numbers, message identifiers, private file paths, and operational configuration outside this file and Git. A detailed private handoff has been preserved outside the repository.

## Resume Here — 2026-12-20

**State:** release 0.2.2 (`f85cb2f`) is deployed, verified through the public URL and tested on the live page. It is a quality pass on the German operator page; see the 0.2.2 section below.
- Release 0.2.1 (`9071a1a`) before it worded the operator page in German only; see its section.
- Release 0.2.0 (`21c825f`) before it moved the agent to `gpt-live-1.2`, updated the Private Cloud AI and X10000 knowledge to QuickSpecs V13, and put the version on the operator page; see its release section.
- **No call has been started from the German page yet.** The microphone test on the live page is also untested.
- A test call the same day (204 s) ran on `gpt-live-1.2` with voice `cedar` and closed cleanly, with a report written.
- Two things from that call are open: consent needed a second answer, and no product question was asked, so the new knowledge has not been heard on a call yet.
- Rollback: the 0.2.1 image is kept on the server as `rollback-9071a1a` (the older `rollback-21c825f` and `rollback-05bcc7a` are still there too).
- The host rebooted at 04:00 on 2026-12-20 and the stack came back on its own.
- The design skill Impeccable, used for releases 0.2.1 and 0.2.2, was removed on 2026-12-21 at the operator's request; see the section below. The page and the server are unchanged by that.

Re-verified on the server after the 2026-10-08 deployment:
- 13 recordings are in the container;
- `MAX_CALL_SECONDS=900`;
- telephony configured, no call reserved;
- UI without login 401, unsigned callback 403;
- the opening recording is served through Caddy (200, `audio/wav`, ETag, byte-identical to Git); an unknown clip returns 404.

Offline suite: 134/134 passing. The user's own untracked files (logo files, `TWILIO_SETUP.md`, `00-prompt.txt`, the two QuickSpecs PDFs) stay uncommitted.

**Working method:** after each change, a critical review subagent checks it, findings are fixed with tests, then this record is updated, committed and pushed. Production deploys need explicit approval. Every release raises the version and date in `src/release.mjs`.

**Verified 2026-10-08 on a real call** (operator's own number, HPE Private Cloud AI, operator-run):
- The operator reported the call as OK. Twilio fetched and played the `<Play>` recordings over port 10556.
- Consent was granted on the first answer (confidence 0.80). The stream started 7.8 s later, after the recorded thanks and question, and Live spoke 0.8 s after that.
- One delegation happened. The call ended at 220 s (Twilio `completed`) with `session.closed`, a clean finalize, and a report written.

**Next steps (pending the operator):**
0. From the 2026-12-20 test call:
   - Say whether the greeting and the conversation sounded like one voice.
   - On the next call, ask a product question (for example whether Small is available air-gapped) and check the log for a delegation. This shows whether `gpt-live-1.2` passes product questions to the backend and its V13 knowledge.
   - Watch whether consent again needs a second answer.
1. GDPR decision: the opening no longer tells callers about the written summary, but a report is still written (see below).
2. Follow-up-meeting request in the 2026-10-21 report: the requested week (from 2026-10-27) has passed. Check whether a proposal was sent, and verify the e-mail address first.
3. Earlier open items:
   - Live drops: none in the last three calls, longest 7:09; cause still unknown.
   - Reliability of spoken e-mail addresses.
   - Upload of the `hpe-quickspecs` skill.
   - Measure the real per-call cost.
   - CX 6300 knowledge is still QuickSpecs V46 (2026-08-03); whether HPE has a newer version was not checked.
4. Optional: Twilio did not serve the recordings from its cache on two calls (2026-11-03). Twilio's own suggestion is to host the media in AWS S3 eu-west-1. That is not worth it while the pause feels fine.
5. From `PRODUCT.md` (2026-12-20): reconcile the README's independence sentence with the HPE-brand decision.
6. The German operator page (releases 0.2.1 and 0.2.2):
   - Start the next call from the page and check the wording of the call line while it runs.
   - Check the page once on the iPhone: no zoom when a field gets the focus, and no hover look sticking to a pressed button.
7. From the 0.2.2 polish: decide whether the page gets the HPE logo and a tab icon (see "Left as it is" in the 0.2.2 section).

## Impeccable Removed — 2026-12-21

At the operator's request: they were not satisfied with the skill and asked for it to be removed for good.

- **Removed from this repository:** `.impeccable/config.json` (the skill's project settings) and the skill's marker comment in [PRODUCT.md](PRODUCT.md).
- **Removed on the operator's machine:** the skill and its helper agents, its engine, its cached installer copies, and this project's local hook wiring (`.claude/settings.local.json`, never in Git).
- **Unchanged:** the operator page, releases 0.2.1 and 0.2.2 and the deployment. No application code, test or server was touched. The offline suite still passes 134/134.
- **Kept:** [PRODUCT.md](PRODUCT.md). It records the operator's decisions about users, purpose and brand, and does not depend on the skill.
- **Consequence:** no design check runs on edits any more. The page tests in `test/operator-page.test.mjs` still guard field size, contrast and the minimum text size.
- The sections below mention `/impeccable` commands and the design hook. They describe what was done at the time; none of it is available any more.

## Release 0.2.2: Polish of the Operator Page — 2026-12-20 (deployed)

At the operator's request (`/impeccable polish`). A final quality pass on the German operator page: the look, the wording and the call logic stay; defects in spacing, states and phone use are fixed.

### Decisions by the operator

- In the „Kontakte“ card, choosing a contact and the call buttons come first; the form for a new contact comes below.
- Deploy 0.2.2 after tests and review, then test it on the live page.

### Change

- **Order of the „Kontakte“ card:** contact selection, details, call buttons and call status first, then „Neuen Kontakt speichern“. On a phone „Anruf starten“ was about 1,900 px down the page; it is now about 1,300 px with a contact selected. The form reports next to its own save button.
- **Spacing:** the two top cards no longer touch; headings, labels and fields that were stuck together have space; the browser-test section is set further apart.
- **Phone use:**
  - Field text is 16 px. Below that, Safari on the iPhone zooms the page when a field gets the focus (known behaviour, not re-tested on an iPhone here).
  - Hover styles apply only where a pointer can hover, so they no longer stick to the last pressed button.
  - Checkbox rows and the footer link are at least 44 px high, and no text is below 12 px.
  - Up to 640 px the call buttons stack.
- **Contrast:** field borders went from 1.93:1 to 3.47:1 on the white card.
- **States:**
  - Error messages are brick red, and a wrong form field is marked. The form message names the field that is wrong.
  - While the first answer about the telephone provider is pending, the page says „Telefonanbieter wird geprüft …“. Before, it showed „Anrufstatus unbekannt“ for a moment on every load.
  - Before a topic is chosen, the preview no longer shows the HPE Private Cloud AI sentence.
  - „Ausgewählten Kontakt löschen“ stands apart from the call buttons and is toned as the one destructive action.
- **Microphone test:** a start that failed or was cancelled keeps its message when the server still reports an earlier test as closed. Before, a denied microphone ended as „Beendet“. A test that closes later is still shown, with its usage.
- **Accessibility:**
  - The caption above the audio player is no longer a `<label>`.
  - The topic selection is no longer reported as invalid from the start.
  - The form fields are tied to the form message.
  - Status lines are written only when their text changes.
- Version line: `Version 0.2.2 · 2026-12-20 · Modell gpt-live-1.2 · Wissensstand hpe-curated-2026-12-20-v4`.

### Review and tests

- **Critical review subagent:** no blocker, and call safety holds (two fast presses sent one start request). Findings, all fixed with tests:
  - The first version of the microphone-test fix could leave „Server nicht erreichbar“ on the badge after the server answered again, and could hide a test that the server ran and closed after a lost answer. The page now remembers which closed test was already there and suppresses only that one.
  - A message still said to wait for the call status „unten“, although the call line is now above it.
  - The two message lines could contradict each other: an outdated list size after a save, and „Es wurde kein Anruf gestartet.“ staying while a call rang.
  - A topic chosen before the topics had loaded showed a load error that stayed.
  - Eleven deliberate breakages passed the first tests.
  - Smaller points: the delete button wrapping alone between 481 and 640 px, a dead style rule, disabled fields too faint to read the called contact's name, and two blocked states that looked like „Bereit“.
- **Tests:** offline suite 134/134 passing (118 before). The page tests grew from 12 to 28. On a scratch copy, 25 deliberate breakages each made a test fail.
- **Checked in a browser** against a scratch server with made-up contacts and a fake telephone provider, at 320, 390, 560 and 1280 px: no horizontal overflow; states seen: ready, call running, no provider, contact without permission, wrong form input.
- Impeccable's detector reported one finding during the work (heading sizes too close when the form heading was 15 px). The form heading now has the card heading's size in a lighter weight, and the detector reports nothing.
- **Not verified:** Safari on an iPhone, Firefox, screen-reader output, and the hover and pressed look of the buttons.

### Left as it is

- The browser's own texts follow the browser's language: the two buttons of the delete confirmation and the audio controls.
- The contact form's product names still differ from the topic names; they are stored values.
- The page has no tab icon, so the browser logs one 404 for it. An icon needs an image file and an entry in the server's list of files; which image is a brand decision.
- [PRODUCT.md](PRODUCT.md) records the page as HPE-branded, but the page shows only the text „HPE AUSTRIA / MARKETING AGENT“ and no logo. Adding it is design work beyond a polish pass.
- While its player is empty, Chrome names the audio player "Unable to play media." whatever caption it has.

### Deployment

- **Deployed 2026-12-20 on the operator's approval** (`f85cb2f` on the server).
- Before the restart: no call open and the server idle. The 0.2.1 image was tagged `rollback-9071a1a`. Only the app container was rebuilt and restarted.
- Verified through the public URL:
  - the page, `/api/version`, a page script and the stylesheet return 401 without login, and an unsigned callback 403;
  - with login, `/api/version` returns `0.2.2`, `2026-12-20`, `gpt-live-1.2` and `hpe-curated-2026-12-20-v4`;
  - the page, both page scripts and the stylesheet are served byte-identical to the files in Git;
  - telephony is configured with no call reserved, the server is idle, and the stored contacts and the three topics load;
  - one recording is served byte-identical to the file in Git.
- **Tested on the live page with login**, at 390 px (phone, touch) and 1280 px:
  - the version line shows 0.2.2, the contacts load, and the microphone test shows „Bereit“;
  - choosing a topic shows that topic's introduction, and before that the neutral sentence;
  - a contact with documented permission plus a topic gives „Bereit. „Anruf starten“ ruft den ausgewählten Kontakt an.“ and enables the start button;
  - an empty form shows the error message in the error tone, marks both fields, and clears a mark on typing;
  - the microphone-test start button unlocks with a topic and the confirmation;
  - no horizontal overflow, no control under 44 px, no text under 12 px.
  - Chrome's console shows only the 404 for the missing tab icon; the label warning of 0.2.1 is gone.
- **Not done in the live test, on purpose:** no call was started, no microphone test was run (it costs money and needs a microphone), and no contact was saved or deleted.
- **Rollback:** tag `rollback-9071a1a` as the running image again, restart the app container without building, and set the server's clone back to `9071a1a`.

## Release 0.2.1: German Operator Page — 2026-12-20 (deployed)

At the operator's request (`/impeccable clarify`). Wording only: layout, colours and the call logic are unchanged.

### Decisions by the operator

- The page is German only.
- All "local prototype" and "synthetic contacts only" wording is removed. The microphone-test hint not to speak real names or customer details stays.
- The people to call are „Kontakte“ everywhere.
- The main buttons are „Anruf starten“ and „Anruf beenden“ (before: "… start conversation" and „Telefonat beenden“).

### Change

- The page, both page scripts, and the two reasons the server gives for a blocked call are German.
- The call line shows states in words, for example „Anruf: läuft. Sprachdienst: aktiv.“, instead of state codes.
- The page words each error itself by HTTP status. The server's English error text is no longer shown; the provider's code is kept when OpenAI rejects a microphone test.
- Deleting a contact while a call is unresolved now says so. Before, it showed the "number already exists" message.
- Dates and numbers use the Austrian format.
- Removed: the header badge, the two small labels above headings, and the footer note "Local development only".
- Small accessibility fixes: the contact form shows the page's own German validation message instead of the browser's, the audio player has a name, and the permission checkbox is tied to its explanation.
- Version line: `Version 0.2.1 · 2026-12-20 · Modell gpt-live-1.2 · Wissensstand hpe-curated-2026-12-20-v4`.

### Review and tests

- **Critical review subagent:** no blockers, and no logic regression found. Findings, all fixed with tests:
  - A call start without an answer said "server unreachable, try again", although the phone may be ringing. It now says the outcome is unknown and to wait for the call status.
  - A repeated request that the server answers with an already finished call was reported as "call started". It now says that no new call was placed.
  - The microphone-test error for a rejection by OpenAI had lost the provider's code, the only diagnostic. The code is shown again.
  - The state `unconfirmed` was worded as an unconfirmed end, although it also covers a call whose start the provider did not confirm. It now reads „unbestätigt“.
  - The German-only test passed with English put back in seven places. It now checks every text on its own, more attributes and quote styles, and a list of the former English words.
  - Smaller wording points: microphone in use, the heartbeat message, two 409 messages, and consistent terms.
- **New tests** (`test/operator-page.test.mjs`, 12 tests): the wording checks, plus the page scripts run against a small fake page and a fake `fetch`. Five of them fail when the flawed texts are put back.
- Offline suite: 118/118 passing (106 before).
- **Checked in a browser** against a scratch server with made-up contacts and a fake telephone provider, at 360 px and 1280 px: no horizontal overflow and no clipped label. States seen: ready to call, call running, no provider, contact without permission, invalid number, duplicate number, empty form. The reviewer checked 320 px.
- Impeccable's detector reports no findings on the changed files. Its screenshot command could not start its bundled Chrome here ("No usable sandbox"), so Chrome DevTools was used instead.
- **Not verified before the deploy:** the page against the real server, a real call started from the new page, and screen-reader output. For what the deploy check covered, see Deployment below.

### Left as it is

- When the server reports the state `closed`, a start error in the microphone test is overwritten within one poll (a denied microphone ends as „Beendet“). This predates the change. **Fixed in 0.2.2.**
- The browser's own texts follow the browser's language: the two buttons of the delete confirmation and the audio controls.
- The contact form's product names differ from the topic names ("HPE Storage Alletra MP X10000" and "HPE Networking" against "HPE Alletra Storage MP X10000" and "HPE Aruba Networking CX 6300"). They are stored values, so they were not renamed.
- The opening preview shows the HPE Private Cloud AI sentence before a topic is chosen. **Fixed in 0.2.2.**

### Deployment

- **Deployed 2026-12-20 on the operator's approval** (`9071a1a` on the server).
- Before the restart: no call open (the last call was finalized) and the server idle. The 0.2.0 image was tagged `rollback-21c825f`. Only the app container was rebuilt and restarted.
- Verified through the public URL:
  - the page, `/api/version` and a page script return 401 without login, and an unsigned callback 403;
  - with login, `/api/version` returns `0.2.1`, `2026-12-20`, `gpt-live-1.2` and `hpe-curated-2026-12-20-v4`;
  - the page, both page scripts and the stylesheet are served byte-identical to the files in Git;
  - telephony is configured with no call reserved, the server is idle, and the stored contacts load;
  - one recording is served byte-identical to the file in Git.
- Checked in a browser with login, at desktop width: German page, the version line `Version 0.2.1 · 2026-12-20 · Modell gpt-live-1.2 · Wissensstand hpe-curated-2026-12-20-v4`, microphone test „Bereit“, no horizontal overflow, no leftover English in the visible text.
- **Not verified on the live page:** a call started from it, the microphone test, phone width (the files are the ones checked at 360 px on the scratch server), and screen-reader output.
- **Found during the check:** Chrome reports "No label associated with a form field" for the caption above the audio player. The player still gets its name from that caption; the element type is wrong. **Fixed in 0.2.2.**
- **Rollback:** tag `rollback-21c825f` as the running image again, restart the app container without building, and set the server's clone back to `21c825f`.

## PRODUCT.md for Design Work — 2026-12-20

- Added [PRODUCT.md](PRODUCT.md) with `/impeccable init`. It records product facts for later design work on the operator page: users, purpose, constraints, brand, evidence and principles. It contains no visual design, and no code changed.
- Four facts come from the operator's decisions that day:
  - The operator page has one user, the operator, on their own phone and laptop.
  - Success means real contacts agree to a follow-up meeting with HPE experts.
  - The operator page is HPE-branded; the operator stated that they are authorized to use the HPE logo and brand.
  - The operator page uses German only. Done in release 0.2.1, see above.
- Everything else is taken from the repository and marked as such.
- **Open:**
  - The README still says the project is independent and does not establish HPE endorsement. This has not been reconciled with the brand decision.
  - No accessibility standard has been chosen.
- **Design hook (removed 2026-12-21 together with the skill):** Impeccable's design hook was switched on for this project at the operator's request (`.impeccable/config.json`). It checked edits to UI files as they were made.
  - It was wired in the project's local Claude settings file (`.claude/settings.local.json`), which Git ignores. It therefore ran only in this project, and only on a machine where that file existed.
  - **Correction:** the first attempt used `impeccable hooks on`. With a user-level skill, that command writes the hooks into the operator's user-level Claude settings, where they ran in every project for about six minutes. That change was reverted the same day. The operator's own setup notes forbid `hooks on` for this reason; do not run it here.
  - The project-only wiring was rehearsed in a scratch home folder first. Session start, an edit, a stop, `doctor --fix` and `context` all left the user-level settings untouched, and the hook reported three planted defects in a test page.
  - Two traps found in the rehearsal:
    - `hooks on` deletes the project file and writes the user-level one again.
    - While a consent file (`.impeccable/config.local.json`) exists, `context` re-adds the user-level hooks whenever the project file is missing. The consent file was therefore removed.
- Impeccable's live mode was not set up. The page's content security policy allows scripts only from its own origin, and live mode loads a helper from another port. Changing that policy needs the operator's consent, and the page is the one deployed to production.

## Release 0.2.0: GPT-Live 1.2, QuickSpecs V13, Version on the Page — 2026-12-20

At the operator's request. Three changes, one release.

### Live model: `gpt-live-1` → `gpt-live-1.2`

- **Why:** the agent ran `gpt-live-1`, which OpenAI deprecated on 2026-12-01 and shuts down on **2027-06-01** ([deprecations](https://developers.openai.com/api/docs/deprecations)). The page names `gpt-live-1.1` as replacement; the operator chose the newer `gpt-live-1.2` ([announcement](https://openai.com/index/introducing-gpt-live-1-2/), 2026-12-18).
- **Checked first:**
  - The project key lists `gpt-live-1`, `gpt-live-1.1`, `gpt-live-1.2` and `gpt-live-transcribe` (`GET /v1/models`, HTTP 200, 95 models). This supersedes the 2026-10-20 entry below.
  - Audio costs the same, $0.05 per active minute ([pricing](https://developers.openai.com/api/docs/pricing)). Live video ($0.07) is not used.
  - Two short Live sessions on `gpt-live-1.2` with the agent's exact telephone settings started and closed cleanly. The server echoed model `gpt-live-1.2`, voice `cedar`, `audio/pcmu` at 8000 Hz, `store: false`, Responses delegation to `gpt-5.6-terra` and `speech_eagerness: medium`.
  - The second session stayed open for 7 s, because Live validates the backend settings only after startup. No `error` event came; it closed with reason `close_requested` (6 s billed). A session expires after 2 hours, well above the 15-minute call limit.
  - The docs name no breaking change. The voice table in the [conversations guide](https://developers.openai.com/api/docs/guides/live-conversations) lists 38 voices without `cedar` or the default `marin`, so the session above is the evidence that `cedar` works. Whether it sounds the same as on `gpt-live-1` is for the operator to judge on a call.
- **Change:**
  - Two constants, `LIVE_MODEL` and `LIVE_VOICE`, now name the model and the telephone voice once. Calls, the browser test, the recording script and the check scripts use them.
  - A recording's file name now follows the model and the voice as well as the text. Recordings made with another model or voice are not found, and telephony refuses to start until they are re-recorded. This keeps one voice from greeting to goodbye.
  - All 13 sentences were re-recorded on `gpt-live-1.2` with `cedar`. Each passed the word-for-word transcript check at the first attempt. The 13 old recordings were removed.
  - The recording script now also rejects a take when the session did not resolve to the expected model and voice, or when the capture stopped less than 150 ms after the voice (a cut-off ending). It waits 3 s after the transcript instead of 1.5 s.
  - One sentence (the identity clarification for CX 6300) had only 18 ms of silence after the voice, so its ending was at risk. It was re-recorded and now has 150 ms, like the other 12.
  - Live time for all recordings and checks: about 140 s, roughly $0.12.
  - The new recordings total 110.4 s against 105.7 s before. One opening is 2.8 s longer (14.3 s). No recording has a pause longer than 0.55 s inside.
  - Each call's log now shows the model, voice and expiry the provider resolved at `live.session.started`, and the reason at `live.session.closed`.
- **Not used:** the new `session.speech_eagerness` setting (how quickly the model replies; default `medium`) and the three new German voices (`nuri`, `juni`, `flitz`).

### HPE knowledge: QuickSpecs V13 for Private Cloud AI and X10000

- **Before:** Private Cloud AI V11 (2026-07-06), X10000 V11 (2026-09-08), CX 6300 V46 (2026-08-03).
- **Now:** Private Cloud AI **V13 (2026-12-07)** and X10000 **V13 (2026-11-02)**. CX 6300 stays at V46 at the operator's request and was not re-reviewed; whether HPE has a newer CX 6300 version was not checked.
- HPE refuses command-line and automated-browser downloads of the PDFs. The operator downloaded both; they stay uncommitted.
- Every fact of both products was checked against the new PDF: the quote is on a cited page word for word, and every number is on the cited pages. 46 facts now (15, 17 and 14). Knowledge version: `hpe-curated-2026-12-20-v4`.
- **Private Cloud AI:**
  - Small and the RTX Expansion Rack are now available air-gapped; only the Developer System is not.
  - Expansion-rack worker nodes are listed with 2 Xeon 64-core CPUs each (before: 86-core).
  - Air-gapped is offered with Alletra X10000 storage.
  - New facts: the shared responsibility model, and what changed in versions 12 and 13.
- **X10000:**
  - Data Intelligence Node: two variants (DL380 Gen11 with 2 L40S; DL380a Gen12 with up to 8 RTX PRO 6000), as one node or a three-node cluster. Before: one L40S node at most.
  - Data protection accelerator: 2 PB licence per node.
  - Replication is described as bi-directional asynchronous (before: active/active).
  - Tech Care comes as Essential and Critical (before: Essential only), in a fact of its own.
  - Juniper QFX5130 and QFX5241 are validated for S3 over RDMA, next to NVIDIA Spectrum.
  - New facts: external key management (Thales CipherTrust Manager, Utimaco), and what changed in versions 12 and 13.
  - Removed: the sentence that limits rise with future software versions; it is no longer in the document.
- **Both documents contradict themselves in places.** X10000 V13 does so on shelves (16 or 8) and accelerator nodes (4, 8 or 10 plus 2), among others. The facts follow the specification tables and the change note; the accelerator fact names its contradiction instead of picking a number. The full list with page references is in [LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md).
- **Search change:** a Private Cloud AI question that names updates, firmware or installation still gets no operating instructions, but it now gets the responsibility fact when it asks who is responsible. Before, every such question was answered with "not reviewed".

### Version on the operator page

- The page shows one line under the header: `Version 0.2.0 · 2026-12-20 · Model gpt-live-1.2 · Knowledge hpe-curated-2026-12-20-v4`. These are the release number, release date, Live model and knowledge version of the running server (`GET /api/version`).
- Version and date live in `src/release.mjs` and are raised by hand with every release. The model and knowledge version come from the code, so they cannot go stale.
- Checked in a browser against a scratch server before the labels "Model" and "Knowledge" were added: the line showed at desktop width and at 360 px without horizontal overflow. The labelled line was not re-checked in a browser.

### Reviews and tests

- **Critical review subagent, model switch:** no blockers. It confirmed that no old model name or recording name is left in the runtime code, that every Live event the code sends or handles still has the same shape in today's docs, and that all 13 recordings are valid 8 kHz μ-law WAV files with no orphans. Findings, all fixed with tests:
  - the voice was not bound to the recordings the way the model was (now both are, and a test rejects a second literal);
  - one recording ended 18 ms after the voice, and the script could not detect a cut-off take (check added, sentence re-recorded);
  - the resolved model and voice were never logged (now logged per call);
  - backend settings are validated only after startup (covered by the 7 s session above; a test call remains the final proof);
  - several documents still named `gpt-live-1` (corrected).
- **Critical review subagent, knowledge and version line:** it read all 31 facts of both products against their pages. It found the mechanical check passing but three statements that could mislead a caller, plus weaker points. All are fixed with tests:
  - the responsibility fact stated the HPE runbook and download links for every variant; HPE lists them only for connected Small, Medium and Large systems;
  - CPU counts had lost "per node" (expansion racks, Small, Medium, Large);
  - the two "what's new" facts did not name their product, so one could answer for the other;
  - the Tech Care times lacked HPE's conditions (reported by telephone, priority 1 and 2, covered hardware);
  - the X10000 "what's new" fact dated native NFS and 400 GbE to version 12, although the document had them earlier;
  - search terms matched unrelated questions ("schlüsselfertig" found key management, "Aufgaben" found responsibility, "neues Rechenzentrum" found "what's new");
  - the release number first lived in `package.json`, which would have re-run `npm ci` on every deployment; it moved to `src/release.mjs`.
- **Not done from the reviews:** no fact covers KV cache, Catalyst Store limits or DMR options. "Welche Server sind in der Large-Konfiguration?" still returns the three size facts and cuts the platform fact; that ordering predates this change.
- **Limit of the tests:** the repository cannot compare facts with the PDFs, because the PDFs are not committed. A wrong number in a fact would pass the suite. The comparison ran outside the repository.
- Offline suite: 106/106 passing (98 before).
- **Rollback:** deploy the previous commit `05bcc7a` as a whole, or switch back to the image tagged before the build. Setting only the model name back does not work: the old recordings were named differently, so telephony would refuse to start. `gpt-live-1` itself stops on 2027-06-01.

### Deployment

- **Deployed 2026-12-20 with the operator's approval** (`21c825f`). The previous image was tagged `rollback-05bcc7a` first; no call was active.
- Verified through the public URL:
  - the page and `/api/version` return 401 without login;
  - with login, `/api/version` returns `0.2.0`, `2026-12-20`, `gpt-live-1.2` and `hpe-curated-2026-12-20-v4`, and the page contains the version line;
  - an unsigned callback returns 403;
  - a new recording is served with 200, `audio/wav` and the `immutable` headers, byte-identical to Git; an old recording's URL returns 404.
- Verified in the container: 13 recordings, `MAX_CALL_SECONDS=900`, telephony configured with no call reserved, no error in the start log.

### Test call — 2026-12-20 15:27

Operator's own number, HPE Private Cloud AI, approved by the operator.

- **Model and voice confirmed:** the call log shows the session resolved to `gpt-live-1.2` with voice `cedar`.
- **Timing:** answered 6.8 s after dialling. Live opened 1.1 s after consent and started 0.7 s later. The stream started 8.9 s after consent, as the recorded thanks and first question finished.
- **End:** 204 s (Twilio `completed`), ended from the phone side. `session.closed` with reason `close_requested`, a clean finalize, and a report written. No errors, no Live drop, no rejected audio.
- **Consent needed two answers.** Twilio reported the first answer with confidence 0.0, so the clarification was played; the second answer was accepted (confidence 0.70). On every call since 2026-09-29 the first answer had been enough. The log does not show what was said, so the cause is open.
- **The new knowledge was not exercised.** The log shows no delegation to the backend. According to the report, the conversation stayed with the opening discovery question and no product question was asked. The V13 facts are therefore verified by the offline suite and the PDF comparison, not yet on a call. Whether `gpt-live-1.2` delegates product questions as readily as `gpt-live-1` did is open.
- **Open:** the operator's judgement by ear on whether the greeting and the conversation sound like one voice.
- Cost by list prices, not measured: about $0.33 (Twilio 3.4 min, Live 171 s).

## Twilio May Cache the Recordings (No Cache Hit Observed) — 2026-11-03

- **Goal:** a shorter wait after "Ja". Measured first, from Twilio's per-call request log for the last 3 calls:
  - the consent callback takes 241–270 ms;
  - the "Vielen Dank …" recording is then downloaded in full every time (200, 260–323 ms), never served from cache.
  - The rest is Twilio's end-of-speech detection, which no log times.
  - Correction to the log review below: the 7.6–9 s from consent to the start of the stream is the recording itself playing (8.3 s for Private Cloud AI), not silence.
- **Fix (`05bcc7a`):** each recording is now served at a URL named by its audio hash, with `Cache-Control: public, max-age=31536000, immutable`, an ETag and a fixed `Last-Modified`.
  - A re-recording gets a new URL, which settles the earlier reason against `immutable`.
  - The text-named URLs return 404.
  - Per [TwiML Play](https://www.twilio.com/docs/voice/twiml/play) (reviewed 2026-11-03), Twilio caches "via ETag and Last-Modified headers" and a cache hit "can take 10ms or less". `max-age` is not documented.
  - Expected saving: up to about 0.3 s after "Ja" and after pickup.
- **Critical review subagent:** no blockers. The new tests fail on the old code (4 tests). Fixed: `Last-Modified` added, plus an `If-Modified-Since` 304; every recording is fetched in tests; the URLs are checked to be unique; the stale comment is corrected. 98/98 offline tests pass (one browser-permission timing test in `live-conversation` failed once and passed on rerun; it is unrelated).
- **Deployed 2026-11-03 at the operator's request** (rollback: `5d3234f`). Verified through the public URL:
  - 200 with the new headers, byte-identical to Git;
  - `If-None-Match` returns 304;
  - the old URL returns 404;
  - the UI without login returns 401 and an unsigned callback 403;
  - telephony is configured with no call reserved, and `MAX_CALL_SECONDS=900`.
- **Test call 2026-11-03 21:01** (operator's own number, HPE Private Cloud AI, at the operator's request):
  - Consent on the first answer (confidence 0.76); Live session ready 2.2 s later; stream started 9.0 s after consent, as the 8.3 s recording finished; one delegation.
  - Ended from the phone side at 243 s (Twilio `completed`), with `session.closed`, a clean finalize and a report written. No errors and no Live drop.
  - Twilio still downloaded both recordings in full (200, 264 ms and 250 ms). This was expected on the first call: the URLs are new, so Twilio's cache was empty. The cache effect is still open, and the next call settles it.
  - Operator feedback: the pause between „Ja“ and „Vielen Dank“ felt fine. No further change to the consent step is planned.
- **Second test call 2026-11-03 21:07, 6 minutes later** (same contact and topic, at the operator's request):
  - Consent on the first answer (confidence 0.71); Live session ready 1.3 s later; 128 s; clean finalize, report written, no errors.
  - **Cache result: no hit.** Twilio again downloaded both recordings in full (200, 325 ms and 250 ms, the same as the webhook round trips), although the same URLs had been fetched 6 minutes earlier.
  - Possible causes (unverified): Twilio's fleet of caching proxies ("may take multiple requests before all of the proxies have a copy") or a cache that ignores `max-age`. The change stays in place: it is harmless and correct. With the operator satisfied with the pause, no further work is planned.
  - The consent callback took 177 ms this time.

## Log Review: Two Clean Calls — checked 2026-11-03

Server event logs (read-only, running `5d3234f`) show two calls since the last entry, both on saved contacts with HPE Private Cloud AI. Neither had a Live drop, error, rejected audio, silence nudge or idle hangup:

| Date | Consent (confidence) | Stream start → first Live audio | Delegations | Duration (Twilio) | End |
| --- | --- | --- | ---: | --- | --- |
| 2026-10-15 | first answer (0.75) | 0.6 s | 7 | 429 s | caller side; `session.closed`, report written |
| 2026-10-21 | first answer (0.99) | 0.7 s | 4 | 335 s | caller side; `session.closed`, report written |

- In both calls, consent to the start of the stream took 7.6–9 s while the recorded thanks and first question played. The Live session was ready about 2 s after consent.
- The late `1006` closes on the media and Live sockets come after `session.closed` and `stop.end`, so they are harmless.
- The 2026-10-21 report has a follow-up-meeting request (preferred times, format, interest). As always, the e-mail address it holds is unverified.
- The host rebooted on 2026-11-01 at 04:00 CET (cause not checked) and the stack came back on its own.
- These are the two longest calls so far (7:09 and 5:35). Earlier Live drops happened around 2 minutes in, so the drop issue may be gone, but the cause is still unknown.

## GPT-Live 1.1 Availability Check — 2026-10-20

Superseded on 2026-12-20: `gpt-live-1.1` and `gpt-live-1.2` are now listed for the project key, and the agent moved to `gpt-live-1.2` (see the 2026-12-20 release above).

- Question: does the agent use `gpt-live-1.1`? No. Telephony, the browser test and the prompt recordings all hardcode `gpt-live-1`.
- Model listing for the project key (`GET /v1/models`, HTTP 200, 141 models, run read-only in the app container) shows only `gpt-live-1` and `gpt-live-transcribe`; `gpt-live-1.1` is not listed. A third-party directory ([LLM Reference](https://www.llmreference.com/model/gpt-live-1.1), reviewed 2026-10-20) describes 1.1 as ChatGPT-only; no official OpenAI source was found.
- A future switch would need the three model references changed, all 13 recordings re-rendered (same voice throughout), and a test call.

## Cost per Call Minute — 2026-10-20

Prices re-checked 2026-10-20; unchanged from [TELEPHONY_COSTS.md](TELEPHONY_COSTS.md). USD, before tax and number rental:

| Component | Price | 1-minute call |
| --- | --- | ---: |
| Twilio outbound to an Austrian mobile, EEA caller ID | $0.0495/min | $0.0495 |
| Twilio Media Streams | $0.0044/min | $0.0044 |
| GPT-Live-1, billed per second | $0.05/min | $0.05 |
| **Subtotal** | | **≈ $0.104** |
| `gpt-5.6-terra` delegation and report | $2.00 input / $12.00 output per 1M tokens | not measured |

- A non-EEA caller ID raises Twilio to $0.2730/min (≈ $0.33 per minute in total).
- Twilio's page does not state its billing increment; whether it rounds up to whole minutes is unverified.
- Live runs only after consent; the recorded opening uses only Twilio.
- For scale: 5 minutes ≈ $0.52; the 220 s test call on 2026-10-08 ≈ $0.38, plus backend tokens.
- **Open:** measure the real per-call total from Twilio's call record and OpenAI usage for one test call.
- Sources: [OpenAI gpt-live-1](https://developers.openai.com/api/docs/models/gpt-live-1), [OpenAI pricing](https://developers.openai.com/api/docs/pricing), [Twilio Austria voice pricing](https://www.twilio.com/en-us/voice/pricing/at).

## One Voice for the Whole Call and Shorter Opening — 2026-10-08

- Operator feedback from a test call with a colleague (2026-10-07): the greeting voice (Twilio `<Say>`, `Google.de-DE-Chirp3-HD-Charon`) was unsatisfying. The Live voice in the conversation (`cedar`) sounded much more natural. Requirement: only that voice, from greeting to goodbye, with no switching.
- Fix (`5d3234f`): every sentence Twilio speaks before Live takes over is now a recording made with the Live model and voice itself (`gpt-live-1`, `cedar`, 8 kHz μ-law WAV) and played with `<Play>`. That covers 13 sentences: the opening, the consent reply with its first question, and two clarifications for each of the 3 topics, plus the goodbye.
  - `scripts/render-voice-prompts.mjs` records the sentences. It keeps a recording only if Live's own transcript matches the text word for word; all 13 passed (one needed a retry).
  - Recording file names are a hash of the text. A wording change therefore needs a new recording, and telephony refuses to start while any recording is missing (fail closed, no fallback to a second voice).
  - The gateway serves the recordings without a signature at `/twilio/audio/<hash>.wav`, because Twilio does not send its standard parameters on `<Play>` fetches ([TwiML Play](https://www.twilio.com/docs/voice/twiml/play), reviewed 2026-10-08). It serves only the known files, with an ETag and `no-cache`, so Twilio can cache and revalidate.
- Learned: GPT-Live keeps streaming silent output audio until the session closes and sends no "audio done" event (as the [voice WebSockets guide](https://developers.openai.com/api/docs/guides/voice-websockets) says). The first recording run waited for a pause and timed out on every attempt. The script now ends GRACE_MS after the transcript is complete and trims the silence. Live usage for both runs was about 13 minutes, ≈ $0.66.
- The opening was shortened at the operator's request (`5bc7bcb`) to: „Guten Tag! Ich bin der HPE KI-Sprachassistent, erstellt von Werner. Darf ich mit Ihnen ein Gespräch zum Thema … führen? Sagen Sie bitte ‚Ja', um das Gespräch zu starten." `HPE_AGENT_PLAN.md` is updated to match.
  - **Open:** the notice about the written summary was dropped from the opening, but a report is still written and the objection path still exists. Whether callers must be informed elsewhere (GDPR Art. 13) is for the operator to decide.
- Critical review subagent:
  - Confirmed: valid WAV headers, 150 ms of silence at each end (no speech cut off), every text the gate can speak is covered, no path traversal.
  - Findings fixed with tests:
    - the startup error now names the missing recordings;
    - a supplied recording set is checked when telephony starts;
    - the call reservation is made only after the TwiML is built;
    - ETag/304 replaces `immutable`;
    - the WAV size fields are checked;
    - a test ties every message the gate can speak to the recordings.
- Verified on a real call the same day: Twilio plays the μ-law WAV recordings fetched over port 10556, and the operator reported the call as OK.

## Contacts Always From the Server Database — 2026-10-06

- Operator report: a contact added on the phone did not appear on a laptop. The contact was in the server database and the public API returned it with `Cache-Control: no-store`. However, the page read the list only once, at load, so a tab opened earlier stayed stale. Not confirmed on the laptop itself; reloading it should show the contact.
- Fix (`dc1264f`, `2200c52`, deployed 2026-10-06): the list re-reads from the server on window focus, when the tab becomes visible, on back/forward-cache restore ([web.dev bfcache](https://web.dev/articles/bfcache)), and every 30 s. The current selection is kept. Status texts no longer say "saved locally".
- Critical subagent review found:
  - a focused dropdown could block every refresh;
  - an older response could overwrite a save or delete;
  - a pending call request could get stuck when its contact was deleted elsewhere.
  All are fixed: only the periodic refresh waits for blur, a version counter discards stale responses, and a 404 (no call placed) reloads the list.
- Browser-verified against a scratch server with synthetic contacts:
  - focus refresh with the dropdown focused;
  - a stale slow response does not remove a fresh save;
  - the periodic refresh is deferred while focused and applied on blur.
  Test data removed. 95/95 offline tests pass.

## Immediate Consent Answer and Longer Calls — 2026-10-06

- Test call (authorized, a saved contact, HPE Private Cloud AI): consent on the first "Ja" (confidence 0.93), then about 4 s of silence before the agent spoke (stream 0.4 s, Live connect 1.2 s, session start 1.5 s, first audio 1.0 s). The call ended at 249 s, 8 s after the one-minute wrap-up instruction ("verabschieden Sie sich"); Twilio's end time precedes the app's hang-up request, so the phone side ended it, not the app or the 300 s limit.
- Fix (`743b599`, not yet deployed): on validated consent, Twilio immediately says „Vielen Dank." plus the topic's first question in the opening voice while the Live session starts in parallel. Live now starts at the signed consent callback instead of at stream start; a forged stream still ends the call and closes Live. Agent audio before the stream starts is held and flushed. The Live instruction tells the agent the question was already asked.
- Calls now default to 15 minutes (`MAX_CALL_SECONDS`, up to 1800), with a gentler wrap-up two minutes before the limit. The server's private `.env` still sets 300 and must be changed at deployment. 92/92 offline tests pass; the new tests fail on the old code.
- Critical review by a subagent (two passes):
  - First pass found a blocker: one test reached the real OpenAI endpoint with a dummy key. Tests now default to an inert Live mock; the second pass confirmed no non-loopback connections.
  - A hangup while Live was still connecting left the call unconfirmed and blocked later calls (reproduced). `stop()` now terminates a connecting socket. This was also checked against the real `ws` library.
  - The Live opens only after the consent TwiML is sent.
  - The phone session instructions now say the carrier voice already asked the first question.
  - Agent audio produced before the stream starts is dropped and logged, not replayed.
  - The deadline is set to the limit + 60 s (Twilio does not document whether `timeLimit` counts from creation or answer).
  - Fixes are in `e574798`.
- Second pass found dead air if the caller stays silent. Now the agent checks in once after 7 s without an answer, and the call ends after 45 s in which neither side speaks (`13d0d2d`). 95/95 offline tests pass.
- Accepted trade-offs:
  - Paid Live now starts at the signed, single-use consent callback rather than at stream-nonce validation. Exposure is bounded by a 20 s startup limit.
  - The caller's audio during the spoken question is not captured, because the stream starts after `<Say>`; an early answer can be clipped.
- Deployed 2026-10-06 at the operator's request: container reports `MAX_CALL_SECONDS=900` and the new code; telephony `configured: true`, no call reserved; UI without login 401, unsigned callback 403. **Next:** a test call to hear the immediate answer, the silence nudge, and the longer call.
- Possible later improvement, recommended by the reviewer: connect the stream first and play a pre-rendered μ-law clip of the thanks and question for each topic over it, using `mark` and `clear` ([Media Streams messages](https://www.twilio.com/docs/voice/media-streams/websocket-messages)). The voice match with Twilio's `<Say>` is unverified.

## Call Ended Right After "Ja" — 2026-10-05

- Three calls (HPE Private Cloud AI, a saved contact, authorized by the operator) all ended immediately after consent. Logs: consent granted (confidence 0.81–0.98), media stream opened, then the first audio frame was rejected as "Invalid audio" and the call was hung up before Live started.
- Cause: a race in the media handler. The `start` handler awaits before recording the stream ID; Twilio's first audio frames arrive in the same network read, so they were checked against a still-empty stream ID and treated as invalid. Earlier calls only worked because the frames happened to arrive separately.
- Fix: audio received while `start` is still being validated is dropped (Live is not open yet). Audio before `start` or with a different stream ID is still rejected. Regression test sends `start` and audio in one chunk (fails on the old code). 91/91 offline tests pass. Deployed (`652d8a4`); unsigned callbacks still return 403 and the UI 401 without login.
- Verified on a real call (authorized, operator's own number, HPE Private Cloud AI): consent on the first "Ja" (confidence 0.88), no audio rejected, Live started 2.4 s after consent and spoke 0.8 s later. The dialogue ran about 3.5 minutes until the caller hung up (Twilio `completed`, 233 s); `session.closed` received and the report was written with follow-up-meeting details. No Live drop this time.

## Shorter Wait After "Ja" — 2026-10-05

- Operator feedback on the verified call: the wait between "Ja" and the agent's first words was too long. Measured from the log: consent callback → stream 0.4 s, Live connect 1.2 s, session start 1.2 s, first audio 0.8 s; before that, Twilio waited for 2 s of silence (`speechTimeout: '2'`) before reporting the answer. Total silence about 6–7 s.
- The permission prompt now uses `speechTimeout="auto"`, so Twilio stops at the first pause ([TwiML Gather](https://www.twilio.com/docs/voice/twiml/gather), reviewed 2026-10-05; `auto` is only excluded together with `speechModel`, which is not set). Expected saving about 1–2 s. 91/91 offline tests pass. Not yet heard on a real call.
- Remaining delay is the OpenAI Live connection (about 3 s). Opening Live earlier would change the permission gate (no paid Live session before validated consent and stream), so it is left as a separate decision.

## Dropped Live Connection Handling — 2026-09-29

- Fourth test call (authorized, operator's own number): consent on the first "Ja" (confidence 0.98) and the agent spoke 1 s after `session.started` — the speak-first fix works.
- About 1:45 into the conversation the OpenAI Live WebSocket closed abnormally (code 1006, no reason, no `error` event) while the call was active; the operator confirmed the call was cut off, not hung up. The first stuck call (16:30) matches the same pattern (~2 min); the 2:49 call closed normally. Cause on OpenAI's side is unknown.
- The app used to block all further calls after such a drop. It now treats a closed Live socket as ended — as in OpenAI's own WebSocket example, which logs missing final usage and continues — hangs up, finalizes the call, and writes the report with „Sprachdienst: Verbindung unerwartet getrennt; Nutzung unbekannt". Close logs include the time since the last Live message; `response.event` logs now carry the inner type and skip deltas. A regression test covers the drop (it hangs on the previous code). 90/90 offline tests pass.
- The stuck call was reconciled manually again (Twilio `completed`, 133 s; DB backup taken).
- **Open:** why the Live connection drops (next step: check whether the drop correlates with delegation/backend activity or elapsed session time; consider reconnecting a new Live session mid-call or a spoken apology before hangup).

## Agent Speaks First After Consent — 2026-09-29

- Operator feedback on the third call: after "Ja" nothing happened until "Ja" was repeated several times. Logs show the first "Ja" was accepted (single `consent_granted`); the silence was the Live agent waiting for the caller, because the post-consent instruction did not ask for immediate speech. Per [GPT-Live: Greet before the caller speaks](https://developers.openai.com/api/docs/guides/live-conversations#greet-before-the-caller-speaks) (reviewed 2026-09-29), the instruction now says to speak immediately without waiting, then pause and listen. `live.first_audio` is logged. 89/89 offline tests pass; deployed (`316f529`); not yet verified on a call.
- The operator still reported a female voice before the male one; Twilio logged no voice error. Unresolved pending the operator's description.

## Consent Wording, Event Logging and Clean Test Call — 2026-09-29

- Added a JSON event log (identifiers, states, provider event types; no audio, transcripts or numbers) to `docker compose logs app`, and the matched permission rule plus Twilio confidence per answer.
- Second test call ended at the permission check: the operator said "Selbstverständlich", Twilio's transcript (not logged) matched a refusal rule. "Selbstverständlich" and "Natürlich" are now accepted, and the opening ends with „Sagen Sie bitte ‚Ja', um das Gespräch zu starten." 88/88 offline tests pass.
- Third test call (authorized, operator's own number): consent granted on the first answer (confidence 0.87), Live active 2 s later, 3 min 18 s total, `session.closed` received and call finalized cleanly; report written with follow-up-meeting details. The earlier `unconfirmed` closure did not recur; its cause remains unknown (that call ended by the caller hanging up, this one by the agent-side stop).

## Test Call via Docker and Male Opening Voice — 2026-09-29

- First call through the Docker deployment (operator's own number, HPE Private Cloud AI, authorized): Twilio accepted port 10556 for callbacks and the Media Streams WebSocket; consent gate, Live session (`cedar`) and dialogue worked. Twilio reports `completed`, 156 s, with one call notification (error 31921, not yet investigated).
- The Live connection closed without `session.closed` one second after hangup, so the call stayed `unconfirmed`, blocked new calls, and wrote no report (dialogue was in memory only). Reconciled manually against Twilio's call record (backup taken), then restarted the app. Root cause not established: the app writes no logs.
- Operator feedback: a female voice (Twilio `<Say>` default) read the opening, then the male Live voice followed, which felt confusing and slow (~22 s from pickup to Live). The opening and farewell now use `Google.de-DE-Chirp3-HD-Charon` (male, per [Twilio TTS voices](https://www.twilio.com/docs/voice/twiml/say/text-speech), reviewed 2026-09-29). The pre-Live permission gate is kept. 87/87 offline tests pass; not yet heard on a real call.

## Operator Acceptance of Topic Knowledge — 2026-09-29

- The operator confirmed that the agent has very good foundational knowledge across all three topics (HPE Private Cloud AI, HPE Alletra Storage MP X10000, Aruba Networking CX 6300) and can independently conduct an initial customer conversation.
- Per the operator, it answers fundamental technical questions competently and explains the key benefits of each solution clearly, for example "What are the key benefits of …?" for each of the three products, and it identifies key requirements in initial discussions.
- This is the operator's qualitative assessment from their own use; no scored evaluation set or automated test backs it.
- Also added to the README under [Operator acceptance: topic knowledge](README.md#operator-acceptance-topic-knowledge).

## Contact Permission Recorded — 2026-09-29

- "… start conversation" stayed disabled for two saved contacts because their contact permission was not documented (intended gate). The operator confirmed permission; both records were updated in the server's contact database (backup taken first). All three contacts are now callable.
- The UI still cannot change permission on an existing record (re-saving the same number returns 409); use delete and re-save, or add an update action later.

## Consultant Conversation Style — 2026-09-25

- The agent's German instructions now follow the user's senior-consultant prompt: challenge → requirement → solution → benefit → next step, one question at a time, 20–40-second turns, proactive two-or-three-benefit framing, interest signals, objection handling (information request, existing solution, no budget), no competitor criticism, and a summary before closing.
- Kept unchanged: AI disclosure and identity ("erstellt von Werner", no HPE employment claim), the server-side permission gate, stop/opt-out handling, evidence-only answers, and no fixed appointment confirmation.
- References and installation counts are **not** mentioned: no approved references exist yet. They can be added later as a checked knowledge source.
- After consent the agent asks a topic-specific discovery question instead of a product question. The selected topic leads; the knowledge search adds another product's facts only when the question names it (Private Cloud AI, X10000/Alletra, CX 6300/Aruba).
- Telephone voice changed from `marin` to `cedar` (intended as male; gender and gpt-live-1 support are unverified until a test call).
- 87/87 offline tests pass. Deployed to the Docker host on 2026-09-25 (`0ca4cb0`; login, signed-gateway rejection and telephony status re-checked). Not yet verified on a real call.

## Docker Deployment — 2026-09-25

- Reboot test on 2026-09-25: the host came back within about 40 seconds and the Docker stack restarted on its own. Login, signed-gateway rejection, telephony status, and DuckDNS update all passed afterwards.
- The UI login now uses operator-defined credentials kept in a private file on the server (only a hash is in the Caddy configuration).
- README updated for the Docker deployment and Pages shutdown; the user's earlier uncommitted README edits were included at their request.

- The agent now runs in Docker on a private home server behind Caddy at `https://voicehpe.duckdns.org:10556` (commit `3a1cbd7`). Let's Encrypt certificate obtained via DuckDNS DNS-01; a DuckDNS updater refreshes the address every 5 minutes.
- The operator UI requires a password (Caddy basic auth). Only `/twilio/*` is open, and unsigned requests are rejected (403). The app container has no host port. Credentials, contact database and reports are mounted from private host directories outside Git.
- Code change: `PUBLIC_UI_ORIGIN` (one accepted HTTPS origin) and `LISTEN_HOST`. 84/84 offline tests pass.
- Verified from the server: 401 without/with wrong password, 200 with password, telephony `configured: true`, signed-gateway rejection, valid certificate. Reachability from outside the home network was confirmed by the user on a phone over mobile data (login and UI work). **Not yet verified:** whether Twilio accepts the non-443 port for callbacks and the media WebSocket (its docs only name 443). A bounded test call settles both; it needs explicit authorization.
- GitHub Pages was disabled at the user's request on 2026-09-25 (API and public URL both return 404). Previous source: `main` `/docs`. `docs/` remains in Git; removing it is a separate decision.

## Call Reports, Meeting Goal, and Terra Delegation — 2026-09-24

- After each telephone call, a Markdown report with date, time, duration, contact, outcome, and follow-up-meeting details (preferred times, online/on-site, interest, unverified e-mail) is written to the Git-ignored `reports/` directory. `gpt-5.6-luna` wrote the summary with `store: false` (switched to `gpt-5.6-terra` later the same day); transcripts are not stored. Duration comes from Twilio's `CallDuration`, with local timing as a fallback.
- The opening now announces the written summary before asking permission. An objection to notes, or a declined conversation, produces a metadata-only report. The agent's goal is a follow-up meeting with HPE experts; it never confirms a fixed appointment.
- Telephone Live sessions now use Responses delegation to `gpt-5.6-terra` (reasoning effort medium) with the application-owned HPE knowledge function. The browser microphone test keeps client delegation. Calls default to 5 minutes with a wrap-up instruction about 1 minute before the end.
- Three user-requested contacts were added to the private local database with contact permission not documented (calling blocked until recorded). Their details are intentionally excluded from this public record. The user designated one of them for future test calls; a real call still requires Twilio setup, a public HTTPS backend, and explicit authorization.
- Verification: 80/80 offline tests passed, with mocked Live, Twilio, and OpenAI. One ordering defect (report emitted before final call state) was found by the new tests and fixed. No real call or paid request was made.

## Contact Database and Start Gating — 2026-09-24

- The local prototype's SQLite contact database (`.private/`, owner-only, not in Git) now also stores the product for each name and mobile number, matching the public page's form. Existing databases are migrated in place by adding a column; the local database was backed up before migration.
- The GitHub Pages overview still stores contacts only in browser localStorage; it cannot write to a database without a backend. Contacts saved there were not imported.
- The topic now has no default. “… start conversation” (formerly “Activate voice agent”) is enabled only after a topic and a person are chosen; the microphone test also requires a topic. Server-side tests confirm requests without a topic are rejected and start no call.
- Verification: 74/74 offline tests passed. Browser check used a temporary synthetic database and a fake telephone provider: button disabled without a topic or without a person, one fake start only after clicking, 320px layout without horizontal overflow. No real call, SMS, or paid request was made; temporary resources were removed.

## HPE Agent Implementation Checkpoint — 2026-09-24

**Work stopped at the user's request; resume next session.** No further paid tests or calls should run automatically. Next steps: investigate why the bounded Live test did not recognize the required introduction; add regression coverage for definitive call rejection and late closure reconciliation; then finish regional telephone configuration and obtain the intended private HTTPS backend address before public integration. A live customer call still requires explicit destination-specific authorization.

- Implemented shared German identity and permission rules, a curated versioned HPE lookup, and Live client-delegation integration. Three subagents contributed; one stopped at a runtime credit limit and its remaining integration work was handled in the main session.
- Added a telephone permission gate using signed Twilio Gather callbacks before opening Live media, one clarification, topic validation, stop controls, contact suppression, durable call/request records, and duplicate-request protection. Regional defaults are IE1/Dublin. No real telephone call was made; carrier recognition and audio behavior remain unverified.
- Added local topic selection, introduction preview, explicit paid microphone-test opt-in, call status and stop controls. Corrected the shared credential parser so a named OpenAI record does not consume another provider's later key.
- Offline suite passed 73 tests before the final documentation checkpoint. Browser UI tests used a temporary synthetic database with paid requests disabled: contact save/select, unchecked opt-in, keyboard focus, and 320px layout passed. Initial document-navigation rejection was fixed; API origin validation remains. Temporary browser/server resources were closed.
- Bounded live check: startup, instruction acknowledgment, output audio, and server-confirmed closure succeeded; usage reported 14 seconds, zero provider errors. The introduction transcript check did **not** pass, so the overall live acceptance test failed. Exact spoken introduction, microphone dialogue, interruptions, and end-to-end grounded answers remain unverified.
- Public GitHub Pages calling remains disabled. HTTPS backend address and production authentication are still missing; no public deployment or account configuration was performed. Full HPE manual ingestion, reporting and email remain outstanding. See [LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md) for configuration and limits.
- This is an implementation checkpoint, not production acceptance. User requested updating the session record, committing and pushing it.

## German HPE Voice Agent Requirements — 2026-09-24

- Added [HPE_AGENT_PLAN.md](HPE_AGENT_PLAN.md): selected person/topic workflow, German dialogue, very friendly and respectful conduct, introduction as an AI-based HPE Sprachassistent created by Werner, and explicit permission before product discussion.
- Added [HPE_PRIVATE_CLOUD_AI.md](HPE_PRIVATE_CLOUD_AI.md): all seven requested HPE sources, review coverage, initial grounded statements, and unresolved version differences. Both support pages were verified in the connected browser; the task browser session was closed.
- The supplied administration link identifies version 1.5; newer documentation is listed in the support index. Developer-system specifications also differ between the developer page and QuickSpecs. The plan requires version-specific answers.
- This is a requirements and knowledge-planning update. No calling integration, production knowledge index, or live call was activated. Telephone remains the provisional channel pending the user's answer.

## Voice API Pricing Comparison — 2026-09-24

- Added a sourced 1-, 3-, and 5-minute GPT-Live-1 versus Gemini 3.8 Live comparison to [README.md](README.md#voice-api-cost-comparison).
- Gemini figures are illustrative new-audio subtotals with explicit listening/output assumptions. Repeated-context billing and additional usage prevent determining its total cost from session duration alone.
- No Gemini integration or paid Gemini test was performed. Existing unrelated local changes were preserved.

## GPT-Live API Verification — 2026-09-24

- Authenticated model discovery returned HTTP 200 and listed `gpt-live-1`.
- A bounded WebSocket smoke test against `/v1/live/sessions` received `session.started`, sent synthetic silence, and received `session.closed` with no provider errors. The final reported usage was zero seconds; this does not establish an invoice amount or sustained audio processing.
- This verifies authenticated session startup and server-confirmed closure. Spoken responses, microphone quality, interruptions, delegation, browser WebRTC, and telephone calls were not tested.
- The existing credential loader rejected the shared credential file. The test selected only the intended credential in memory; no credential was printed, copied into the repository, or changed. The loader remains unchanged and needs a separate correction before that file can be used directly by the existing scripts.
- Browser verification was unavailable because the browser-skill extension had no connected browser.
- Sources reviewed on 24 September 2026: [GPT-Live 1 model](https://developers.openai.com/api/docs/models/gpt-live-1) and [GPT-Live guide](https://developers.openai.com/api/docs/guides/live). Test results above are direct observations from the authenticated API test.

## Conversation Button — 2026-09-23

- Published as `19d9c41`. Verified the public HTML matched the committed page. Desktop and 320px mobile checks passed without horizontal overflow; the button was confirmed disabled.

- Added a large full-width button labeled "... start conversation" below the contact form.
- The control is disabled and explains that telephone calling is not connected. No call API, customer call, or message is triggered. Enable only after the voice integration and required checks are complete.
- Previous section removal was deployed as `6cb06e6`; public HTML matched and desktop/320px layout checks passed.

## Website Section Removal — 2026-09-23

- Removed the development-status panel, FAQ, and project telephone-number section as shown in the user's screenshot, together with their navigation/footer links.
- Preserved the rotating logo, product selection, saved-contact dropdown and form, planned workflow, and independent-project footer.
- This supersedes earlier descriptions listing those removed sections. Contact storage behavior and voice readiness are unchanged.

## Session Update Preference

- User requested automatic session-record updates, commits, and pushes after meaningful progress. Apply this within the authorized task scope; review staged content and exclude personal contact details, credentials, private paths, and unrelated application work.
- This is a working preference for assisted sessions, not a background service or scheduled job.

## Current Handoff

- Website updates are deployed on GitHub Pages. The saved-name dropdown is above Full name; selection fills contact details and the stored product.
- Three requested contacts were saved and verified in the connected browser profile. They will not automatically appear on another device or profile. Refresh an already open page to load the latest UI; browser-local saved contacts survive reload.
- The logo rotates slowly without a visible pause control. Reduced-motion preferences disable animation through CSS.
- No telephone calls or messages were initiated by the website work. Voice integration remains unfinished.
- Latest website commit: `19d9c41`, adding the large "... start conversation" button below the form. Public HTML was verified to match after deployment. The button remains disabled until telephone integration is ready.
- The development-status panel, FAQ, and telephone-number section were removed in `6cb06e6`. Their navigation links were removed as well.
- Preserve unrelated uncommitted prototype changes; this public record contains no personal contact details.

## Saved Contact Dropdown and Logo Control Update

- Published as `129893d`; GitHub Pages build completed and public HTML matched the committed file. Added the three user-requested contacts through the live form in the connected browser profile and confirmed all three dropdown entries persisted after reload. No contact details were committed or uploaded. Browser session was closed.

- Added a saved-name dropdown above Full name. Selecting a saved contact fills its name, phone number, and product; saving updates the selected record.
- Contacts now persist in browser localStorage on the current device/profile. No contact values are embedded in source or uploaded. The user requested three initial contacts; their personal details are intentionally excluded from this public record.
- Removed the visible rotation pause control at the user's request. The slow logo animation retains a reduced-motion CSS override.
- Local browser verification passed for save/reload persistence, dropdown autofill, update without duplication, delete/reload persistence, absence of pause control, and 320px layout without overflow. Dummy test data was removed.
- This entry supersedes earlier temporary-contact and pause-control descriptions below. Browser storage is not a shared or authenticated customer backend.

## Earlier Website Design and Form Update — Superseded by Saved Contacts

- Removed the introductory hero and illustrative conversation at the user's request. The contact/product form now follows the header directly. Included in this website publication.

- Added the user-supplied HPE WebP logo under docs/assets with a 24-second Y-axis rotation, pause/resume control, and a reduced-motion CSS override.
- Added a colorful responsive presentation, name/phone form, and the three requested HPE product options.
- At this earlier stage, contacts were temporary in-memory entries cleared on reload. This was subsequently replaced by browser-local persistence in `129893d`. No server submission, call, or SMS is triggered.
- Browser checks passed for logo loading, animation pause, exact product options, invalid-number rejection, number normalization, duplicate prevention, removal, literal rendering of HTML-like input, and clearing on reload. No browser storage entries were created.
- Desktop screenshots and 320px mobile screenshots inspected; 320px and 768px viewports had no horizontal overflow. Reduced-motion rule is implemented but was not separately emulated.
- User requested committing and publishing these changes to GitHub Pages for testing. Publication includes only the website, its supplied logo asset, and this public session record; unrelated local application work remains excluded.
- Published website commit: `7d48dc3` — Add animated HPE logo and temporary contact form. Public HTML and logo both returned HTTP 200 and matched the committed files exactly after deployment.
- The earlier temporary form was superseded by the saved-contact implementation above. Contacts still are not stored on a server, and no calls/messages are initiated.

## Published Website — Disabled 2026-09-25

- Superseded by the Docker deployment; the entries below are historical.

- Live website: [Voice Agent](https://ainxtgendev.github.io/voice-agent/).
- GitHub Pages publishes `docs/` from `main`. The repository remains public.
- Initial website commit: `cc694b9`. Latest functional website publication: `19d9c41`. Saved-contact deployment verification was recorded in `483cb36`.
- Deployment completed successfully. The public HTTPS response returned HTTP 200 and its HTML matched the committed website exactly.
- The site includes the animated HPE logo without a pause button, browser-saved contact form and name dropdown, product selector, planned workflow, development status, FAQ, and approved project telephone number. The introductory hero and illustrative conversation were removed at the user's request.
- Desktop and mobile layouts were inspected. A 320-pixel viewport had no horizontal overflow; keyboard focus, FAQ keyboard interaction, and in-page anchor targets passed checks. Whitespace checks passed.

## Twilio Verification

- README publication commit: `5991ede` — Document Twilio number and verified SMS delivery.
- Outbound SMS was verified through the Ireland (`IE1`) API: one authorized test returned `delivered`, and the recipient confirmed receipt. Do not repeat this completed test automatically.
- The successful request used IE1-specific credentials and `api.dublin.ie1.twilio.com`; SDK configuration requires region `ie1` and edge `dublin`.
- The Console tryout has not been verified as fixed.
- The project number is voice-enabled in IE1. No live telephone call was placed during this work; telephone connection, two-way audio, and hangup behavior remain unverified.
- SMS delivery does not establish voice readiness or full production readiness.

## Local Implementation Status

- A local browser voice prototype and customer storage exist but remain uncommitted.
- Earlier synthetic-audio connection and server-confirmed closure checks passed. Real microphone conversation quality, interruptions, and delegation remain unverified.
- Telephone integration and public callback configuration remain unfinished. Email delivery and production authentication are not implemented.
- Existing unrelated working-tree changes were preserved during documentation and website publication. Inspect the current files before resuming; earlier runtime observations may be stale.

## Next Steps

1. With explicit authorization, run a bounded test call through the Docker deployment to the designated test contact (start it from the UI). Verify port 10556 with Twilio, the `cedar` voice, the consultant style, e-mail spelled back, and the report. If Twilio rejects the port, forward external 443 instead.
2. Provide approved references (customer or industry, challenge, verified outcome, naming permission) if the agent should mention implementation experience.
3. Upload the repaired `hpe-quickspecs` skill to claude.ai.
4. Keep this public status record current; retain private troubleshooting details separately.

## Sources

Reviewed on 23 September 2026:

- [Twilio error 21663](https://www.twilio.com/docs/api/errors/21663).
- [Programmable Messaging with Twilio Regions](https://www.twilio.com/docs/global-infrastructure/messaging-api-with-twilio-regions).
- [Regional API credentials](https://www.twilio.com/docs/global-infrastructure/manage-regional-api-credentials).

Project-specific results above are based on API responses, recipient confirmation, browser checks, and the successful GitHub Pages deployment recorded during this session.
