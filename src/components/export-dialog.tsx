import { FileJson, LockKeyhole, TriangleAlert } from "lucide-react"
import { useState, type FormEvent } from "react"
import { toast } from "sonner"
import { Busy } from "@/components/busy"
import { PasswordInput, StrengthMeter } from "@/components/password-input"
import { ErrorText } from "@/components/proof-form"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { useAction } from "@/hooks/use-action"
import { countMiss, resetAttempts, secondsToWait } from "@/lib/attempts"
import { deriveKey, encryptVault, newKdf, passwordKey, WrongPasswordError } from "@/lib/crypto"
import { downloadBytes } from "@/lib/file"
import { t } from "@/lib/i18n"
import { masterProblem } from "@/lib/password"
import type { VaultSession } from "@/lib/session"
import { portable, toExport } from "@/lib/transfer"
import { cn } from "@/lib/utils"
import type { VaultData } from "@/lib/vault"

const KINDS = [
  { id: "encrypted", icon: LockKeyhole, title: "exportEncrypted", text: "exportEncryptedText" },
  { id: "json", icon: FileJson, title: "exportJson", text: "exportJsonText" },
] as const

/** Both kinds ask for the master password first: an unlocked computer must not be enough to take everything. */
export function ExportDialog({ session, data, onClose }: { session: VaultSession; data: VaultData; onClose: () => void }) {
  const [kind, setKind] = useState<(typeof KINDS)[number]["id"]>("encrypted")
  const [master, setMaster] = useState("")
  const [password, setPassword] = useState("")
  const [repeat, setRepeat] = useState("")
  const [understood, setUnderstood] = useState(false)
  const action = useAction()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void action.run(async () => {
      if (kind === "encrypted") {
        const problem = masterProblem(password) ?? (password !== repeat ? t("errMismatch") : null)
        if (problem) throw new Error(problem)
      }
      const wait = secondsToWait()
      if (wait) throw new Error(t("waitSeconds", { n: wait }))
      try {
        await session.verifyPassword(master)
        resetAttempts()
      } catch (e) {
        if (e instanceof WrongPasswordError) countMiss()
        throw e
      }
      const name = `tsuzuku-export-${new Date().toISOString().slice(0, 10)}`
      if (kind === "json") downloadBytes(`${name}.json`, new TextEncoder().encode(await toExport(data)))
      else {
        const kdf = newKdf()
        downloadBytes(`${name}.tsuzuku`, await encryptVault(portable(data), passwordKey(await deriveKey(password, kdf), kdf)))
      }
      toast.success(t("exportDone"), { description: kind === "json" ? t("exportDoneJson") : undefined, duration: 10_000 })
      onClose()
    })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto rounded-2xl bg-popover sm:max-w-lg" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{t("exportTitle")}</DialogTitle>
          <DialogDescription className="leading-relaxed">{t("exportIntro")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div role="group" aria-label={t("exportTitle")} className="grid gap-2 sm:grid-cols-2">
            {KINDS.map(({ id, icon: Icon, title, text }) => (
              <button
                key={id}
                type="button"
                aria-pressed={kind === id}
                onClick={() => {
                  setKind(id)
                  action.setError("")
                }}
                className={cn("rounded-xl border p-4 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring", kind === id ? "border-primary bg-primary/10" : "hover:bg-accent/50")}
              >
                <Icon className={cn("size-5", kind === id ? "text-primary" : "text-muted-foreground")} />
                <span className="mt-3 block font-medium">{t(title)}</span>
                <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{t(text)}</span>
              </button>
            ))}
          </div>
          {kind === "encrypted" ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="export-password">{t("exportPassword")}</Label>
                <PasswordInput id="export-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                <StrengthMeter password={password} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="export-repeat">{t("repeat")}</Label>
                <PasswordInput id="export-repeat" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
              </div>
            </>
          ) : (
            <div className="space-y-3 rounded-xl border border-warn/40 bg-warn/10 p-4 text-sm leading-relaxed">
              <p className="flex gap-3 text-warn">
                <TriangleAlert className="mt-0.5 size-5 shrink-0" /> {t("exportWarning")}
              </p>
              <label className="flex cursor-pointer items-center gap-3">
                <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} className="size-4 shrink-0 accent-primary" />
                {t("exportUnderstand")}
              </label>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="export-master">{t("masterPassword")}</Label>
            <PasswordInput id="export-master" value={master} onChange={(e) => setMaster(e.target.value)} />
          </div>
          <ErrorText>{action.error}</ErrorText>
          <Button size="lg" className="w-full" disabled={action.busy || !master || (kind === "json" ? !understood : !password)}>
            {action.busy ? <Busy /> : t("exportAll")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
