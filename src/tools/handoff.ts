/**
 * Files handed from one tools page to the next in this browser (a model with no skeleton to the rigger, a rigged
 * model back to Animate your character), so the visitor doesn't choose them again. One handoff is kept at a time and
 * is gone once taken.
 */
const DB = 'ara-tools', STORE = 'handoff', KEY = 'files';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then((db) => new Promise<T>((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => { resolve(req.result);db.close(); };
    req.onerror = () => { reject(req.error);db.close(); };
  }));
}

/** Keeps `files` for the next page, then opens it. */
export async function handOff(files: File[], to: string) {
  try { await run('readwrite', (s) => s.put(files, KEY)); }
  catch { /* Not kept (private browsing): the next page asks for the file. */ }
  location.href = to;
}

/** The files handed to this page, if any (once). */
export async function takeHandoff(): Promise<File[] | undefined> {
  try {
    const files = await run<File[] | undefined>('readonly', (s) => s.get(KEY));
    await run('readwrite', (s) => s.delete(KEY));
    return files?.length ? files : undefined;
  } catch { return undefined; }
}
