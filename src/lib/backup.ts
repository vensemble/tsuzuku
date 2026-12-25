import { parseFile, sameBytes, type Bytes } from "./crypto"
import { fileBytes, readBytes, writeBytes } from "./file"

/** Dated copies of the encrypted vault file in a folder the user picked. */
export const KEEP = 10

export interface Backup {
  name: string
  time: number
  handle: FileSystemFileHandle
}

const pad = (n: number) => String(n).padStart(2, "0")
const stamp = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
const baseOf = (vaultName: string) => vaultName.replace(/\.tsuzuku$/i, "")

export async function listBackups(dir: FileSystemDirectoryHandle, vaultName: string): Promise<Backup[]> {
  const prefix = `${baseOf(vaultName)}-`
  const found: Backup[] = []
  for await (const handle of dir.values()) {
    if (handle.kind !== "file" || !handle.name.startsWith(prefix)) continue
    const m = /^(\d{4})-(\d\d)-(\d\d)-(\d\d)(\d\d)(\d\d)\.tsuzuku$/.exec(handle.name.slice(prefix.length))
    if (m) found.push({ name: handle.name, handle, time: new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() })
  }
  return found.sort((a, b) => b.time - a.time)
}

const saltOf = async (handle: FileSystemFileHandle) => parseFile(await fileBytes(await handle.getFile())).kdf.salt

/** Writes a copy, reads it back, and only then removes the oldest ones beyond the limit. */
export async function writeBackup(dir: FileSystemDirectoryHandle, vaultName: string, bytes: Bytes, now = new Date()) {
  const handle = await dir.getFileHandle(`${baseOf(vaultName)}-${stamp(now)}.tsuzuku`, { create: true })
  await writeBytes(handle, bytes)
  if (!sameBytes(await readBytes(handle), bytes)) throw new Error("backup mismatch")
  const { salt } = parseFile(bytes).kdf
  for (const old of (await listBackups(dir, vaultName)).slice(KEEP)) {
    // Another vault may share the name and the folder: its copies are not ours to delete.
    const mine = await saltOf(old.handle).then((s) => sameBytes(s, salt), () => false)
    if (mine) await dir.removeEntry(old.name)
  }
}
