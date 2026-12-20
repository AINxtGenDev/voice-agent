const elements = Object.fromEntries(['start', 'stop', 'status', 'phase', 'elapsed', 'usage', 'audio', 'limit', 'test-permission', 'topic-select'].map(id => [id, document.getElementById(id)]));
let current = null;
let serverState = 'unknown';
let maximumSeconds = 60;
let polling = false;
const terminalStates = new Set(['idle', 'closed']);
// Phases that give way to 'Bereit' once the server is idle. `checking` is also the initial badge text in index.html.
const waiting = { checking: 'Server wird geprüft', unavailable: 'Server nicht erreichbar', busy: 'Server beschäftigt' };

// Phases that mean something went wrong; the badge and the message take the error tone.
const failures = new Set(['Keine Verbindung', 'Abschluss unbestätigt', waiting.unavailable]);
// closedId: the closed test the server last reported. earlierClosedId: the one that was already closed when a start
// failed or was cancelled on this page. Its 'closed' and its usage must not replace the message of that attempt;
// any other closed test is a new outcome and is shown.
let closedId = null;
let earlierClosedId = null;
function display(phase, message) {
  elements.phase.textContent = phase;
  elements.status.textContent = message;
  elements.phase.dataset.tone = elements.status.dataset.tone = failures.has(phase) ? 'error' : '';
}
function buttons() {
  elements.start.disabled = Boolean(current) || !terminalStates.has(serverState) || !elements['test-permission'].checked || !elements['topic-select'].value;
  elements.stop.disabled = !current || current.stopping;
  elements['test-permission'].disabled = Boolean(current);
}
// The server's error texts are English; the page words each status itself.
const requestErrors = {
  409: 'Ein Test oder Anruf läuft noch oder ist nicht abgeschlossen. Ein neuer Test ist erst möglich, wenn das geklärt ist.',
  502: 'Der Sprachdienst konnte nicht gestartet werden. Bei wiederholtem Fehler Modellzugang und Abrechnung bei OpenAI prüfen.',
};
async function request(path, body) {
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(30000),
  });
  const result = await response.json();
  if (!response.ok) {
    // OpenAI's rejection arrives as 502 with the provider's code in brackets. The code is the only diagnostic, so it is kept.
    const code = response.status === 502 && typeof result?.error === 'string' ? /\(([a-z_]+)\)/u.exec(result.error)?.[1] : null;
    throw new Error(code ? `Der Sprachdienst hat den Start abgelehnt (${code}). Modellzugang und Abrechnung bei OpenAI prüfen.`
      : requestErrors[response.status] || 'Der Server konnte die Anfrage nicht ausführen.');
  }
  return result;
}
request('/api/version').then(({ version, releaseDate, liveModel, knowledgeVersion }) => {
  document.getElementById('app-version').textContent = `Version ${version} · ${releaseDate} · Modell ${liveModel} · Wissensstand ${knowledgeVersion}`;
}).catch(() => { document.getElementById('app-version').textContent = 'Version nicht verfügbar'; });
function showUsage(usage, confirmed = false) {
  if (typeof usage?.seconds === 'number' && Number.isFinite(usage.seconds)) {
    elements.usage.textContent = `${usage.seconds.toLocaleString('de-AT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s · ${confirmed ? 'endgültig' : 'vorläufig'}`;
  }
}
function stopMicrophone(run) {
  run.microphone?.getTracks().forEach(track => track.stop());
}
function cleanup(run) {
  run.done = true;
  stopMicrophone(run);
  clearTimeout(run.connectTimer);
  clearTimeout(run.closeTimer);
  clearInterval(run.clock);
  clearInterval(run.heartbeat);
  run.events?.close();
  run.peer?.close();
  if (current === run) {
    elements.audio.srcObject = null;
    current = null;
    buttons();
  }
}
async function backendClose(id) {
  try { await request('/api/close', { id }); } catch { /* Polling reports server availability; closure is not assumed. */ }
}
function finish(run, confirmed) {
  if (current !== run || run.done) return;
  cleanup(run);
  display(confirmed ? 'Beendet' : 'Abschluss unbestätigt', confirmed
    ? 'Der Server hat das Ende des Tests bestätigt. Die gemeldete Nutzung steht unten, sobald sie vorliegt.'
    : 'Das Mikrofon ist aus. Der Abschluss ist noch nicht bestätigt; der Server wird geprüft. Keinen weiteren Test starten, bis er bereit ist.');
  void poll();
}
function stop(run, message = 'Der Test wird beendet.') {
  if (current !== run || run.stopping || run.done) return;
  run.stopping = true;
  stopMicrophone(run);
  clearTimeout(run.connectTimer);
  display('Wird beendet', message);
  buttons();
  if (run.ready && run.events?.readyState === 'open') {
    try { run.events.send(JSON.stringify({ type: 'session.close' })); } catch { /* The server close path below is independent. */ }
  }
  if (run.id) void backendClose(run.id);
  if (!run.id && !run.creating) {
    cleanup(run);
    earlierClosedId = closedId;
    display('Abgebrochen', 'Test abgebrochen. Das Mikrofon ist aus.');
    return;
  }
  run.closeTimer = setTimeout(() => finish(run, false), 15000);
}
function waitForIce(run) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => complete(new Error('Die Verbindung konnte nicht vorbereitet werden (Zeitüberschreitung). Netzwerk prüfen und erneut versuchen.')), 10000);
    function complete(error) {
      clearTimeout(timer);
      run.peer.removeEventListener('icegatheringstatechange', onState);
      error ? reject(error) : resolve();
    }
    function onState() {
      if (run.done || run.stopping) complete(new Error('Abgebrochen.'));
      else if (run.peer.iceGatheringState === 'complete') complete();
    }
    run.peer.addEventListener('icegatheringstatechange', onState);
    onState();
  });
}
async function heartbeat(run) {
  if (run.beating || run.done || run.stopping || current !== run) return;
  run.beating = true;
  try { await request('/api/heartbeat', { id: run.id }); }
  catch { if (current === run) stop(run, 'Der Server bestätigt die Sitzung nicht mehr. Der Test wird beendet.'); }
  finally { run.beating = false; }
}
async function start() {
  if (current || !terminalStates.has(serverState) || !elements['test-permission'].checked || !elements['topic-select'].value) return;
  const run = { done: false, stopping: false, ready: false, creating: false, topicId: elements['topic-select'].value, startedAt: Date.now() };
  current = run;
  buttons();
  elements.usage.textContent = 'Nicht verfügbar';
  elements.elapsed.textContent = '00:00';
  display('Verbindet', 'Mikrofonzugriff erlauben, damit der Test beginnt.');
  run.connectTimer = setTimeout(() => stop(run, 'Zeitüberschreitung beim Verbinden. Der Test wird beendet.'), 30000);
  try {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      throw new Error('Dieser Browser unterstützt den Test nicht. Einen aktuellen Browser mit Mikrofonzugriff über HTTPS oder localhost verwenden.');
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (run.done || run.stopping || current !== run) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    run.microphone = stream;
    run.peer = new RTCPeerConnection();
    run.peer.addEventListener('track', event => {
      if (current !== run || run.done || run.stopping) return;
      elements.audio.srcObject = new MediaStream([event.track]);
      elements.audio.play().catch(() => {
        if (current === run && !run.stopping) display('Audio pausiert', 'Die Wiedergabe über die Audiosteuerung starten, um den Sprachassistenten zu hören.');
      });
    });
    run.peer.addEventListener('connectionstatechange', () => {
      if (['failed', 'disconnected'].includes(run.peer.connectionState)) stop(run, 'Die Audioverbindung wurde unterbrochen. Der Test wird beendet.');
    });
    stream.getAudioTracks().forEach(track => run.peer.addTrack(track, stream));
    run.events = run.peer.createDataChannel('oai-events');
    run.events.addEventListener('message', ({ data }) => {
      if (current !== run || run.done) return;
      let event;
      try { event = JSON.parse(data); } catch { stop(run, 'Der Sprachdienst hat eine ungültige Meldung gesendet. Der Test wird beendet.'); return; }
      if (!event || typeof event !== 'object' || typeof event.type !== 'string') {
        stop(run, 'Der Sprachdienst hat eine ungültige Meldung gesendet. Der Test wird beendet.');
        return;
      }
      if (event.type === 'session.started') {
        run.ready = true;
        clearTimeout(run.connectTimer);
        if (run.stopping) {
          run.events.send(JSON.stringify({ type: 'session.close' }));
          return;
        }
        display('Verbunden', 'Das Mikrofon ist an. Sprechen Sie Deutsch, sobald Sie bereit sind.');
      } else if (event.type === 'session.closed') {
        showUsage(event.usage);
        stop(run, 'Der Sprachdienst hat das Ende gemeldet. Warten auf die Bestätigung des Servers …');
        if (run.id) void backendClose(run.id);
      } else if (event.type === 'session.usage.updated') {
        showUsage(event.usage);
      } else if (event.type === 'error') {
        stop(run, 'Der Sprachdienst hat einen Fehler gemeldet. Der Test wird beendet.');
      }
      // Transcript and nested response payloads are deliberately not retained or logged.
    });
    run.events.addEventListener('close', () => {
      if (!run.done) stop(run, 'Die Verbindung zum Sprachdienst wurde geschlossen. Der Abschluss wird mit dem Server geprüft.');
    });
    await run.peer.setLocalDescription(await run.peer.createOffer());
    await waitForIce(run);
    if (run.done || run.stopping || current !== run) return;
    run.creating = true;
    serverState = 'creating';
    const result = await request('/api/session', { sdp: run.peer.localDescription.sdp, topicId: run.topicId, permission: true });
    run.creating = false;
    run.id = result.session?.id;
    if (typeof run.id !== 'string') throw new Error('Der Server hat eine ungültige Sitzungskennung geliefert.');
    if (run.done || run.stopping || current !== run) {
      await backendClose(run.id);
      if (current === run) finish(run, false);
      return;
    }
    run.heartbeat = setInterval(() => void heartbeat(run), 3000);
    void heartbeat(run);
    run.startedAt = Date.now();
    run.clock = setInterval(() => {
      const seconds = Math.floor((Date.now() - run.startedAt) / 1000);
      elements.elapsed.textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
      if (seconds >= maximumSeconds) stop(run, 'Die maximale Testdauer ist erreicht. Der Test wird beendet.');
    }, 250);
    await run.peer.setRemoteDescription({ type: 'answer', sdp: result.transport.sdp });
  } catch (error) {
    run.creating = false;
    if (current !== run || run.done) return;
    if (run.id) {
      stop(run, 'Verbindung fehlgeschlagen. Der Test wird beendet und der Abschluss geprüft.');
    } else {
      cleanup(run);
      earlierClosedId = closedId;
      // Only this file's own errors (name 'Error') carry German text; browser errors are worded here.
      display('Keine Verbindung', error.name === 'NotAllowedError'
        ? 'Der Mikrofonzugriff wurde verweigert. Zugriff im Browser erlauben und erneut versuchen.'
        : error.name === 'NotFoundError' ? 'Kein Mikrofon gefunden. Mikrofon anschließen und erneut versuchen.'
        : ['NotReadableError', 'OverconstrainedError'].includes(error.name) ? 'Das Mikrofon konnte nicht gestartet werden. Prüfen, ob eine andere Anwendung es verwendet, und erneut versuchen.'
        : error.name === 'Error' && error.message ? error.message : 'Verbindung fehlgeschlagen. Server und Netzwerk prüfen.');
      void poll();
    }
  }
}
async function poll() {
  if (polling) return;
  polling = true;
  const observed = current;
  try {
    const result = await request('/api/status');
    if (current !== observed) return;
    serverState = result.state;
    if (Number.isFinite(result.maxDurationSeconds)) {
      maximumSeconds = result.maxDurationSeconds;
      elements.limit.textContent = String(maximumSeconds);
    }
    closedId = result.state === 'closed' ? result.id ?? null : null;
    const earlier = !current && earlierClosedId !== null && closedId === earlierClosedId;
    if (current ? result.id === current.id : !earlier) showUsage(result.usage, result.state === 'closed');
    if (current?.id && result.id === current.id && ['closed', 'unconfirmed'].includes(result.state)) {
      finish(current, result.state === 'closed');
    } else if (!current && result.state === 'closed' && !earlier) {
      display('Beendet', 'Der Server hat das Ende des Tests bestätigt.');
    } else if (!current && result.state === 'idle' && Object.values(waiting).includes(elements.phase.textContent)) {
      display('Bereit', 'Der Test kann starten. Das Mikrofon ist aus.');
    } else if (!current && result.state === 'unconfirmed') {
      display('Abschluss unbestätigt', 'Das Mikrofon ist aus. Der Server konnte den Abschluss nicht bestätigen. Vor einem weiteren Test das Serverprotokoll prüfen.');
    } else if (!current && !terminalStates.has(result.state)) {
      display(waiting.busy, 'Der Server bearbeitet oder beendet gerade eine Sitzung. Die Seite wartet, bis er bereit ist.');
    }
    buttons();
  } catch {
    if (current !== observed) return;
    serverState = 'unknown';
    if (current) stop(current, 'Der Server ist nicht erreichbar. Der Test wird beendet.');
    else {
      earlierClosedId = null; // This message replaces the one of the failed start, so the server's next answer is shown again.
      display(waiting.unavailable, 'Diese Seite geöffnet lassen. Sie verbindet sich neu, sobald der Server wieder antwortet.');
    }
    buttons();
  } finally { polling = false; }
}
elements['test-permission'].addEventListener('change', buttons);
elements['topic-select'].addEventListener('change', buttons);
elements.start.addEventListener('click', () => void start());
elements.stop.addEventListener('click', () => current && stop(current));
function leave() {
  if (!current) return;
  const run = current;
  stop(run, 'Die Seite ist nicht mehr im Vordergrund. Der Test wird beendet.');
  if (run.id) navigator.sendBeacon('/api/close', new Blob([JSON.stringify({ id: run.id })], { type: 'application/json' }));
}
window.addEventListener('pagehide', leave);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') leave(); });
setInterval(() => void poll(), 2500);
void poll();
