import { listBackups, writeBackup, type Backup } from "./backup"
import { cleanBase32, fromBase32, toBase32 } from "./base32"
import {
  decryptWithKey, deriveKey, encryptVault, isOutdated, masterKeys, newKdf, parseFile, passkeyKey, passkeyOf, passwordKey,
  sameBytes, unwrapKey, WrongPasswordError, MAX_FILE_SIZE, type Bytes, type VaultFile, type VaultKey,
} from "./crypto"
import * as disk from "./file"
import { t } from "./i18n"
import type { Kdf, MasterKeys } from "./kdf"
import { usePasskeySecret, type PasskeyRef } from "./passkey"
import { verifyTotp } from "./totp"
import { emptyVault, parseVault, type VaultData } from "./vault"

export type CreateStep = "key" | "encrypt" | "write" | "verify"
export type SaveProblem = "conflict" | "permission" | "missing" | "toobig" | "unknown"

/** What the vault asks for after the master password. */
export type SecondStep = "app" | "passkey"
export type Proof = { by: "app"; code: string } | { by: "passkey" } | { by: "recovery"; code: string }

export interface SessionState {
  status: "loading" | "empty" | "locked" | "unlocked"
  fileName: string
  data: VaultData | null
  /** There are changes that are not in the file on disk yet. */
  dirty: boolean
  problem: SaveProblem | null
  /** The browser can't write to files, so the user downloads the vault manually. */
  manual: boolean
  /** Two-step sign-in used by the open vault. */
  method: SecondStep | null
  /** The password was accepted and this is still needed. */
  asking: SecondStep | null
  /** Folder for automatic backups; `ok` is false when the last one failed or the browser needs permission again. */
  backup: { folder: string; last: number | null; ok: boolean } | null
}

const initial: SessionState = {
  status: "loading",
  fileName: "",
  data: null,
  dirty: false,
  problem: null,
  manual: false,
  method: null,
  asking: null,
  backup: null,
}

const BACKUP_EVERY = 24 * 3600 * 1000

interface Opened {
  master: MasterKeys
  kdf: Kdf
  key: VaultKey
  data: VaultData
  outdated?: boolean
}
type Pending = { step: "app"; opened: Opened } | { step: "passkey"; file: VaultFile; master: MasterKeys }

/** How long a half-finished sign-in may wait, and how many wrong codes it takes to start over. */
const PENDING_MS = 120_000
const MAX_CODES = 5

export const hashRecovery = async (code: string) =>
  toBase32(new Uint8Array(await crypto.subtle.digest("SHA-256", fromBase32(code))))
const recoveryMatches = async (code: string, hash: string) => cleanBase32(code).length === 32 && (await hashRecovery(code)) === hash

class ConflictError extends Error {}
class TooBigError extends Error {}

export class VaultSession {
  private state = initial
  private listeners = new Set<() => void>()
  private handle: FileSystemFileHandle | null = null
  private folder: FileSystemDirectoryHandle | null = null
  private master: MasterKeys | null = null
  private key: VaultKey | null = null
  private pending: Pending | null = null
  private pendingTimer: ReturnType<typeof setTimeout> | undefined
  private wrongCodes = 0
  private kdf: Kdf | null = null
  /** Latest encrypted version. Survives locking if writing to disk failed. */
  private bytes: Bytes = new Uint8Array()
  /** What we believe is on disk; used to notice changes made elsewhere. */
  private diskBytes: Bytes = new Uint8Array()
  private queue: Promise<unknown> = Promise.resolve()
  /** Backups wait for each other only: a slow backup drive must not hold up saving or locking. */
  private backupQueue: Promise<unknown> = Promise.resolve()
  private hadVault = false

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => void this.listeners.delete(fn)
  }
  getState = () => this.state

  private set(patch: Partial<SessionState>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((fn) => fn())
  }

  private serial<T>(job: () => Promise<T>): Promise<T> {
    const run = this.queue.then(job)
    this.queue = run.catch(() => {})
    return run
  }

  async init() {
    const handle = disk.canUseDisk ? await disk.recallHandle() : undefined
    const folder = disk.canUseDisk ? await disk.recallFolder() : undefined
    if (folder) {
      this.folder = folder
      this.set({ backup: { folder: folder.name, last: null, ok: true } })
    }
    if (this.state.status !== "loading") return
    if (handle) this.attach(handle)
    else this.set({ status: "empty" })
  }

  private clean = (): SessionState => ({ ...initial, backup: this.state.backup })

  private attach(handle: FileSystemFileHandle) {
    this.cancelSecond()
    this.handle = handle
    this.hadVault = true
    this.bytes = this.diskBytes = new Uint8Array()
    this.set({ ...this.clean(), status: "locked", fileName: handle.name })
  }

  /**
   * Creates the vault file and proves it opens before reporting success.
   * Returns a function that unlocks the new vault, so the UI can show its confirmation first.
   */
  async create(password: string, onStep: (step: CreateStep, fileName: string) => Promise<void> = async () => {}) {
    // Open the file picker before the slow KDF, while the user's click still counts.
    // Never suggest the usual name twice: one careless "Replace" would erase the vault that is already there.
    const suggested = this.hadVault ? `anime-library-${new Date().toISOString().slice(0, 10)}.tsuzuku` : "anime-library.tsuzuku"
    const handle = disk.canUseDisk ? await disk.pickNewFile(suggested) : null
    const fileName = handle?.name ?? suggested
    await onStep("key", fileName)
    const kdf = newKdf()
    const master = await deriveKey(password, kdf)
    const key = passwordKey(master, kdf)
    await onStep("encrypt", fileName)
    const data = emptyVault()
    const bytes = await encryptVault(data, key)
    await onStep("write", fileName)
    if (handle) await disk.writeBytes(handle, bytes)
    else disk.downloadBytes(fileName, bytes)
    await onStep("verify", fileName)
    parseVault(await decryptWithKey(parseFile(handle ? await disk.readBytes(handle) : bytes), key.cipher))
    if (handle) await disk.rememberHandle(handle)
    return () => {
      Object.assign(this, { handle, master, key, kdf, bytes, diskBytes: bytes, hadVault: true })
      this.set({ ...this.clean(), status: "unlocked", fileName, data, manual: !handle })
      void this.backup()
    }
  }

  async pick() {
    const handle = await disk.pickExistingFile()
    parseFile(await disk.readBytes(handle))
    await disk.rememberHandle(handle)
    this.attach(handle)
  }

  async openUploaded(file: File) {
    const bytes = await disk.fileBytes(file)
    parseFile(bytes)
    this.cancelSecond()
    this.handle = null
    this.hadVault = true
    this.bytes = this.diskBytes = bytes
    this.set({ ...this.clean(), status: "locked", fileName: file.name, manual: true })
  }

  /** First step. Leaves the vault open, or waiting for the second step (see `asking`). */
  async unlock(password: string) {
    this.cancelSecond()
    if (this.handle && !this.state.dirty) {
      if (!(await disk.ensureAccess(this.handle))) throw new Error(t("errAccess"))
      // Ask now, while the click still counts. Refusing only pauses the backups.
      if (this.folder) await disk.ensureAccess(this.folder).catch(() => false)
      try {
        this.bytes = this.diskBytes = await disk.readBytes(this.handle)
      } catch (e) {
        if (e instanceof DOMException && e.name === "NotFoundError")
          throw new Error(t("errMissing"))
        throw e
      }
    }
    const file = parseFile(this.bytes)
    const master = await masterKeys(file, password)
    // With a passkey the password can't be checked on its own: that takes both.
    if (file.version === 2) return this.askSecond({ step: "passkey", file, master })
    const data = parseVault(await decryptWithKey(file, master.direct))
    let opened: Opened = { master, kdf: file.kdf, key: passwordKey(master, file.kdf), data }
    if (isOutdated(file)) {
      // Cheaper KDF than today's: get a new salt and key now, while the password is known.
      const kdf = newKdf()
      const next = await deriveKey(password, kdf)
      opened = { master: next, kdf, key: passwordKey(next, kdf), data, outdated: true }
    }
    if (data.appCodes) this.askSecond({ step: "app", opened })
    else this.enter(opened)
  }

  private enter({ master, kdf, key, data, outdated = false }: Opened) {
    this.cancelSecond()
    Object.assign(this, { master, kdf, key })
    const method = passkeyOf(key.head) ? "passkey" : data.appCodes ? "app" : null
    this.set({ status: "unlocked", data, method, dirty: this.state.dirty || outdated })
    if (outdated) void this.save()
    void this.backup()
  }

  private askSecond(pending: Pending) {
    this.pending = pending
    this.wrongCodes = 0
    this.pendingTimer = setTimeout(this.cancelSecond, PENDING_MS)
    this.set({ asking: pending.step })
  }

  cancelSecond = () => {
    clearTimeout(this.pendingTimer)
    this.pending = null
    if (this.state.asking) this.set({ asking: null })
  }

  /** Second step. */
  async prove(proof: Proof) {
    const { pending } = this
    if (!pending) throw new Error(t("errStartOver"))
    if (pending.step === "passkey") {
      const { file, master } = pending
      try {
        const key = await this.unwrap(file.head, master, proof)
        const data = parseVault(await decryptWithKey(file, key.cipher))
        if (this.pending === pending) this.enter({ master, kdf: file.kdf, key, data })
      } catch (e) {
        // Either secret may be the wrong one, so both are asked again.
        if (e instanceof WrongPasswordError) this.cancelSecond()
        throw e
      }
      return
    }
    if (await this.codeMatches(pending.opened.data, proof)) {
      if (this.pending === pending) this.enter(pending.opened)
      return
    }
    if (++this.wrongCodes >= MAX_CODES) {
      this.cancelSecond()
      throw new WrongPasswordError(t("errStartOver"))
    }
    throw new Error(t(proof.by === "recovery" ? "errRecovery" : "errCode"))
  }

  private async unwrap(head: Bytes, master: MasterKeys, proof: Proof) {
    if (proof.by === "recovery") return unwrapKey(head, master, "recovery", fromBase32(proof.code))
    return unwrapKey(head, master, "passkey", await usePasskeySecret(passkeyOf(head)!))
  }

  private async codeMatches({ appCodes }: VaultData, proof: Proof) {
    if (!appCodes || proof.by === "passkey") return false
    return proof.by === "app" ? verifyTotp(appCodes.secret, proof.code) : recoveryMatches(proof.code, appCodes.recovery)
  }

  async turnOnApp(secret: string, recoveryCode: string) {
    const appCodes = { secret, recovery: await hashRecovery(recoveryCode) }
    if (!this.state.data || this.state.method) return
    this.set({ method: "app" })
    this.mutate((d) => ({ ...d, appCodes }))
  }

  /** From here on the file needs the password and the passkey. Both ways in are tried before switching to them. */
  async turnOnPasskey(passkey: PasskeyRef & { secret: Bytes }, recoveryCode: string) {
    const { master, kdf } = this
    if (!master || !kdf || this.state.method) return
    const key = await passkeyKey(master, kdf, passkey, recoveryCode)
    const sample = parseFile(await encryptVault("sample", key))
    for (const [slot, secret] of [["passkey", passkey.secret], ["recovery", fromBase32(recoveryCode)]] as const)
      await decryptWithKey(sample, (await unwrapKey(sample.head, master, slot, secret)).cipher)
    passkey.secret.fill(0)
    if (this.master !== master) throw new Error(t("errGeneric"))
    this.key = key
    this.set({ method: "passkey" })
    this.mutate((d) => ({ ...d }))
  }

  /** Needs the second step once more, so a computer left unlocked is not enough. */
  async turnOffSecond(proof: Proof) {
    const { master, kdf, key } = this
    const { data, method } = this.state
    if (!master || !kdf || !key || !data || !method) return
    if (method === "passkey") await this.unwrap(key.head, master, proof)
    else if (!(await this.codeMatches(data, proof))) throw new Error(t(proof.by === "recovery" ? "errRecovery" : "errCode"))
    if (this.master !== master) return
    this.key = passwordKey(master, kdf)
    this.set({ method: null })
    this.mutate((d) => ({ ...d, appCodes: null }))
  }

  mutate(change: (data: VaultData) => VaultData) {
    if (!this.state.data) return
    this.set({ data: change(this.state.data), dirty: true })
    void this.save()
  }

  /** Encrypts the current data and writes it to the file. Writes are strictly sequential. */
  save(force = false): Promise<void> {
    return this.serial(async () => {
      const { data } = this.state
      if (!data || !this.key || !this.state.dirty) return
      try {
        // The same check that runs on opening: never write a vault that could not be opened again.
        parseVault(data)
        this.bytes = await encryptVault(data, this.key)
        if (this.bytes.length > MAX_FILE_SIZE) throw new TooBigError()
        if (!this.handle) return
        if ((await this.handle.queryPermission({ mode: "readwrite" })) !== "granted")
          throw new DOMException("", "NotAllowedError")
        if (!force && !sameBytes(await disk.readBytes(this.handle), this.diskBytes)) throw new ConflictError()
        await disk.writeBytes(this.handle, this.bytes)
        // Trust the disk only after reading the file back.
        const written = await disk.readBytes(this.handle)
        this.diskBytes = written
        if (!sameBytes(written, this.bytes)) throw new Error("write mismatch")
        this.set({ problem: null, dirty: this.state.data !== data })
        void this.backup()
      } catch (e) {
        const name = e instanceof DOMException ? e.name : ""
        const problem: SaveProblem =
          e instanceof ConflictError
            ? "conflict"
            : e instanceof TooBigError
            ? "toobig"
            : name === "NotAllowedError"
              ? "permission"
              : name === "NotFoundError"
                ? "missing"
                : "unknown"
        this.set({ problem })
      }
    })
  }

  /** For actions that expose the whole vault: proves the person at the keyboard knows the master password. */
  async verifyPassword(password: string) {
    const { master, kdf } = this
    if (!master || !kdf) throw new Error(t("errStartOver"))
    const sample = parseFile(await encryptVault("", passwordKey(master, kdf)))
    try {
      await decryptWithKey(sample, (await deriveKey(password, kdf)).direct)
    } catch (e) {
      throw e instanceof WrongPasswordError ? new WrongPasswordError(t("errMaster")) : e
    }
  }

  async chooseBackupFolder() {
    const folder = await disk.pickFolder()
    this.folder = folder
    this.lastBackup = null
    this.set({ backup: { folder: folder.name, last: null, ok: true } })
    await disk.rememberFolder(folder)
    await this.backup(true)
  }

  async stopBackups() {
    this.folder = null
    this.set({ backup: null })
    await disk.forgetFolder()
  }

  private lastBackup: number | null = null

  /** Writes a dated encrypted copy: once a day on its own, or right now with `force`. Returns whether a copy exists. */
  backup(force = false): Promise<boolean> {
    const run = this.backupQueue.then(async () => {
      const { folder, key } = this
      const { data, fileName, status } = this.state
      if (!folder || !key || !data || status !== "unlocked") return false
      if (!force && this.lastBackup && Date.now() - this.lastBackup < BACKUP_EVERY) return true
      try {
        const access = force ? await disk.ensureAccess(folder) : (await folder.queryPermission({ mode: "readwrite" })) === "granted"
        if (!access) throw new Error("no access")
        const latest = (await listBackups(folder, fileName))[0]?.time ?? null
        this.lastBackup = latest
        if (force || !latest || Date.now() - latest >= BACKUP_EVERY) {
          await writeBackup(folder, fileName, await encryptVault(data, key))
          this.lastBackup = Date.now()
        }
        if (this.folder === folder) this.set({ backup: { folder: folder.name, last: this.lastBackup, ok: true } })
        return true
      } catch {
        if (this.folder === folder) this.set({ backup: { folder: folder.name, last: this.lastBackup, ok: false } })
        return false
      }
    })
    this.backupQueue = run
    return run
  }

  async backups(): Promise<Backup[]> {
    if (!this.folder || !(await disk.ensureAccess(this.folder))) throw new Error(t("errAccess"))
    return listBackups(this.folder, this.state.fileName)
  }

  /** Opens another copy of this vault with the key already in use. Null when that copy needs its own password. */
  async openWithCurrentKey(bytes: Bytes): Promise<VaultData | null> {
    const file = parseFile(bytes)
    if (!this.key || !sameBytes(file.head, this.key.head)) return null
    return parseVault(await decryptWithKey(file, this.key.cipher))
  }

  async retry() {
    if (this.handle) await disk.ensureAccess(this.handle)
    await this.save()
  }

  /** Discard local changes and take the version from disk. */
  reloadFromDisk() {
    return this.serial(async () => {
      if (!this.handle || !this.key) return
      const bytes = await disk.readBytes(this.handle)
      const file = parseFile(bytes)
      if (!sameBytes(file.head, this.key.head)) {
        // The file was replaced by a vault with a different key: ours won't open it.
        this.drop()
        this.set({ dirty: false, problem: null })
        return
      }
      const data = parseVault(await decryptWithKey(file, this.key.cipher))
      this.bytes = this.diskBytes = bytes
      this.set({ data, dirty: false, problem: null, method: passkeyOf(file.head) ? "passkey" : data.appCodes ? "app" : null })
    })
  }

  private drop() {
    this.master = this.key = this.kdf = null
    this.set({ status: "locked", data: null, method: null })
  }

  lock() {
    return this.serial(async () => {
      if (this.state.status !== "unlocked") return
      // Unsaved changes stay in memory in encrypted form only.
      if (this.state.dirty && this.state.data && this.key)
        this.bytes = await encryptVault(this.state.data, this.key)
      this.drop()
    })
  }

  /** Write the vault to a new place and keep using it. The old file is left alone. */
  async moveTo() {
    const handle = await disk.pickNewFile(this.state.fileName)
    this.lastBackup = null
    await this.serial(async () => {
      const { data } = this.state
      if (!data || !this.key) return
      const bytes = await encryptVault(data, this.key)
      await disk.writeBytes(handle, bytes)
      await disk.rememberHandle(handle)
      Object.assign(this, { handle, bytes, diskBytes: bytes })
      this.set({ fileName: handle.name, dirty: this.state.data !== data, problem: null })
    })
  }

  /** Download an encrypted copy. In manual mode this is how you save. */
  downloadCopy() {
    return this.serial(async () => {
      const { data, manual, fileName } = this.state
      if (!data || !this.key) return
      const bytes = await encryptVault(data, this.key)
      const stamp = new Date().toISOString().slice(0, 10)
      disk.downloadBytes(manual ? fileName : fileName.replace(/(\.tsuzuku)?$/, `-${stamp}.tsuzuku`), bytes)
      if (manual) {
        this.bytes = this.diskBytes = bytes
        this.set({ dirty: this.state.data !== data })
      }
    })
  }

  async forget() {
    await disk.forgetHandle()
    this.handle = null
    this.cancelSecond()
    this.master = this.key = this.kdf = null
    this.bytes = this.diskBytes = new Uint8Array()
    this.set({ ...this.clean(), status: "empty" })
  }
}
