import { BadFileError, MAX_FILE_SIZE, type Bytes } from "./crypto"
import { t } from "./i18n"

/** Access to the file on disk. IndexedDB only holds a handle to the file, never its contents. */
export const canUseDisk = typeof window !== "undefined" && "showSaveFilePicker" in window

const types = () => [{ description: t("fileType"), accept: { "application/x-tsuzuku": [".tsuzuku"] as `.${string}`[] } }]

export const pickNewFile = (suggestedName = "anime-library.tsuzuku") =>
  window.showSaveFilePicker({ id: "tsuzuku", startIn: "documents", suggestedName, types: types() })

export const pickExistingFile = async () =>
  (await window.showOpenFilePicker({ id: "tsuzuku", startIn: "documents", types: types() }))[0]

export const pickFolder = () => window.showDirectoryPicker({ id: "tsuzuku-backups", mode: "readwrite" })

export async function ensureAccess(handle: FileSystemFileHandle | FileSystemDirectoryHandle): Promise<boolean> {
  const mode = { mode: "readwrite" } as const
  return (await handle.queryPermission(mode)) === "granted" || (await handle.requestPermission(mode)) === "granted"
}

export async function fileBytes(file: File): Promise<Bytes> {
  if (file.size > MAX_FILE_SIZE) throw new BadFileError(t("errNotVault"))
  return new Uint8Array(await file.arrayBuffer())
}
export const readBytes = async (handle: FileSystemFileHandle) => fileBytes(await handle.getFile())

/** The browser writes to a temp file and swaps it in on close(), so a crash midway can't corrupt the vault. */
export async function writeBytes(handle: FileSystemFileHandle, bytes: Bytes): Promise<void> {
  const stream = await handle.createWritable()
  try {
    await stream.write(bytes)
  } catch (e) {
    await stream.abort().catch(() => {})
    throw e
  }
  await stream.close()
}

export function downloadBytes(name: string, bytes: Bytes) {
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }))
  const a = document.createElement("a")
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError"

function store<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("tsuzuku", 1)
    open.onupgradeneeded = () => open.result.createObjectStore("handles")
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction("handles", mode)
      const req = run(tx.objectStore("handles"))
      tx.oncomplete = () => {
        db.close()
        resolve(req.result)
      }
      tx.onabort = tx.onerror = () => {
        db.close()
        reject(tx.error)
      }
    }
  })
}

// If IndexedDB is unavailable (private mode), the file is simply not remembered.
export const rememberHandle = (h: FileSystemFileHandle) => store("readwrite", (s) => s.put(h, "last")).catch(() => {})
export const rememberFolder = (h: FileSystemDirectoryHandle) => store("readwrite", (s) => s.put(h, "backups")).catch(() => {})
export const forgetFolder = () => store("readwrite", (s) => s.delete("backups")).catch(() => {})
export const recallFolder = () =>
  store<FileSystemDirectoryHandle | undefined>("readonly", (s) => s.get("backups")).catch(() => undefined)
export const forgetHandle = () => store("readwrite", (s) => s.delete("last")).catch(() => {})
export const recallHandle = () =>
  store<FileSystemFileHandle | undefined>("readonly", (s) => s.get("last")).catch(() => undefined)
