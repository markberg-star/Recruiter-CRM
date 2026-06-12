// db.js — small promise-based IndexedDB wrapper for the recruitingCRM database.
// Six object stores, all auto-increment integer IDs except resumeProfile (fixed key 1).
// All dates are ISO strings ("2026-06-11") so plain string sorting works.

const DB_NAME = 'recruitingCRM';
const DB_VERSION = 1;

// store name -> array of index names (index keyPath === index name)
const STORE_DEFS = {
  companies:     { indexes: ['name'] },
  people:        { indexes: ['companyId', 'nextFollowUpDate'] },
  applications:  { indexes: ['companyId', 'stage', 'deadline'] },
  interactions:  { indexes: ['personId', 'date', 'followUpBy'] },
  questions:     { indexes: ['companyId', 'type'] },
  resumeProfile: { indexes: [], noAutoIncrement: true },
};

export const STORE_NAMES = Object.keys(STORE_DEFS);

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const [name, def] of Object.entries(STORE_DEFS)) {
        if (db.objectStoreNames.contains(name)) continue;
        const store = db.createObjectStore(name, {
          keyPath: 'id',
          autoIncrement: !def.noAutoIncrement,
        });
        for (const idx of def.indexes) store.createIndex(idx, idx);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('IndexedDB open blocked'));
  });
  return dbPromise;
}

// Wrap a request in a promise.
function promisify(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore(storeName, mode, fn) {
  const db = await openDB();
  const tx = db.transaction(storeName, mode);
  const result = await fn(tx.objectStore(storeName));
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('transaction aborted'));
  });
}

export function getAll(storeName) {
  return withStore(storeName, 'readonly', (s) => promisify(s.getAll()));
}

export function get(storeName, id) {
  return withStore(storeName, 'readonly', (s) => promisify(s.get(id)));
}

// add() returns the new auto-generated id
export function add(storeName, obj) {
  return withStore(storeName, 'readwrite', (s) => promisify(s.add(obj)));
}

export function put(storeName, obj) {
  return withStore(storeName, 'readwrite', (s) => promisify(s.put(obj)));
}

export function del(storeName, id) {
  return withStore(storeName, 'readwrite', (s) => promisify(s.delete(id)));
}

export function clear(storeName) {
  return withStore(storeName, 'readwrite', (s) => promisify(s.clear()));
}

export function bulkAdd(storeName, objs) {
  return withStore(storeName, 'readwrite', async (s) => {
    const ids = [];
    for (const o of objs) ids.push(await promisify(s.add(o)));
    return ids;
  });
}

// Full snapshot of every store. With hundreds of records (not millions),
// full-store scans on every load are instant — per the spec, don't optimize this.
export async function loadAll() {
  const [companies, people, applications, interactions, questions, resumeProfile] =
    await Promise.all([
      getAll('companies'),
      getAll('people'),
      getAll('applications'),
      getAll('interactions'),
      getAll('questions'),
      get('resumeProfile', 1),
    ]);
  return { companies, people, applications, interactions, questions, resumeProfile };
}
