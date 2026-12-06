/**
 * Local persistence for a journey in progress: frame metadata + JPEG blobs, GPS points, and the recording state.
 * Two implementations with the same API: IndexedDB (real) and memory (tests, and browsers that block IndexedDB).
 */

export function createMemoryStore() {
  const metas = new Map();
  const blobs = new Map();
  const points = new Map(); // journeyId -> Map(seq -> point)
  const state = new Map();
  return {
    kind: 'memory',
    async putFrame(meta, blob) {
      metas.set(meta.id, meta);
      blobs.set(meta.id, blob);
    },
    async getFrame(id) {
      return blobs.get(id) ?? null;
    },
    async deleteFrame(id) {
      metas.delete(id);
      blobs.delete(id);
    },
    async frameMetas(journeyId) {
      return [...metas.values()].filter((m) => m.journeyId === journeyId).sort((a, b) => a.capturedAt - b.capturedAt);
    },
    async putPoints(journeyId, list) {
      if (!points.has(journeyId)) points.set(journeyId, new Map());
      list.forEach((p) => points.get(journeyId).set(p.seq, p));
    },
    async pointsAfter(journeyId, seq) {
      return [...(points.get(journeyId)?.values() ?? [])].filter((p) => p.seq > seq).sort((a, b) => a.seq - b.seq);
    },
    async saveState(value) {
      state.set('active', structuredClone(value));
    },
    async loadState() {
      return state.has('active') ? structuredClone(state.get('active')) : null;
    },
    async clearJourney(journeyId) {
      for (const [id, meta] of metas) if (meta.journeyId === journeyId) (metas.delete(id), blobs.delete(id));
      points.delete(journeyId);
      state.delete('active');
    },
  };
}

const DB = 'roadvision-journey';

function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function openJourneyStore() {
  if (typeof indexedDB === 'undefined') return createMemoryStore();
  let db;
  try {
    db = await new Promise((resolve, reject) => {
      const open = indexedDB.open(DB, 1);
      open.onupgradeneeded = () => {
        const d = open.result;
        d.createObjectStore('frames', { keyPath: 'id' }).createIndex('journeyId', 'journeyId');
        d.createObjectStore('blobs');
        d.createObjectStore('points', { keyPath: ['journeyId', 'seq'] });
        d.createObjectStore('state', { keyPath: 'key' });
      };
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
      open.onblocked = () => reject(new Error('blocked'));
    });
  } catch {
    return createMemoryStore(); // private browsing modes that refuse IndexedDB
  }

  const tx = (names, mode, work) =>
    new Promise((resolve, reject) => {
      const t = db.transaction(names, mode);
      let value;
      Promise.resolve(work(t)).then((v) => (value = v), reject);
      t.oncomplete = () => resolve(value);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error('aborted'));
    });

  return {
    kind: 'indexeddb',
    putFrame: (meta, blob) =>
      tx(['frames', 'blobs'], 'readwrite', (t) => {
        t.objectStore('frames').put(meta);
        t.objectStore('blobs').put(blob, meta.id);
      }),
    getFrame: (id) => tx(['blobs'], 'readonly', (t) => request(t.objectStore('blobs').get(id))).then((v) => v ?? null),
    deleteFrame: (id) =>
      tx(['frames', 'blobs'], 'readwrite', (t) => {
        t.objectStore('frames').delete(id);
        t.objectStore('blobs').delete(id);
      }),
    frameMetas: (journeyId) =>
      tx(['frames'], 'readonly', (t) => request(t.objectStore('frames').index('journeyId').getAll(journeyId))).then((rows) => rows.sort((a, b) => a.capturedAt - b.capturedAt)),
    putPoints: (journeyId, list) =>
      tx(['points'], 'readwrite', (t) => {
        list.forEach((p) => t.objectStore('points').put({ ...p, journeyId }));
      }),
    pointsAfter: (journeyId, seq) =>
      tx(['points'], 'readonly', (t) => request(t.objectStore('points').getAll(IDBKeyRange.bound([journeyId, seq + 1], [journeyId, Number.MAX_SAFE_INTEGER])))),
    saveState: (value) => tx(['state'], 'readwrite', (t) => t.objectStore('state').put({ key: 'active', value })),
    loadState: () => tx(['state'], 'readonly', (t) => request(t.objectStore('state').get('active'))).then((row) => row?.value ?? null),
    clearJourney: (journeyId) =>
      tx(['frames', 'blobs', 'points', 'state'], 'readwrite', async (t) => {
        const frames = await request(t.objectStore('frames').index('journeyId').getAllKeys(journeyId));
        frames.forEach((id) => {
          t.objectStore('frames').delete(id);
          t.objectStore('blobs').delete(id);
        });
        t.objectStore('points').delete(IDBKeyRange.bound([journeyId, 0], [journeyId, Number.MAX_SAFE_INTEGER]));
        t.objectStore('state').delete('active');
      }),
  };
}
