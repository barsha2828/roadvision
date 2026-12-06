// Every tunable number for journey recording lives here, with the reasoning, so it can be adjusted in one place.
// Distances are in metres, times in milliseconds, speeds in metres per second.

export const KMH = 1 / 3.6;

export const SAMPLING = {
  // A frame is taken after this much travel. 15 m is the low end of the 15-25 m brief: the server merges sightings of the
  // same damage that are up to 30 m apart, and two frames of one pothole must both fall inside that, so closer is safer.
  distanceM: 15,
  // Never two frames closer in time than this, however fast the car moves.
  minGapMs: 1000,
  // At most this many frames in any 60 s window: a hard cost cap for fast roads (about one frame per second).
  maxPerMinute: 60,
  // Below this speed the car counts as stopped: no distance-based frames, but one frame as the stop begins.
  stoppedBelow: 3 * KMH,
  // Must stay below `stoppedBelow` this long before a stop is declared (traffic crawling is not a stop).
  stopConfirmMs: 3000,
  // Must exceed this to count as moving again, so jitter around the threshold does not flip the state.
  movingAbove: 5 * KMH,
  // GPS steps shorter than this are noise while moving slowly, not travel.
  minStepM: 2,
};

export const GPS = {
  // Fixes worse than this are ignored for the track (the frame is still sent and flagged).
  maxAccuracyM: 50,
  // A frame whose position is worse than this is flagged "poor GPS". The server decides whether to save damage found in it.
  poorFrameAccuracyM: 30,
  // An implied speed above this between two fixes is a GPS glitch (252 km/h).
  maxPlausibleSpeed: 70,
  // A frame is tagged by interpolating between the fixes either side of its timestamp. Beyond this gap there is no honest tag.
  maxInterpolationGapMs: 6000,
  // How long to wait for a fix after the frame before tagging it with the best earlier one.
  tagWaitMs: 2500,
  // Draw simplification of long tracks (Douglas-Peucker tolerance). The full track stays stored.
  simplifyToleranceM: 4,
};

export const FRAME = {
  maxLongEdge: 1280, // matches the model's 640 px input after its own resize, with room for small damage
  jpegQuality: 0.8,
  // Quality gate on a 96 px-wide grey copy. A frame is dropped on the phone, never uploaded, if it fails.
  darkMean: 28, // average brightness (0-255) below this: too dark to see the road
  brightMean: 242, // above this: washed out
  blurVariance: 14, // variance of the Laplacian below this: too blurred (motion, dirty glass)
  gateWidth: 96,
};

export const QUEUE = {
  maxFrames: 300, // frames waiting on the phone; oldest are dropped first
  maxBytes: 90 * 1024 * 1024,
  batchFrames: 4, // must not exceed the server's JOURNEY_BATCH_MAX_FRAMES (6 by default)
  concurrency: 2,
  backoffStartMs: 1500,
  backoffMaxMs: 60000,
  backoffFactor: 2,
  pointBatch: 40,
  pointFlushMs: 8000,
};

export const RECORDING = {
  tickMs: 500, // how often the sampler is asked whether to capture
  video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 15, max: 24 } },
  wakeLock: true,
  endHoldMs: 1200, // press and hold to end, so a stray tap cannot
};
