# Product

<!-- impeccable:product-schema 1 -->

Written 2026-12-20. Each fact is marked by where it comes from: **confirmed** means the operator decided it that day; **repository** means it is recorded in the code, [README.md](README.md), [HPE_AGENT_PLAN.md](HPE_AGENT_PLAN.md) or [session.md](session.md).

## Platform

web

## Users

- **The operator (confirmed).** One person, the project owner, uses the operator page alone on their own phone and laptop. Nobody else logs in or watches the page.
- **The operator's job (repository).** Pick a saved contact and one topic, start exactly one outbound call, stop it if needed, and act on the report afterwards.
- **The person who is called (repository).** They never see a screen. They hear the agent on an ordinary telephone call, in German, and can refuse or end the conversation at any time.

## Product Purpose

- **What it does (repository).** An AI voice agent telephones a chosen contact, introduces itself as an AI assistant, asks for permission, and then holds a first conversation in German about one HPE product. After the call it writes a report.
- **Why it exists (repository).** The conversation is meant to lead to a follow-up meeting with HPE experts. The agent asks for preferred times and format; it never confirms a fixed appointment.
- **Success (confirmed).** Real contacts agree to a follow-up meeting with HPE experts after the call. The project is a working outreach tool, not a demonstration.

## Positioning

From the repository; not discussed in the interview.

- **Permission comes first.** No product talk, and no paid voice session, starts before the called person has said yes. A refusal or an unclear answer ends the call.
- **One voice for the whole call.** The sentences the carrier plays before the conversation are recordings made with the same model and voice as the conversation itself.
- **Answers come from checked documents.** Product statements come from a curated, versioned set of facts taken from HPE QuickSpecs, each tied to a quote and a page. Where the documents give no answer, the agent says so.
- **It says what it is.** The agent introduces itself as an AI assistant created by Werner. It does not claim to be an HPE employee.

## Operating Context

All from the repository.

- **Where the page runs.** A password-protected HTTPS page served from a private home server (Docker behind Caddy). It is used on a phone over mobile data and on a laptop.
- **Call workflow.**
  1. Choose one of three topics: HPE Private Cloud AI, HPE Alletra Storage MP X10000, or HPE Aruba Networking CX 6300.
  2. Choose a saved contact. Contacts hold a name, a mobile number, a product, and whether contact permission is documented.
  3. Press „Anruf starten“. The button is enabled only when a topic and a contact with documented permission are selected.
  4. The call runs for at most 15 minutes by default. „Anruf beenden“ stops it.
- **Contact management.** Contacts are saved, selected and deleted on the same page. They live in a database on the server, so phone and laptop show the same list.
- **Microphone test.** A separate section lets the operator talk to the assistant through the browser for 60 seconds. It calls nobody.
- **Version line.** One line under the header shows the release number, release date, voice model and knowledge version of the running server.
- **Reports.** After each call a Markdown report is written to a private directory on the server. The operator page does not show reports.

## Capabilities and Constraints

From the repository, except the page language and the open decisions.

- **Page language (confirmed).** The operator page uses German only, since release 0.2.1. It gives instructions in the infinitive („Kontakt wählen“) and uses „Sie“ where a sentence needs an address.
- **Technology.** The page is plain HTML, CSS and JavaScript in `public/`, served by a Node.js server. There is no framework and no build step.
- **Content security policy.** The server allows scripts, styles and media only from its own origin. Inline scripts, inline styles, and fonts or assets from other hosts are blocked, so every asset must be served by the app itself.
- **Start protection.** One deliberate press starts at most one call. While a call's end state is unclear, new calls are blocked.
- **Terms.**
  - *Kontakt* is the page's one word for a person who can be called (confirmed). The page does not say „Kunde“.
  - *Anruf* is the telephone call; the buttons are „Anruf starten“ and „Anruf beenden“ (confirmed). *Mikrofontest* is the browser test that calls nobody.
  - *Contact permission* (Kontaktfreigabe) is the documented permission to call a person. It is recorded before the call.
  - *Conversation consent* (Gesprächserlaubnis) is the spoken "Ja" at the start of the call. One does not replace the other.
  - *Topic* (Thema) is the one product a call is about.
- **Not implemented.** E-mail delivery, user accounts beyond the single password, viewing reports on the page, and changing the permission of an existing contact (delete and re-save instead).
- **Open decisions.**
  - Whether callers must be told about the written report elsewhere, now that the opening no longer mentions it (GDPR Art. 13).
  - The README states that the project is independent and does not establish HPE endorsement or authorization to represent HPE. That sentence and the brand decision below have not been reconciled.

## Brand Commitments

- **HPE-branded (confirmed).** The operator page carries the HPE logo and brand. The operator stated on 2026-12-20 that they are authorized to use them.
- **Name on the page (repository).** "HPE AUSTRIA / MARKETING AGENT". The README names the assistant HPE-Austria-Marketing-Agent.
- **Spoken identity (repository).** „Guten Tag! Ich bin der HPE KI-Sprachassistent, erstellt von Werner." The agent discloses that it is an AI and makes no claim of HPE employment.
- **Voice on calls (repository).** German with "Sie"; warm, calm and respectful, never pushy. One question at a time. A no is accepted without a second attempt.

## Evidence on Hand

- **Logo files.** `docs/assets/hpe-logo.webp` is tracked. `HPE-logo-2025-dark.webp` (the same file), `hpe-logo.avif` and `hpe-logo2.avif` are in the project root and not committed.
- **Knowledge.** 46 curated facts in `src/hpe-quickspecs-facts.mjs`, from QuickSpecs V13 for Private Cloud AI and X10000 and V46 for CX 6300.
- **Call record.** Real calls through the deployment have been verified since 2026-09-29; the longest ran 7:09. Details are in [session.md](session.md).
- **Operator acceptance.** On 2026-09-29 the operator judged the agent's topic knowledge as very good. No scored evaluation backs this.
- **Cost.** About $0.10 per call minute by list prices, before backend model usage ([session.md](session.md)). The real per-call cost has not been measured.
- **Not available, do not invent.**
  - Approved customer references or installation counts.
  - Testimonials.
  - A count of booked follow-up meetings.
  - A statement of HPE endorsement in this repository.
  - Screenshots of the operator page.

## Product Principles

1. **Permission before anything.** No call without documented contact permission, and no product talk without a spoken yes.
2. **Say only what the documents support.** A named gap is better than a plausible answer.
3. **One press, one call, always stoppable.** When the state is unclear, block instead of guessing.
4. **Honest about what it is.** An AI assistant, created by Werner, that never confirms an appointment on its own.
5. **The meeting is the goal.** The call opens a conversation with HPE experts; it does not close a sale.

## Accessibility & Inclusion

- **Repository rules ([AGENTS.md](AGENTS.md)).** Keep semantic markup, responsive layouts and visible keyboard focus.
- **Checked so far.** In release 0.2.2 the page was checked at 320, 390, 560 and 1280 px width without horizontal overflow. Text reaches 4.5:1 contrast and field borders 3:1; controls are at least 44 px high; errors are worded, not only coloured.
- **Open.** No formal standard, such as a WCAG level, has been chosen.
