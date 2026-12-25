import { Fingerprint, TriangleAlert } from "lucide-react"
import { useState, type FormEvent } from "react"
import { Busy } from "@/components/busy"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { Action } from "@/hooks/use-action"
import { cleanBase32 } from "@/lib/base32"
import { t } from "@/lib/i18n"
import type { Proof, SecondStep } from "@/lib/session"
import { cn } from "@/lib/utils"

export function ErrorText({ children }: { children: string }) {
  if (!children) return null
  return (
    <p role="alert" className="nudge flex gap-2 rounded-xl bg-destructive/15 px-3.5 py-2.5 text-sm text-destructive">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" />
      {children}
    </p>
  )
}

/** One real input drawn as six cells, so typing, pasting and screen readers all work as usual. */
export function CodeInput({ value, onChange, id, autoFocus }: { value: string; onChange: (code: string) => void; id: string; autoFocus?: boolean }) {
  return (
    <div className="group relative">
      <input
        id={id}
        value={value}
        autoFocus={autoFocus}
        inputMode="numeric"
        autoComplete="one-time-code"
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        className="absolute inset-0 z-10 w-full cursor-text opacity-0"
      />
      <div aria-hidden="true" className="grid grid-cols-6 gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <span
            key={i}
            className={cn(
              "grid h-14 place-items-center rounded-xl border bg-background/50 font-mono text-2xl transition-[border-color,background-color,box-shadow]",
              value[i] && "border-primary/50 bg-primary/10",
              i === Math.min(value.length, 5) && "group-focus-within:border-primary group-focus-within:ring-3 group-focus-within:ring-primary/30",
            )}
          >
            {value[i] && <span className="pop">{value[i]}</span>}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Asks for the second step: a code, a passkey, or the recovery code instead of either. */
export function ProofForm({ method, action, submitLabel, onProve, onTyping }: {
  method: SecondStep
  action: Action
  submitLabel: string
  onProve: (proof: Proof) => Promise<void>
  onTyping?: (length: number) => void
}) {
  const [recovery, setRecovery] = useState(false)
  const [code, setCode] = useState("")
  const type = (next: string) => {
    setCode(next)
    action.setError("")
    onTyping?.(recovery ? 0 : next.length)
  }
  const prove = (proof: Proof) =>
    void action.run(async () => {
      try {
        await onProve(proof)
      } catch (e) {
        if (proof.by === "app") {
          setCode("")
          onTyping?.(0)
        }
        throw e
      }
    })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (recovery) prove({ by: "recovery", code })
    else prove(method === "app" ? { by: "app", code } : { by: "passkey" })
  }
  const ready = recovery ? cleanBase32(code).length === 32 : method === "passkey" || code.length === 6
  return (
    <form onSubmit={submit} className="stagger space-y-4">
      {recovery ? (
        <div className="space-y-2">
          <Label htmlFor="recovery">{t("recoveryLabel")}</Label>
          <Input id="recovery" autoFocus autoComplete="off" spellCheck={false} placeholder="XXXX-XXXX-XXXX-…" className="h-12 rounded-xl font-mono" value={code} onChange={(e) => type(e.target.value)} />
        </div>
      ) : method === "app" ? (
        <div className="space-y-2">
          <Label htmlFor="code">{t("codeLabel")}</Label>
          <CodeInput
            id="code"
            autoFocus
            value={code}
            onChange={(next) => {
              type(next)
              if (next.length === 6 && next !== code) prove({ by: "app", code: next })
            }}
          />
        </div>
      ) : null}
      <ErrorText>{action.error}</ErrorText>
      <Button size="lg" className="h-12 w-full rounded-xl" disabled={!ready || action.busy}>
        {action.busy ? <Busy /> : !recovery && method === "passkey" && <Fingerprint />}
        {!recovery && method === "passkey" ? t("usePasskey") : submitLabel}
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="w-full text-muted-foreground"
        disabled={action.busy}
        onClick={() => {
          setRecovery(!recovery)
          setCode("")
          action.setError("")
          onTyping?.(0)
        }}
      >
        {t(recovery ? "useNormal" : "useRecovery")}
      </Button>
    </form>
  )
}
