const ui = Object.fromEntries([
  'customer-form', 'customer-name', 'customer-mobile', 'customer-product', 'contact-allowed', 'permission-note',
  'save-customer', 'customer-status', 'customer-select', 'customer-details', 'selected-mobile', 'selected-product',
  'selected-permission', 'selected-note', 'selected-recorded', 'activate-agent', 'delete-customer', 'calling-status', 'stop-call', 'topic-select',
  'form-status', 'opening-preview',
].map(id => [id, document.getElementById(id)]));
let customers = [];
let busy = false;
let providerConfigured = false;
let providerReason = 'Telefonanbieter ist nicht eingerichtet.';
let call = null;
let callStatusKnown = false;
let callStatusChecked = false; // False until the first answer or failure, so loading is not reported as an unknown status.
let pollingCall = false;
let pendingRequest = null;
let listVersion = 0; // Bumped by local saves/deletes so an older list response cannot overwrite them.
let refreshingCustomers = false;
let refreshAfterSelect = false;
const finishedCalls = new Set(['completed', 'failed', 'busy', 'no-answer', 'canceled']);
function callBlocked() { return !callStatusKnown || Boolean(call && (!finishedCalls.has(call.state) || !call.finalized)); }
// German wording for the states the server reports; an unknown state is shown as it arrives.
const callStates = { dialing: 'wird gewählt', queued: 'in Warteschlange', initiated: 'wird aufgebaut', ringing: 'läutet', 'in-progress': 'läuft', closing: 'wird beendet', unconfirmed: 'unbestätigt', completed: 'beendet', failed: 'fehlgeschlagen', busy: 'besetzt', 'no-answer': 'nicht angenommen', canceled: 'abgebrochen' };
const liveStates = { 'not-started': 'nicht gestartet', connecting: 'verbindet', starting: 'startet', active: 'aktiv', closed: 'beendet', unconfirmed: 'unbestätigt' };


function selected() { return customers.find(customer => customer.id === ui['customer-select'].value); }
// `error` gives the line the error tone; the wording itself always names the problem.
// Written only on a change: the lines are live regions, and the call line is rendered again with every poll.
function say(line, message, error = false) {
  const tone = error ? 'error' : '';
  if (line.textContent !== message) line.textContent = message;
  if (line.dataset.tone !== tone) line.dataset.tone = tone;
}
function status(message, error) { say(ui['customer-status'], message, error); }
function formStatus(message, error) { say(ui['form-status'], message, error); }
// The line under the call buttons starts with the size of the list. Once the list changes, that text is renewed,
// but only while it is still showing: a message about a call or a deletion stays.
let listMessage = null;
function showListSize() {
  if (listMessage !== null && ui['customer-status'].textContent !== listMessage) return;
  listMessage = customers.length === 1 ? '1 Kontakt geladen.' : customers.length ? `${customers.length} Kontakte geladen.` : 'Noch keine Kontakte. Unten den ersten Kontakt speichern.';
  status(listMessage);
}
async function api(path, payload) {
  let response;
  let body;
  try {
    response = await fetch(path, {
      method: payload === undefined ? 'GET' : 'POST',
      headers: payload === undefined ? {} : { 'Content-Type': 'application/json' },
      body: payload === undefined ? undefined : JSON.stringify(payload),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    body = await response.json();
  } catch {
    // A network failure, a timeout or a non-JSON answer; the browser's own error text is English.
    // After a call start the outcome is unknown, so that text must not suggest another attempt.
    throw new Error(path === '/api/calls' ? 'Keine Antwort vom Server. Ob der Anruf gestartet wurde, ist ungeklärt. Den Anrufstatus abwarten.'
      : 'Keine gültige Antwort vom Server. Verbindung prüfen und erneut versuchen.');
  }
  if (!response.ok) {
    const messages = {
      400: 'Eingaben prüfen: Name, Mobilnummer mit Ländervorwahl, Produkt und Nachweis.',
      403: 'Nicht erlaubt. Für einen Anruf muss die Kontaktfreigabe dokumentiert sein.',
      404: 'Diesen Kontakt gibt es nicht mehr. Die Liste wurde neu geladen.',
      409: path.startsWith('/api/calls') ? 'Anrufstart gesperrt. Es läuft noch ein Anruf oder Mikrofontest, oder ein Abschluss ist ungeklärt.'
        : path === '/api/customers/delete' ? 'Löschen gesperrt, solange ein Anruf läuft oder ungeklärt ist.'
        : 'Ein Kontakt mit dieser Mobilnummer ist bereits gespeichert.',
      502: 'Der Telefonanbieter hat den Anruf nicht bestätigt. Anrufstatus prüfen, bevor Sie es erneut versuchen.',
      503: 'Dienst nicht verfügbar. Den Anrufstatus vor einem erneuten Versuch prüfen.',
    };
    throw Object.assign(new Error(messages[response.status] || 'Der Server konnte die Aktion nicht ausführen. Bitte erneut versuchen.'), { status: response.status });
  }
  return body;
}
function renderSelection() {
  const customer = selected();
  ui['customer-select'].disabled = busy || Boolean(pendingRequest) || callBlocked() || customers.length === 0;
  ui['save-customer'].disabled = busy;
  ui['delete-customer'].disabled = busy || callBlocked() || Boolean(pendingRequest) || !customer;
  ui['activate-agent'].disabled = busy || callBlocked() || !providerConfigured || !ui['topic-select'].value || !customer?.contactAllowed;
  ui['stop-call'].disabled = busy || !providerConfigured || !call || Boolean(call.finalized);
  ui['topic-select'].disabled = busy || Boolean(pendingRequest) || callBlocked();
  ui['customer-details'].hidden = !customer;
  if (customer) {
    ui['selected-mobile'].textContent = customer.mobile;
    ui['selected-product'].textContent = customer.product || 'Nicht erfasst';
    ui['selected-permission'].textContent = customer.contactAllowed ? 'Vom Betreiber dokumentiert' : 'Nicht dokumentiert – Anruf gesperrt';
    ui['selected-note'].textContent = customer.permissionNote || 'Kein Nachweis erfasst';
    const date = new Date(customer.recordedAt);
    ui['selected-recorded'].textContent = Number.isNaN(date.getTime()) ? 'Nicht verfügbar' : date.toLocaleString('de-AT');
  }
  // Each state with its tone: the error tone marks the states in which the page cannot say or do what it should.
  const [message, error] = !callStatusChecked ? ['Telefonanbieter wird geprüft …', false]
    : !callStatusKnown ? ['Anrufstatus unbekannt. Neue Anrufe bleiben gesperrt.', true]
    : callBlocked() ? [`Anruf: ${callStates[call.state] ?? call.state}. Sprachdienst: ${liveStates[call.liveState] ?? call.liveState}. Neue Anrufe bleiben gesperrt, bis der Abschluss bestätigt ist.`, false]
    : pendingRequest ? ['Ausgang der Anfrage ungeklärt. Ein erneuter Versuch löst keinen zweiten Anruf aus.', true]
    : !providerConfigured ? [`${providerReason} Es kann kein Anruf gestartet werden.`, true]
    : !ui['topic-select'].value || !customer ? ['Thema und Kontakt wählen, dann „Anruf starten“ drücken.', false]
    : !customer.contactAllowed ? ['Für einen Anruf muss die Kontaktfreigabe dokumentiert sein.', false]
    : ['Bereit. „Anruf starten“ ruft den ausgewählten Kontakt an.', false];
  say(ui['calling-status'], message, error);
}
function renderList(preferredId = ui['customer-select'].value) {
  ui['customer-select'].replaceChildren();
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = customers.length ? 'Kontakt wählen …' : 'Keine gespeicherten Kontakte';
  ui['customer-select'].append(placeholder);
  for (const customer of customers) {
    const option = document.createElement('option');
    option.value = customer.id;
    option.textContent = `${customer.name} · ${customer.mobile}`;
    ui['customer-select'].append(option);
  }
  if (customers.some(customer => customer.id === preferredId)) ui['customer-select'].value = preferredId;
  renderSelection();
}
ui['customer-select'].addEventListener('change', () => { renderSelection(); if (refreshAfterSelect) void refreshCustomers({ evenIfFocused: true }); });
ui['customer-select'].addEventListener('blur', () => { if (refreshAfterSelect) void refreshCustomers({ evenIfFocused: true }); });
let topics = null; // null until /api/topics has answered; empty if it failed.
const previewHint = ui['opening-preview'].textContent;
// Also called when the topics arrive: a topic can be chosen, or restored by the browser, before that.
function renderPreview() {
  const chosen = ui['topic-select'].value;
  const topic = topics?.find(item => item.id === chosen);
  ui['opening-preview'].textContent = topic ? topic.opening : !chosen ? previewHint
    : topics ? 'Die Vorstellung zu diesem Thema konnte nicht geladen werden.' : 'Die Vorstellung wird geladen …';
}
ui['topic-select'].addEventListener('change', () => { renderPreview(); renderSelection(); });
for (const field of [ui['customer-name'], ui['customer-mobile']]) field.addEventListener('input', () => field.removeAttribute('aria-invalid'));
ui['customer-form'].addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  const name = ui['customer-name'].value.trim();
  const mobile = ui['customer-mobile'].value.replace(/[\s()-]/g, '');
  const invalid = [!name && ui['customer-name'], !/^\+[1-9][0-9]{7,14}$/.test(mobile) && ui['customer-mobile']].filter(Boolean);
  for (const field of [ui['customer-name'], ui['customer-mobile']]) field.removeAttribute('aria-invalid');
  if (invalid.length) {
    for (const field of invalid) field.setAttribute('aria-invalid', 'true');
    formStatus(invalid.length === 2 ? 'Bitte einen Namen und eine Mobilnummer mit Ländervorwahl eingeben: ein + und danach 8 bis 15 Ziffern.'
      : !name ? 'Bitte einen Namen eingeben.' : 'Bitte die Mobilnummer mit Ländervorwahl eingeben: ein + und danach 8 bis 15 Ziffern.', true);
    invalid[0].focus();
    return;
  }
  busy = true;
  renderSelection();
  formStatus('Kontakt wird gespeichert …');
  try {
    const result = await api('/api/customers', {
      name, mobile, product: ui['customer-product'].value, contactAllowed: ui['contact-allowed'].checked,
      permissionNote: ui['permission-note'].value.trim(),
    });
    listVersion++;
    customers.unshift(result.customer); // Server order: newest first.
    ui['customer-form'].reset();
    renderList(result.customer.id);
    showListSize();
    formStatus('Kontakt gespeichert. Es wurde kein Anruf gestartet.');
  } catch (error) {
    formStatus(error.message || 'Der Kontakt konnte nicht gespeichert werden.', true);
    if (error.status === 409) ui['customer-mobile'].setAttribute('aria-invalid', 'true'); // The number is already saved.
  }
  finally { busy = false; renderSelection(); }
});
ui['delete-customer'].addEventListener('click', async () => {
  const customer = selected();
  if (busy || !customer) return;
  if (!window.confirm(`Kontakt „${customer.name}“ löschen? Das lässt sich nicht rückgängig machen.`)) return;
  busy = true;
  renderSelection();
  formStatus(''); // An earlier form message may be about the contact that is now deleted.
  try {
    await api('/api/customers/delete', { id: customer.id });
    listVersion++;
    customers = customers.filter(item => item.id !== customer.id);
    renderList();
    status('Kontakt gelöscht.');
  } catch (error) {
    status(error.message || 'Der Kontakt konnte nicht gelöscht werden.', true);
    if (error.status === 404) { busy = false; await refreshCustomers({ evenIfFocused: true }); }
  }
  finally { busy = false; renderSelection(); }
});
ui['activate-agent'].addEventListener('click', async () => {
  const customer = selected();
  if (busy || callBlocked() || !providerConfigured || !ui['topic-select'].value || !customer?.contactAllowed) return;
  busy = true;
  renderSelection();
  formStatus(''); // "Es wurde kein Anruf gestartet." is no longer true from here on.
  try {
    pendingRequest ??= { customerId: customer.id, topicId: ui['topic-select'].value, requestId: crypto.randomUUID() };
    const result = await api('/api/calls', pendingRequest);
    call = result.call;
    pendingRequest = null;
    // The server answers a repeated request with the earlier result and does not dial again.
    status(call?.finalized ? `Kein neuer Anruf. Diese Anfrage ist bereits abgeschlossen: ${callStates[call.state] ?? call.state}.`
      : 'Anruf gestartet. Verbindungsaufbau und Ende des Anrufs werden überwacht.');
  } catch (error) {
    status(error.message || 'Der Anruf konnte nicht gestartet werden.', true);
    // 404: the contact was deleted elsewhere; no call was placed, so the request can be dropped.
    if (error.status === 404) { pendingRequest = null; busy = false; await refreshCustomers({ evenIfFocused: true }); }
  }
  finally { busy = false; await pollCalling(); renderSelection(); }
});

ui['stop-call'].addEventListener('click', async () => {
  if (busy || !call || call.finalized) return;
  busy = true;
  renderSelection();
  try {
    const result = await api('/api/calls/stop', {});
    call = result.call;
    status(call?.finalized ? 'Ende des Anrufs bestätigt.' : 'Beenden angefordert; der Abschluss wird geprüft.');
  } catch { status('Ende des Anrufs nicht bestätigt. Status prüfen; keinen weiteren Anruf starten.', true); }
  finally { busy = false; await pollCalling(); renderSelection(); }
});

async function pollCalling() {
  if (pollingCall) return;
  pollingCall = true;
  try {
    const result = await api('/api/calling-status');
    providerConfigured = result.configured === true;
    providerReason = result.reason || providerReason;
    call = result.call ?? null;
    callStatusKnown = true;
  } catch { callStatusKnown = false; }
  finally { callStatusChecked = true; pollingCall = false; renderSelection(); }
}

async function initialize() {
  busy = true;
  renderSelection();
  api('/api/topics').then(result => { topics = result.topics; }).catch(() => { topics = []; }).finally(renderPreview);
  const results = await Promise.allSettled([api('/api/customers'), api('/api/calling-status')]);
  if (results[0].status === 'fulfilled') {
    customers = results[0].value.customers;
    renderList();
    showListSize();
  } else status('Kontakte konnten nicht geladen werden. Seite neu laden; bleibt der Fehler, den Server prüfen.', true);
  if (results[1].status === 'fulfilled') {
    callStatusKnown = true;
    call = results[1].value.call ?? null;
    providerConfigured = results[1].value.configured === true;
    providerReason = results[1].value.reason || providerReason;
  } else providerReason = 'Status des Telefonanbieters nicht verfügbar.';
  callStatusChecked = true;
  busy = false;
  renderSelection();
}
// Records live in the server database; re-read them so a tab opened earlier (or on another device) shows contacts added elsewhere.
// evenIfFocused: the trigger (tab shown, window focus, page restore, selection done) means the dropdown cannot be open.
async function refreshCustomers({ evenIfFocused = false } = {}) {
  if (refreshingCustomers || busy || pendingRequest || document.hidden) return;
  refreshingCustomers = true;
  const version = listVersion;
  try {
    const latest = (await api('/api/customers')).customers;
    if (busy || pendingRequest || version !== listVersion) return;
    // A periodic refresh must not rebuild an open dropdown; apply it once the selection is done.
    if (!evenIfFocused && document.activeElement === ui['customer-select']) { refreshAfterSelect = true; return; }
    refreshAfterSelect = false;
    if (JSON.stringify(latest) === JSON.stringify(customers)) return;
    customers = latest;
    renderList();
    showListSize();
  } catch { /* The next refresh retries; existing records stay visible. */ }
  finally { refreshingCustomers = false; }
}
void initialize();
setInterval(() => void pollCalling(), 2500);
setInterval(() => void refreshCustomers(), 30000);
document.addEventListener('visibilitychange', () => void refreshCustomers({ evenIfFocused: true }));
window.addEventListener('focus', () => void refreshCustomers({ evenIfFocused: true }));
// A page restored from the back/forward cache shows its old state until refreshed (https://web.dev/articles/bfcache).
window.addEventListener('pageshow', event => { if (event.persisted) void refreshCustomers({ evenIfFocused: true }); });
