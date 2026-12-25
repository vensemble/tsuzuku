import { CloudOff, HardDrive, KeyRound, type LucideIcon } from "lucide-react"
import { createPortal } from "react-dom"
import { CheckList } from "@/components/check-list"
import { DecryptText } from "@/components/decrypt-text"
import { Gauge } from "@/components/gauge"
import { Sky } from "@/components/sky"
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
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="sealing-title"
      className="page isolate bg-background fixed inset-0 z-50 overflow-y-auto"
    >
      <Sky className="fixed" />
      <div className="mx-auto flex min-h-full w-full max-w-lg flex-col justify-center px-5 py-10">
        <div className="panel rounded-2xl p-6 shadow-[8px_9px_0_var(--shadow)] sm:p-9">
        <Gauge value={at + (done ? 1 : 0)} />
        <h1 id="sealing-title" role="status" className="mt-7 text-2xl leading-tight">
          <DecryptText key={String(done)} text={t(done ? "sealed" : "sealing")} delay={0} />
        </h1>
        {!done ? (
          <CheckList
            className="mt-7"
            rows={steps.map(([id, label], i) => ({ id, label, state: i < at ? "ok" : i === at ? "running" : "waiting" }))}
          />
        ) : (
          <>
            <ul className="stagger mt-7 w-full space-y-3">
              {facts.map(([Icon, title, text]) => (
                <li
                  key={title}
                  className="flex gap-4 rounded-xl bg-muted p-4"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                    <Icon className="size-5" />
                  </span>
                  <span>
                    <span className="block font-medium">{title}</span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-7 w-full">
              <Button autoFocus size="lg" className="h-12 w-full" onClick={onOpen}>
                {t("openMyVault")}
              </Button>
            </div>
          </>
        )}
        </div>
      </div>
    </div>
  )
}

/** Rendered on <body>: an ancestor with a transform would otherwise trap the fixed overlay. */
export const SealingPortal = (props: SealingState & { onOpen: () => void }) => createPortal(<Sealing {...props} />, document.body)
