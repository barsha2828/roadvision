import { grabFrame } from './capture.js';
import { createWakeLock, stopStream, watchGps } from './device.js';
import { createRecorder } from './recorder.js';
import { openJourneyStore } from './store.js';
import { frameTransport, journeyApi } from './transport.js';

/**
 * The one journey in progress in this browser tab. It lives outside React so a route change can't silently stop it.
 * The page attaches a preview with `attachPreview(videoEl)`; capture reads from the session's own hidden video.
 */
let session = null;

export const hasSession = () => session != null;
export const getSession = () => session;

export async function loadSavedJourney() {
  const store = await openJourneyStore();
  const state = await store.loadState();
  return state && ['recording', 'queued', 'finishing'].includes(state.status) ? state : null;
}

async function build(stream, store) {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('aria-hidden', 'true');
  Object.assign(video.style, { position: 'fixed', width: '2px', height: '2px', opacity: '0.01', pointerEvents: 'none', left: '0', top: '0' });
  video.srcObject = stream;
  document.body.appendChild(video);
  await video.play().catch(() => {});

  const recorder = createRecorder({
    now: () => Date.now(),
    store,
    api: journeyApi,
    frameTransport,
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    newId: () => crypto.randomUUID(),
    grab: () => grabFrame(video),
    reacquire: () => video.play().catch(() => {}),
  });

  const wake = createWakeLock();
  const handlers = {
    visibility: () => recorder.onVisibility(document.visibilityState === 'hidden'),
    online: () => recorder.setOnline(true),
    offline: () => recorder.setOnline(false),
  };
  document.addEventListener('visibilitychange', handlers.visibility);
  window.addEventListener('online', handlers.online);
  window.addEventListener('offline', handlers.offline);
  recorder.setOnline(navigator.onLine !== false);

  let gpsProblem = null;
  const stopGps = watchGps(recorder.onFix, (kind) => {
    gpsProblem = kind;
    session?.listeners.forEach((fn) => fn(kind));
  });
  await wake.on();
  recorder.begin();

  const teardown = () => {
    stopGps();
    wake.off();
    document.removeEventListener('visibilitychange', handlers.visibility);
    window.removeEventListener('online', handlers.online);
    window.removeEventListener('offline', handlers.offline);
    stopStream(stream);
    video.srcObject = null;
    video.remove();
    recorder.dispose();
  };

  session = {
    recorder,
    stream,
    store,
    wake,
    listeners: new Set(),
    get gpsProblem() {
      return gpsProblem;
    },
    attachPreview(el) {
      if (el) {
        el.srcObject = stream;
        el.play().catch(() => {});
      }
    },
    teardown,
  };
  return session;
}

/** `stream` comes from the setup screen (openCamera), so the person has already seen the preview and the permission prompt. */
export async function startJourney(stream) {
  if (session) return session;
  const store = await openJourneyStore();
  const s = await build(stream, store);
  await s.recorder.start();
  return s;
}

export async function resumeJourney(saved, stream) {
  if (session) return session;
  const store = await openJourneyStore();
  const s = await build(stream, store);
  await s.recorder.resume(saved);
  return s;
}

/** End the journey; returns the server summary, or null when it is still queued (offline). Devices are released either way. */
export async function endJourney() {
  if (!session) return null;
  const s = session;
  const result = await s.recorder.end();
  stopStream(s.stream);
  s.wake.off();
  if (result) {
    s.teardown();
    session = null;
  }
  return result;
}

export function discardSession() {
  session?.teardown();
  session = null;
}

/** For journeys left queued: finish uploading without opening the camera. */
let finishing = false;
export async function finishQueuedJourney(saved, onDone) {
  if (finishing || session) return;
  finishing = true;
  try {
    const store = await openJourneyStore();
    const recorder = createRecorder({ now: () => Date.now(), store, api: journeyApi, frameTransport, sleep: (ms) => new Promise((r) => setTimeout(r, ms)), newId: () => crypto.randomUUID(), grab: async () => ({ ok: false, reason: 'none' }) });
    const result = await recorder.continueQueued(saved);
    if (result) onDone?.(result);
    recorder.dispose();
    return result;
  } finally {
    finishing = false;
  }
}
