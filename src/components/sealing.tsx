import { CloudOff, HardDrive, KeyRound, type LucideIcon } from "lucide-react"
import { createPortal } from "react-dom"
import { CheckList } from "@/components/check-list"
import { EntryShell, Steps } from "@/components/entry-shell"
import { Button } from "@/components/ui/button"
import { t } from "@/lib/i18n"
import { canUseDisk } from "@/lib/file"
import type { CreateStep } from "@/lib/session"

export interface SealingState {
  step: CreateStep | "done"
  fileName: string
}

const ORDER: SealingState["step"][] = ["key", "encrypt", "write", "verify", "done"]

/** Full-screen progress while the vault file is made, then a confirmation of where the data lives. */
function Sealing({ step, fileName, onOpen }: SealingState & { onOpen: () => void }) {
  const at = ORDER.indexOf(step)
  const done = step === "done"
  const steps: [CreateStep, string][] = [
    ["key", t("stepKey")],
    ["encrypt", t("stepEncrypt")],
    ["write", t(canUseDisk ? "stepWrite" : "stepDownload", { file: fileName })],
    ["verify", t(canUseDisk ? "stepVerify" : "stepVerifyManual")],
  ]
  const facts: [LucideIcon, string, string][] = [
    [CloudOff, t("factSent"), t("factSentText")],
    [HardDrive, t("factStored"), t("factStoredText", { file: fileName })],
    [KeyRound, t("factKey"), t("factKeyText")],
  ]
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="sealing-title" className="page fixed inset-0 z-50 overflow-y-auto bg-background">
      <EntryShell load>
        <h1 id="sealing-title" role="status" key={String(done)} className="rise text-5xl leading-[0.95] sm:text-6xl">
          {t(done ? "sealed" : "sealing")}
        </h1>
        <div className="mt-6">
          <Steps value={at + (done ? 1 : 0)} />
        </div>
        {!done ? (
          <CheckList className="mt-7" rows={steps.map(([id, label], i) => ({ id, label, state: i < at ? "ok" : i === at ? "running" : "waiting" }))} />
        ) : (
          <>
            <ul className="stagger mt-8 space-y-6">
              {facts.map(([Icon, title, text]) => (
                <li key={title} className="flex gap-4">
                  <Icon className="mt-0.5 size-6 shrink-0 text-primary" />
                  <span>
                    <span className="block text-lg leading-snug font-semibold">{title}</span>
                    <span className="mt-1 block leading-relaxed text-muted-foreground">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
            <Button autoFocus size="lg" className="mt-9 w-full" onClick={onOpen}>
              {t("openMyVault")}
            </Button>
          </>
        )}
      </EntryShell>
    </div>
  )
}

/** Rendered on <body>: an ancestor with a transform would otherwise trap the fixed overlay. */
export const SealingPortal = (props: SealingState & { onOpen: () => void }) => createPortal(<Sealing {...props} />, document.body)
