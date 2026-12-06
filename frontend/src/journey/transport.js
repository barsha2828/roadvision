import { ownerHeaders } from '../services/owner.js';

const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL || '';
const RETRYABLE = new Set([408, 425, 429, 500, 502, 503, 504]);

export class JourneyHttpError extends Error {
  constructor(message, { status = null, retryable = false, retryAfterMs = 0 } = {}) {
    super(message);
    this.name = 'JourneyHttpError';
    this.status = status;
    this.retryable = retryable;
    this.retryAfterMs = retryAfterMs;
  }
}

async function call(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers: ownerHeaders(options.headers) });
  } catch {
    throw new JourneyHttpError('Could not reach the server', { retryable: true }); // offline, DNS, dropped connection
  }
  if (!response.ok) {
    let detail = '';
    try {
      const body = await response.json();
      detail = typeof body.detail === 'string' ? body.detail : '';
    } catch {
      /* not JSON */
    }
    const retryAfter = Number(response.headers.get('Retry-After'));
    throw new JourneyHttpError(detail || `Request failed (${response.status})`, {
      status: response.status,
      retryable: RETRYABLE.has(response.status),
      retryAfterMs: Number.isFinite(retryAfter) ? retryAfter * 1000 : 0,
    });
  }
  return response.status === 204 ? null : response.json();
}

const json = (body) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export const journeyApi = {
  start: (id, startedAt) => call('/api/journeys', json({ id, started_at: new Date(startedAt).toISOString() })),
  points: (id, points) =>
    call(
      `/api/journeys/${id}/points`,
      json({
        points: points.map((p) => ({ seq: p.seq, t: new Date(p.t).toISOString(), lat: p.lat, lng: p.lng, accuracy: p.accuracy ?? null, speed: p.speed ?? null, heading: p.heading ?? null })),
      })
    ),
  end: (id, { endedAt, pausedMs, discarded }) =>
    call(`/api/journeys/${id}/end`, json({ ended_at: new Date(endedAt).toISOString(), paused_s: Math.round(pausedMs / 1000), frames_discarded_client: discarded })),
  list: (query = {}) => {
    const params = new URLSearchParams();
    if (query.since) params.set('since', query.since);
    if (query.until) params.set('until', query.until);
    return call(`/api/journeys${params.size ? `?${params}` : ''}`);
  },
  get: (id) => call(`/api/journeys/${id}`),
  remove: (id, deleteReports = false) => call(`/api/journeys/${id}?delete_reports=${deleteReports}`, { method: 'DELETE' }),
};

/** The frame upload transport the queue uses. */
export const frameTransport = {
  async send(journeyId, frames) {
    const form = new FormData();
    const meta = frames.map(({ meta: m }) => ({
      frame_id: m.id,
      captured_at: new Date(m.capturedAt).toISOString(),
      ...(m.tag ? { lat: m.tag.lat, lng: m.tag.lng, accuracy: m.tag.accuracy, speed: m.tag.speed, heading: m.tag.heading } : {}),
    }));
    form.append('meta', JSON.stringify(meta));
    frames.forEach(({ meta: m, blob }) => form.append('frames', blob, `${m.id}.jpg`));
    return call(`/api/journeys/${journeyId}/frames`, { method: 'POST', body: form });
  },
};
