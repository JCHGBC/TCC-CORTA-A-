/** Banco de dados simulado (em memória) no lugar do Cloud Firestore, somente nos testes. */
const store = new Map(); // caminho do documento -> dados
let nextId = 0;

export function resetDatabase() {
  store.clear();
  nextId = 0;
}

/** Cópia dos documentos de uma coleção, para conferir o que foi gravado. */
export function readCollection(path) {
  const prefix = `${path}/`;
  return [...store.entries()]
    .filter(([key]) => key.startsWith(prefix) && !key.slice(prefix.length).includes("/"))
    .map(([key, data]) => ({ id: key.slice(prefix.length), ...data }));
}

export const readDocument = (path) => (store.has(path) ? { ...store.get(path) } : undefined);

export class Timestamp {
  constructor(date) {
    this.date = date;
  }
  static now() {
    return new Timestamp(new Date());
  }
  toDate() {
    return this.date;
  }
}

export const getFirestore = () => ({});
export const connectFirestoreEmulator = () => {};

export const collection = (_db, ...segments) => ({ path: segments.join("/") });

export function doc(parent, ...segments) {
  // doc(colecao) sem identificador: gera um novo, como no Firestore real
  if (segments.length === 0) segments = [`doc-${++nextId}`];
  const path = [parent.path, ...segments].filter(Boolean).join("/");
  return { path, id: path.split("/").at(-1) };
}

function snapshot(ref) {
  const data = store.get(ref.path);
  return { id: ref.id, ref, exists: () => data !== undefined, data: () => data && { ...data } };
}

export const getDoc = async (ref) => snapshot(ref);

export async function getDocs(col) {
  return { docs: readCollection(col.path).map(({ id }) => snapshot(doc(col, id))) };
}

export async function setDoc(ref, data) {
  store.set(ref.path, { ...data });
}

export async function updateDoc(ref, data) {
  if (!store.has(ref.path)) throw new Error(`Documento inexistente: ${ref.path}`);
  store.set(ref.path, { ...store.get(ref.path), ...data });
}

export async function deleteDoc(ref) {
  store.delete(ref.path);
}

export async function addDoc(col, data) {
  const ref = doc(col);
  await setDoc(ref, data);
  return ref;
}

export function writeBatch() {
  const operations = [];
  return {
    set: (ref, data) => operations.push(() => store.set(ref.path, { ...data })),
    delete: (ref) => operations.push(() => store.delete(ref.path)),
    commit: async () => operations.forEach((operation) => operation()),
  };
}

/** Transação: as gravações só são aplicadas se a função terminar sem erro. */
export async function runTransaction(_db, callback) {
  const writes = [];
  const result = await callback({
    get: async (ref) => snapshot(ref),
    update: (ref, data) => writes.push(() => updateDoc(ref, data)),
  });
  for (const write of writes) await write();
  return result;
}
