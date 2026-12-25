import { ShieldCheck, TriangleAlert } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { Busy } from "@/components/busy"
import { PasswordInput } from "@/components/password-input"
import { ErrorText, ProofForm } from "@/components/proof-form"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { useAction } from "@/hooks/use-action"
import { isVaultFile, type Bytes } from "@/lib/crypto"
import { t } from "@/lib/i18n"
import { VaultSession, type SecondStep } from "@/lib/session"
import { fromExport, merge, replaceWith } from "@/lib/transfer"
import { parseVault, type VaultData } from "@/lib/vault"

/** A file still to be opened, or a list that was already fetched. */
export type ImportSource = { name: string } & ({ bytes: Bytes; data?: undefined } | { data: VaultData })

/** Reads any supported file, asks for its password if it has one, and shows what is inside before anything changes. */
export function ImportDialog({ session, data, source, onClose }: { session: VaultSession; data: VaultData; source: ImportSource; onClose: () => void }) {
  const [incoming, setIncoming] = useState<VaultData | null>(null)
  const [locked, setLocked] = useState<"password" | SecondStep | null>(null)
  const [password, setPassword] = useState("")
  const [sure, setSure] = useState(false)
  const action = useAction()
  const [other] = useState(() => new VaultSession())
  const started = useRef(false)
  const fetched = !!source.data

  useEffect(() => {
    if (started.current) return
    started.current = true
    void action.run(async () => {
      if (source.data) return setIncoming(parseVault(source.data))
      if (!isVaultFile(source.bytes)) return setIncoming(await fromExport(new TextDecoder().decode(source.bytes)))
      const known = await session.openWithCurrentKey(source.bytes)
      if (known) return setIncoming(known)
      await other.openUploaded(new File([source.bytes], source.name))
      setLocked("password")
    })
  }, [action, other, session, source])

  // Closing the dialog, or auto-lock closing it, must not leave the other vault open or waiting for a code.
  useEffect(
    () => () => {
      other.cancelSecond()
      void other.lock()
    },
    [other],
  )

  // Opened through a session of its own, so every kind of vault file works, two-step ones included.
  const afterStep = () => {
    const state = other.getState()
    if (state.data) {
      setIncoming(state.data)
      setLocked(null)
      void other.lock()
    } else setLocked(state.asking ?? "password")
  }
  const plan = useMemo(() => incoming && merge(data, incoming), [data, incoming])
  const apply = (next: VaultData, message: string) => {
    const before = data
    parseVault(next) // Refuse a combination the vault file could not hold.
    session.mutate(() => next)
    // Going back must not wipe out anything done since the import.
    const undo = () => {
      if (session.getState().data === next) session.mutate(() => before)
      else toast.error(t("errUndo"))
    }
    toast.success(message, {
      duration: 12_000,
      action: { label: t("undo"), onClick: undo },
    })
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto rounded-2xl bg-popover sm:max-w-lg" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{t("importTitle")}</DialogTitle>
          <DialogDescription className="font-mono text-xs break-all">{source.name}</DialogDescription>
        </DialogHeader>
        {action.busy && !locked && <Busy className="mx-auto my-6 text-primary" />}
        {!locked && !incoming && <ErrorText>{action.error}</ErrorText>}
        {locked === "password" && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              void action.run(async () => {
                await other.unlock(password)
                setPassword("")
                afterStep()
              })
            }}
          >
            <p className="text-sm text-muted-foreground">{t("importLocked")}</p>
            <div className="space-y-2">
              <Label htmlFor="file-password">{t("filePassword")}</Label>
              <PasswordInput id="file-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <ErrorText>{action.error}</ErrorText>
            <Button className="w-full" size="lg" disabled={!password || action.busy}>
              {action.busy ? <Busy /> : t("open")}
            </Button>
          </form>
        )}
        {(locked === "app" || locked === "passkey") && (
          <ProofForm method={locked} action={action} submitLabel={t("open")} onProve={(proof) => other.prove(proof).finally(afterStep)} />
        )}
        {incoming && plan && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted px-4 py-3 text-sm">
              <span className="font-medium">
                {t("importFound", { items: t("itemsCount", { count: incoming.items.length }), tags: t("tagsCount", { count: incoming.tags.length }) })}
              </span>
              {!fetched && (
                <span className="flex items-center gap-1.5 text-good">
                  <ShieldCheck className="size-4" /> {t("importVerified")}
                </span>
              )}
            </div>
            <section className="rounded-xl border p-4">
              <h3 className="font-medium">{t("importMerge")}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{t("importMergeText", { added: plan.added, updated: plan.updated, same: plan.same })}</p>
              <Button className="mt-4" disabled={!plan.added && !plan.updated} onClick={() => action.run(async () => apply(plan.data, t("importDone")))}>
                {t(plan.added || plan.updated ? "importMerge" : "noUpdate")}
              </Button>
            </section>
            {!fetched && (
              <section className="rounded-xl border p-4">
                <h3 className="font-medium">{t("importReplace")}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{t("importReplaceText")}</p>
                <label className="mt-3 flex cursor-pointer items-center gap-3 text-sm">
                  <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} className="size-4 accent-primary" />
                  {t("replaceConfirm")}
                </label>
                <Button
                  variant="destructive"
                  className="mt-4"
                  disabled={!sure || action.busy}
                  onClick={() =>
                    action.run(async () => {
                      if (session.getState().backup && !(await session.backup(true))) throw new Error(t("errBackupFirst"))
                      apply(replaceWith(data, incoming), t("replaced"))
                    })
                  }
                >
                  {action.busy ? <Busy /> : <TriangleAlert />} {t("importReplace")}
                </Button>
              </section>
            )}
            <ErrorText>{action.error}</ErrorText>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
