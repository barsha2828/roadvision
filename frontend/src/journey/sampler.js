import { SAMPLING } from './config.js';
import { haversine } from './geo.js';

/**
 * Decides when to take a frame: by distance travelled first, time second.
 *
 *   sampler.update(fix)        feed every accepted GPS fix (t in ms, lat, lng, accuracy, speed in m/s or null)
 *   sampler.decide(nowMs)      -> { reason } when a frame should be taken now, else null
 *   sampler.captured(nowMs)    call after taking it
 *
 * Reasons: 'start' (first moment of movement), 'distance', 'stop' (one frame as a stop begins).
 * A pure state machine: no timers, no browser APIs.
 */
export function createSampler(config = SAMPLING) {
  let previous = null;
  let state = 'unknown'; // unknown | moving | stopped
  let slowSince = null;
  let distanceSince = 0;
  let lastCaptureAt = null;
  let stopFrameTaken = false;
  let speed = 0;
  const recent = []; // capture times within the last minute

  function update(fix) {
    let stepSpeed = null;
    if (previous) {
      const dt = (fix.t - previous.t) / 1000;
      const step = haversine(previous.lat, previous.lng, fix.lat, fix.lng);
      if (dt > 0) stepSpeed = step / dt;
      // Jitter while crawling is not travel: a step must beat both the minimum and the fixes' own uncertainty.
      const noise = Math.max(config.minStepM, ((fix.accuracy ?? 0) + (previous.accuracy ?? 0)) / 4);
      if (step >= noise) distanceSince += step;
    }
    speed = fix.speed != null ? fix.speed : (stepSpeed ?? 0);
    previous = fix;

    if (speed >= config.movingAbove || (state !== 'stopped' && speed >= config.stoppedBelow)) {
      slowSince = null;
      if (state !== 'moving') {
        state = 'moving';
        stopFrameTaken = false;
      }
    } else if (speed < config.stoppedBelow) {
      slowSince ??= fix.t;
      if (state !== 'stopped' && fix.t - slowSince >= config.stopConfirmMs) state = 'stopped';
    }
  }

  function underRateCap(now) {
    while (recent.length && now - recent[0] > 60000) recent.shift();
    return recent.length < config.maxPerMinute;
  }

  function decide(now) {
    if (!previous) return null;
    if (lastCaptureAt != null && now - lastCaptureAt < config.minGapMs) return null;
    if (!underRateCap(now)) return null;
    if (state === 'stopped') return stopFrameTaken ? null : { reason: 'stop' };
    if (state !== 'moving') return null;
    if (lastCaptureAt == null) return { reason: 'start' };
    if (distanceSince >= config.distanceM) return { reason: 'distance' };
    return null;
  }

  function captured(now) {
    lastCaptureAt = now;
    distanceSince = 0;
    recent.push(now);
    if (state === 'stopped') stopFrameTaken = true;
  }

  return {
    update,
    decide,
    captured,
    get state() {
      return state;
    },
    get speed() {
      return speed;
    },
    get distanceSince() {
      return distanceSince;
    },
  };
}
