# Voice Agent

Prototype and implementation plan for a mobile-first customer conversation assistant using OpenAI `gpt-live-1.2`.

**Status:** the prototype runs in Docker on a private home server behind a password-protected HTTPS endpoint (see [Docker deployment](#docker-deployment)). Real outbound Twilio IE1 calls with spoken consent, a German conversation and an automatic call report have been verified through the Docker deployment since 29 September 2026, most recently on 3 November 2026. Private customer storage is implemented. Email delivery and production-grade authentication are not implemented.

**Release 0.2.0 (20 December 2026):**

- **Live model:** `gpt-live-1.2`. The project started on `gpt-live-1`, which OpenAI [retires on 1 June 2027](https://developers.openai.com/api/docs/deprecations). The 13 sentences the carrier plays before the conversation were re-recorded on the new model, so the greeting and the conversation use the same model and voice.
- **HPE knowledge** (`hpe-curated-2026-12-20-v4`): HPE Private Cloud AI QuickSpecs V13 (7 December 2026) and HPE Alletra Storage MP X10000 QuickSpecs V13 (2 November 2026). HPE Aruba Networking CX 6300 stays at V46 (3 August 2026) and was not re-reviewed.
- **Version on the operator page:** the line under the header shows the release number and date, the Live model and the knowledge version of the running server. Version and date are set by hand in `src/release.mjs` with every release.
- **Deployment:** deployed on 20 December 2026 and verified through the public URL. A test call the same day ran on `gpt-live-1.2` with the `cedar` voice and closed cleanly. No product question was asked on that call, so the updated knowledge is verified offline and against the PDFs, not yet on a call.

**Release 0.2.1 (20 December 2026):** the operator page is worded in German only. The people to call are „Kontakte“, the buttons read „Anruf starten“ and „Anruf beenden“, and the page no longer calls itself a local prototype. Deployed on 20 December 2026 and verified through the public URL; no call has been started from the German page yet.

**Release 0.2.2 (20 December 2026):** a quality pass on the operator page. In the „Kontakte“ card, choosing a contact and the call buttons now come before the form for a new contact. Spacing, field contrast, error and loading states and phone use (field text size, touch targets) are fixed, and a failed microphone test keeps its error message. Deployed on 20 December 2026, verified through the public URL and tested on the live page without starting a call.

- [Implementation plan](PLAN.md)
- [Deutscher HPE-Sprachagent: Ablauf und Gesprächsregeln](HPE_AGENT_PLAN.md)
- [HPE Private Cloud AI: Quellen und Wissensstand](HPE_PRIVATE_CLOUD_AI.md)
- [API key setup and next steps](NEXT_STEPS.md)
- [Local prototype: commands, verification, and recovery](LOCAL_DEVELOPMENT.md)
- [Telephone provider cost comparison](TELEPHONY_COSTS.md)
- [Session status](session.md)

GitHub Pages was disabled on 25 September 2026; `docs/` is kept only as the former planning overview. Never commit customer information, private phone numbers, transcripts, reports, credentials, or private operational configuration. The project Twilio number below is explicitly approved for publication. The production customer application requires an authenticated backend and suitable application hosting.

The proposed assistant is named HPE-Austria-Marketing-Agent. This repository is an independent project and does not establish HPE endorsement or authorization to represent HPE.

Use Node.js 22.17 or later. Run `npm ci` and `npm test`, then configure `OPENAI_API_KEY_FILE` (an external private file) or `OPENAI_API_KEY` before `npm start`. Open `http://127.0.0.1:3000` on the same machine. By default the server binds only to loopback. `public/` contains the prototype UI.

Maintain public progress notes in `session.md` after significant work. This file is tracked; keep private handoff details, credentials, and conversation content outside the repository.

## Operator acceptance: topic knowledge

On 29 September 2026 the operator confirmed that the agent has very good foundational knowledge across all three topic areas (HPE Private Cloud AI, HPE Alletra Storage MP X10000, Aruba Networking CX 6300) and can independently conduct an initial customer conversation. According to the operator, it answers fundamental technical questions competently, explains the key benefits of each solution clearly (for example, "What are the key benefits of HPE Private Cloud AI?"), and identifies key requirements in initial discussions.

This is the operator's qualitative assessment from their own use of the agent. No scored evaluation set or automated test backs it.

## Docker deployment

The agent runs as two containers defined in [deploy/docker-compose.yml](deploy/docker-compose.yml): the Node.js app (built from the [Dockerfile](Dockerfile)) and Caddy as HTTPS reverse proxy ([deploy/Caddyfile](deploy/Caddyfile)).

- **Address:** `https://voicehpe.duckdns.org:10556`. The certificate comes from Let's Encrypt through the DuckDNS DNS-01 challenge; a cron job keeps the DuckDNS record current.
- **Access:** the operator UI requires a password (Caddy basic auth). Only `/twilio/*` is public, and the app rejects requests without a valid Twilio signature. The app container publishes no host port.
- **Configuration:** copy [deploy/.env.example](deploy/.env.example) to `deploy/.env` (mode `0600`, Git-ignored). Credentials, the contact database, and call reports are mounted from private host directories outside the checkout. The app reads `PUBLIC_UI_ORIGIN` (the one accepted HTTPS origin) and `LISTEN_HOST`.
- **Update:** `git pull && docker compose up -d --build` in `deploy/`. Stop with `docker compose down`.
- **Verified 25 September 2026:** certificate issued; login refused without or with a wrong password and accepted with the correct one, including from a phone over mobile data; unsigned Twilio requests rejected.
- **Verified 29 September 2026:** Twilio accepts port 10556 for callbacks and the Media Streams WebSocket, although its [documentation](https://www.twilio.com/docs/global-infrastructure/firewall-configurations/media-streams-configuration) names only port 443. Since 8 October 2026 it also fetches the recorded sentences over that port.

## Voice API cost comparison

Reviewed on **24 September 2026**; the GPT-Live price was re-checked on 20 December 2026 and is the same for `gpt-live-1.2`. USD paid-tier prices; telephone charges, hosting, and taxes are excluded. Gemini is a proposed alternative and has not been integrated or tested in this project.

| Session duration | GPT-Live-1.2 voice session | Gemini 3.8 Live: illustrative new-audio subtotal* |
| --- | ---: | ---: |
| 1 minute | $0.05 | approximately $0.014 (1.4 cents) |
| 3 minutes | $0.15 | approximately $0.042 (4.2 cents) |
| 5 minutes | $0.25 | approximately $0.070 (7 cents) |

**GPT-Live-1.2:** $0.05 per active audio minute, billed per second. Calculation: session minutes × $0.05. Live video, which this agent does not use, costs $0.07 per minute. Backend model and tool usage is additional. [OpenAI pricing](https://developers.openai.com/api/docs/pricing).

**Gemini 3.8 Live (`gemini-3.8-live`):** Google lists audio input at $3 per million tokens (approximately $0.005 per audio minute) and audio output at $12 per million tokens ($0.018 per audio minute). Text input is $0.75 and text output, including thinking, is $4.50 per million tokens. [Google API pricing](https://ai.google.dev/gemini-api/docs/pricing).

*Gemini example: the model listens throughout the session and speaks for half its duration. Using Google's displayed per-minute equivalents, the new-audio subtotal is `minutes × ($0.005 + 0.5 × $0.018) = minutes × $0.014`. The input-minute equivalent is rounded, so these figures are approximate. If output audio also lasts the full session duration, the corresponding subtotals are $0.023, $0.069, and $0.115.

**These Gemini subtotals are not total conversation prices or spending caps.** Proactive audio is permanently enabled for Gemini 3.8 Live, and listening incurs input charges. Google also bills retained conversation context again on each turn, including previous audio at the audio input rate. Text/thinking, enabled transcriptions, and tools can add costs. Therefore duration alone cannot determine the final Gemini bill; measure actual token usage and control retained context. [Google Live API billing guidance](https://ai.google.dev/gemini-api/docs/live-api/best-practices#pricing-and-billing).

## Twilio telephone number and verification

- **Twilio number:** [+43 670 301 59 93](tel:+436703015993).
- **Region:** Ireland (`IE1`) for SMS and voice.
- **SMS:** one outbound test was reported as delivered by Twilio and receipt was confirmed by the recipient on 23 September 2026.
- **Voice:** one outbound test call with spoken consent, a live conversation, clean closure, and an automatic report was verified on 24 September 2026. Calls through the Docker deployment have been verified since 29 September 2026.

The successful SMS test used an IE1-specific API key and `api.dublin.ie1.twilio.com`. SDK clients should specify `region: 'ie1'` and `edge: 'dublin'`. This verifies outbound SMS through the API; the Console tryout has not been verified as fixed. See [Twilio's regional messaging documentation](https://www.twilio.com/docs/global-infrastructure/messaging-api-with-twilio-regions) and [error 21663](https://www.twilio.com/docs/api/errors/21663), reviewed on 23 September 2026.

Only the project Twilio number above is approved for publication. Keep recipient numbers, API credentials, message records, and operational configuration private.
