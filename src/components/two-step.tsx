import { Copy, Download, Fingerprint, ShieldCheck, Smartphone, TriangleAlert } from "lucide-react"
import { useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { encode } from "uqr"
import { Busy } from "@/components/busy"
import { CodeInput, ErrorText, ProofForm } from "@/components/proof-form"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { useAction } from "@/hooks/use-action"
import { groupsOf4 } from "@/lib/base32"
import { copy } from "@/lib/clipboard"
import { newRecoveryCode } from "@/lib/crypto"
import { downloadBytes } from "@/lib/file"
import { t } from "@/lib/i18n"
import { canUsePasskey, createPasskey } from "@/lib/passkey"
import type { SecondStep, SessionState, VaultSession } from "@/lib/session"
import { newTotpSecret, totpUri, verifyTotp } from "@/lib/totp"
import { cn } from "@/lib/utils"

const METHODS = [
  { id: "passkey", icon: Fingerprint, title: "passkeyTitle", text: "passkeyText", limit: "passkeyLimit" },
  { id: "app", icon: Smartphone, title: "appTitle", text: "appText", limit: "appLimit" },
] as const

export function TwoStep({ session, state }: { session: VaultSession; state: SessionState }) {
  const [dialog, setDialog] = useState<SecondStep | "off" | null>(null)
  const active = METHODS.find((m) => m.id === state.method)
  return (
    <section className="panel rounded-2xl p-5 sm:p-7">
      <div className="flex items-start gap-4">
        <div className="flex-1">
          <h2 className="text-lg font-semibold">{t("twoStep")}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t("twoStepText")}</p>
        </div>
        {active && (
          <span className="flex items-center gap-1.5 rounded-full bg-good/15 px-3 py-1 text-sm text-good">
            <ShieldCheck className="size-4" /> {t("twoStepOn")}
          </span>
        )}
      </div>
      <div className={cn("mt-5 grid gap-3", !active && "md:grid-cols-2")}>
        {(active ? [active] : METHODS).map(({ id, icon: Icon, title, text, limit }) => (
          <div key={id} className={cn("relative flex flex-col rounded-2xl border p-5", id === "passkey" ? "border-primary/30 bg-primary/5" : "bg-background/40")}>
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-foreground/10 text-primary">
                <Icon className="size-5" />
              </span>
              {id === "passkey" && <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-primary-foreground">{t("strongest")}</span>}
            </div>
            <h3 className="mt-4 font-medium">{t(title)}</h3>
            <p className="mt-1 text-sm leading-relaxed text-foreground/80">{t(text)}</p>
            <p className="mt-2 mb-5 flex-1 text-sm leading-relaxed text-muted-foreground">{t(limit)}</p>
            {active ? (
              <Button variant="secondary" className="self-start rounded-xl" onClick={() => setDialog("off")}>
                {t("turnOff")}
              </Button>
            ) : (
              <Button variant={id === "passkey" ? "default" : "secondary"} className="self-start rounded-xl" disabled={id === "passkey" && !canUsePasskey} aria-label={`${t("setUp")}: ${t(title)}`} onClick={() => setDialog(id)}>
                {t("setUp")}
              </Button>
            )}
          </div>
        ))}
      </div>
      {dialog === "off" && state.method && <TurnOff session={session} method={state.method} onClose={() => setDialog(null)} />}
      {(dialog === "app" || dialog === "passkey") && <SetUp session={session} method={dialog} fileName={state.fileName} onClose={() => setDialog(null)} />}
    </section>
  )
}

function Shell({ title, text, onClose, children }: { title: string; text: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto rounded-2xl bg-card sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="font-semibold">{title}</DialogTitle>
          <DialogDescription className="leading-relaxed">{text}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}

function TurnOff({ session, method, onClose }: { session: VaultSession; method: SecondStep; onClose: () => void }) {
  const action = useAction()
  return (
    <Shell title={t("twoStep")} text={t("turnOffText")} onClose={onClose}>
      <ProofForm
        method={method}
        action={action}
        submitLabel={t("turnOff")}
        onProve={async (proof) => {
          await session.turnOffSecond(proof)
          toast.success(t("turnedOff"))
          onClose()
        }}
      />
    </Shell>
  )
}

function QrCode({ text }: { text: string }) {
  const { size, path } = useMemo(() => {
    const { size, data } = encode(text, { border: 3 })
    return { size, path: data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ""))).join("") }
  }, [text])
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR" shapeRendering="crispEdges" className="unblur mx-auto w-52 rounded-2xl bg-white">
      <path d={path} fill="#1b1026" />
    </svg>
  )
}

function SetUp({ session, method, fileName, onClose }: { session: VaultSession; method: SecondStep; fileName: string; onClose: () => void }) {
  const action = useAction()
  const [step, setStep] = useState<"prove" | "recovery">("prove")
  const [code, setCode] = useState("")
  const [saved, setSaved] = useState(false)
  const [secret] = useState(newTotpSecret)
  const [recovery] = useState(newRecoveryCode)
  const passkey = useRef<Awaited<ReturnType<typeof createPasskey>> | null>(null)

  const checkCode = (value: string) =>
    action.run(async () => {
      if (await verifyTotp(secret, value)) return setStep("recovery")
      setCode("")
      throw new Error(t("errCode"))
    })
  const finish = () =>
    action.run(async () => {
      if (method === "app") await session.turnOnApp(secret, recovery)
      else if (passkey.current) await session.turnOnPasskey(passkey.current, recovery)
      toast.success(t("turnedOn"), { description: t("oldCopies"), duration: 12_000 })
      onClose()
    })

  if (step === "recovery")
    return (
      <Shell title={t("recoveryTitle")} text={t("recoveryText")} onClose={onClose}>
        <div data-testid="recovery-code" className="stagger grid grid-cols-4 gap-x-2 gap-y-3 rounded-xl border border-primary/30 bg-primary/5 p-5 text-center font-mono text-lg">
          {recovery.split("-").map((part, i) => (
            <span key={i}>{part}</span>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => copy(recovery, t("recoveryLabel"), true)}>
            <Copy /> {t("copy")}
          </Button>
          <Button variant="secondary" onClick={() => downloadBytes("tsuzuku-recovery-code.txt", new TextEncoder().encode(`${t("recoveryFileText", { file: fileName })}\n\n${recovery}\n`))}>
            <Download /> {t("download")}
          </Button>
        </div>
        {method === "passkey" && (
          <p className="flex gap-2.5 rounded-xl bg-warn/10 px-3.5 py-3 text-sm leading-relaxed text-warn">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" /> {t("recoveryLoss")}
          </p>
        )}
        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="size-5 accent-primary" />
          {t("recoverySaved")}
        </label>
        <ErrorText>{action.error}</ErrorText>
        <Button size="lg" className="h-12 rounded-xl" disabled={!saved || action.busy} onClick={finish}>
          {action.busy && <Busy />} {t("turnOn")}
        </Button>
      </Shell>
    )

  if (method === "passkey")
    return (
      <Shell title={t("passkeyTitle")} text={t("createPasskeyText")} onClose={onClose}>
        <div className="tone grid border-2 border-ink h-40 place-items-center rounded-2xl">
          <Fingerprint className="pop size-20" strokeWidth={1.2} />
        </div>
        <ErrorText>{action.error}</ErrorText>
        <Button
          size="lg"
          className="h-12 rounded-xl"
          disabled={action.busy}
          onClick={() =>
            action.run(async () => {
              passkey.current = await createPasskey(fileName)
              setStep("recovery")
            })
          }
        >
          {action.busy ? <Busy /> : <Fingerprint />} {t("createPasskey")}
        </Button>
      </Shell>
    )

  return (
    <Shell title={t("scanTitle")} text={t("scanText")} onClose={onClose}>
      <QrCode text={totpUri(secret, fileName)} />
      <div className="text-center">
        <p className="text-xs text-muted-foreground">{t("orKey")}</p>
        <p data-testid="totp-secret" className="mt-1 font-mono text-sm break-all select-all">
          {groupsOf4(secret).replaceAll("-", " ")}
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="setup-code">{t("codeLabel")}</Label>
        <CodeInput
          id="setup-code"
          autoFocus
          value={code}
          onChange={(next) => {
            setCode(next)
            action.setError("")
            if (next.length === 6 && next !== code) void checkCode(next)
          }}
        />
      </div>
      <ErrorText>{action.error}</ErrorText>
    </Shell>
  )
}
