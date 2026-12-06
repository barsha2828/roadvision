import { RECORDING } from './config.js';

/** Browser device access for journeys: camera, GPS, wake lock, remembered choices. Errors are mapped to plain kinds. */

const PREFS_KEY = 'roadvision_journey_prefs';

export function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY)) || {};
  } catch {
    return {};
  }
}

export function savePrefs(patch) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ ...loadPrefs(), ...patch }));
  } catch {
    /* storage unavailable: the choice is simply not remembered */
  }
}

export function cameraSupport() {
  if (typeof window !== 'undefined' && window.isSecureContext === false) return 'insecure';
  if (!navigator.mediaDevices?.getUserMedia) return 'unsupported';
  return 'ok';
}

/** Open the rear camera at a moderate size and low frame rate (or the camera the person chose last time). */
export async function openCamera(deviceId) {
  const support = cameraSupport();
  if (support !== 'ok') throw Object.assign(new Error(support), { kind: support });
  const video = deviceId ? { ...RECORDING.video, deviceId: { exact: deviceId }, facingMode: undefined } : RECORDING.video;
  try {
    return await navigator.mediaDevices.getUserMedia({ video, audio: false });
  } catch (error) {
    if (deviceId && (error.name === 'OverconstrainedError' || error.name === 'NotFoundError')) return openCamera(null);
    const kind = { NotAllowedError: 'denied', SecurityError: 'denied', NotFoundError: 'none', NotReadableError: 'busy', AbortError: 'busy' }[error.name] || 'failed';
    throw Object.assign(new Error(kind), { kind });
  }
}

export async function listCameras() {
  try {
    return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
  } catch {
    return [];
  }
}

export function stopStream(stream) {
  stream?.getTracks().forEach((track) => track.stop());
}

/** Continuous GPS. Returns a stop function. `onError` receives 'denied' | 'unavailable' | 'timeout' | 'unsupported'. */
export function watchGps(onFix, onError) {
  if (!navigator.geolocation) {
    onError('unsupported');
    return () => {};
  }
  const id = navigator.geolocation.watchPosition(
    onFix,
    (error) => onError({ 1: 'denied', 2: 'unavailable', 3: 'timeout' }[error.code] || 'unavailable'),
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 }
  );
  return () => navigator.geolocation.clearWatch(id);
}

/** Screen wake lock, re-acquired whenever the page becomes visible again (the browser releases it when hidden). */
export function createWakeLock() {
  let sentinel = null;
  let wanted = false;
  async function acquire() {
    if (!wanted || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
    try {
      sentinel = await navigator.wakeLock.request('screen');
      sentinel.addEventListener('release', () => (sentinel = null));
    } catch {
      sentinel = null; // battery saver can refuse; recording carries on, the screen may dim
    }
  }
  const onVisible = () => document.visibilityState === 'visible' && acquire();
  return {
    supported: typeof navigator !== 'undefined' && 'wakeLock' in navigator,
    async on() {
      wanted = true;
      document.addEventListener('visibilitychange', onVisible);
      await acquire();
    },
    async off() {
      wanted = false;
      document.removeEventListener('visibilitychange', onVisible);
      try {
        await sentinel?.release();
      } catch {
        /* already released */
      }
      sentinel = null;
    },
    get held() {
      return sentinel != null;
    },
  };
}
