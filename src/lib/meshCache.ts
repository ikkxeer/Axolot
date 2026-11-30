/**
 * Caché de la malla del ajolote en IndexedDB: la primera visita la genera en un worker
 * y las siguientes la leen directamente. Solo se guarda la versión actual.
 * Cualquier fallo (modo privado, cuota, navegador antiguo) se ignora sin más.
 */
const DB = 'axolot', STORE = 'mesh'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function getMesh<T>(key: string): Promise<T | null> {
  try {
    const db = await open()
    return await new Promise<T | null>((resolve) => {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key)
      req.onsuccess = () => resolve((req.result as T) ?? null)
      req.onerror = () => resolve(null)
    })
  } catch {
    return null
  }
}

export async function putMesh(key: string, value: unknown) {
  try {
    const db = await open()
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    store.clear()
    store.put(value, key)
  } catch {
    /* sin caché: no pasa nada */
  }
}
