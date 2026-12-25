import {
  ArrowLeft, Check, FilePlus2, FolderOpen, Info, KeyRound, LockKeyhole, LockKeyholeOpen, ShieldAlert,
  ShieldCheck,
} from "lucide-react"
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import { Busy } from "@/components/busy"
import { DecryptText } from "@/components/decrypt-text"
import { LangSwitch } from "@/components/lang-switch"
import { Glyph, Logo } from "@/components/logo"
import { PasswordInput, StrengthMeter } from "@/components/password-input"
import { ErrorText, ProofForm } from "@/components/proof-form"
import { SealingPortal, type SealingState } from "@/components/sealing"
import { Sky } from "@/components/sky"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { useAction, type Action } from "@/hooks/use-action"
import { countMiss, resetAttempts, secondsToWait } from "@/lib/attempts"
import { CHECKS, lastResults } from "@/lib/checks"
import { WrongPasswordError } from "@/lib/crypto"
import { canUseDisk } from "@/lib/file"
import { t } from "@/lib/i18n"
import { MASTER_MIN_LENGTH, masterProblem, strength } from "@/lib/password"
import type { SessionState, VaultSession } from "@/lib/session"
import { cn } from "@/lib/utils"

/** Counts wrong guesses only; a closed dialog or an unreadable file is not a guess. */
function missed(error: unknown): never {
  if (error instanceof WrongPasswordError) countMiss()
  throw error
}

export function LockScreen({ session, state }: { session: VaultSession; state: SessionState }) {
  const [creating, setCreating] = useState(false)
  const [password, setPassword] = useState("")
  const action = useAction()
  const view = state.asking ? "second" : state.status === "locked" ? "unlock" : creating ? "create" : "start"
  const passed = CHECKS.filter((c) => lastResults()[c.id]).length

  const type = (value: string) => {
    setPassword(value)
    action.setError("")
  }
  const go = (create: boolean) => {
    type("")
    setCreating(create)
  }
  const shared = { session, action, password, setPassword: type }

  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <Sky />
      <header className="page flex items-center gap-3 px-5 py-5 sm:px-10 sm:py-7">
        <Logo />
        <span className="flex-1 font-display text-xl text-white">Tsuzuku</span>
        <span className="sticker flex items-center gap-2 bg-card px-3 py-1 text-xs" title={t("checksPassed", { n: passed, total: CHECKS.length })}>
          {passed === CHECKS.length ? <ShieldCheck className="size-4 text-good" /> : <ShieldAlert className="size-4 text-warn" />}
          <span className="hidden sm:inline">{t("checksPassed", { n: passed, total: CHECKS.length })}</span>
          <span className="sm:hidden">
            {passed}/{CHECKS.length}
          </span>
        </span>
        <LangSwitch />
      </header>

      <div className="mx-auto grid w-full max-w-7xl flex-1 content-center items-center gap-8 px-5 pb-10 sm:px-10 lg:grid-cols-[1fr_27rem] lg:gap-14">
        <Glyph name="tsuzuku" className="rise mx-auto w-44 text-white [filter:drop-shadow(4px_5px_0_var(--shadow))] sm:w-64 lg:w-full lg:max-w-xl lg:[filter:drop-shadow(9px_11px_0_var(--shadow))]" />
          <section
            key={view}
            className="rise panel mx-auto w-full max-w-[27rem] rounded-2xl p-6 shadow-[8px_9px_0_var(--shadow)] sm:p-9"
          >
            {view === "start" && <Start {...shared} onCreate={() => go(true)} />}
            {view === "create" && <Create {...shared} onBack={() => go(false)} />}
            {view === "unlock" && <Unlock {...shared} state={state} onCreate={() => go(true)} />}
            {view === "second" && state.asking && (
              <>
                <button type="button" onClick={session.cancelSecond} className="mb-4 flex items-center gap-1.5 rounded text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                  <ArrowLeft className="size-4" /> {t("back")}
                </button>
                <Title>{t("secondTitle")}</Title>
                <p className="mt-3 mb-7 leading-relaxed text-muted-foreground">{t(state.asking === "app" ? "secondApp" : "secondPasskey")}</p>
                <ProofForm
                  method={state.asking}
                  action={action}
                  submitLabel={t("confirm")}
                  onProve={(proof) => session.prove(proof).then(resetAttempts, missed)}
                />
              </>
            )}
          </section>
      </div>
    </main>
  )
}

interface ViewProps {
  session: VaultSession
  action: Action
  password: string
  setPassword: (value: string) => void
}

const Title = ({ children }: { children: ReactNode }) => (
  <h1 className="text-[1.6rem] leading-[1.2] text-balance sm:text-[1.9rem]">{children}</h1>
)

const Primary = ({ className, ...props }: React.ComponentProps<typeof Button>) => (
  <Button size="lg" className={cn("h-13 w-full rounded-xl text-[0.95rem]", className)} {...props} />
)

function OpenButton({ session, action, label, variant, className }: Pick<ViewProps, "session" | "action"> & {
  label: string
  variant: "secondary" | "ghost"
  className?: string
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <Button
        type="button"
        size="lg"
        variant={variant}
        className={cn("h-13 w-full rounded-xl", className)}
        disabled={action.busy}
        onClick={() => (canUseDisk ? action.run(() => session.pick()) : input.current?.click())}
      >
        <FolderOpen /> {label}
      </Button>
      <input
        ref={input}
        type="file"
        hidden
        data-testid="open-file"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ""
          if (file) void action.run(() => session.openUploaded(file))
        }}
      />
    </>
  )
}

function Start({ session, action, onCreate }: ViewProps & { onCreate: () => void }) {
  return (
    <>
      <Title>
        {t("hero1")}
        <br />
        <DecryptText text={t("hero2")} className="text-primary" delay={350} />
      </Title>
      <p className="mt-4 leading-relaxed text-pretty text-muted-foreground">{t("heroText")}</p>
      <div className="stagger mt-8 space-y-3">
        <Primary onClick={onCreate}>
          <FilePlus2 /> {t("createVault")}
        </Primary>
        <OpenButton session={session} action={action} label={t("openExisting")} variant="secondary" />
        <ErrorText>{action.error}</ErrorText>
      </div>
      {!canUseDisk && (
        <p className="mt-5 flex gap-2 text-xs leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" />
          {t("manualNote")}
        </p>
      )}
    </>
  )
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

function Create({ session, action, password, setPassword, onBack }: ViewProps & { onBack: () => void }) {
  const [repeat, setRepeat] = useState("")
  const [sealing, setSealing] = useState<SealingState | null>(null)
  const open = useRef<() => void>(() => {})
  const rules: [boolean, string][] = [
    [password.length >= MASTER_MIN_LENGTH, t("ruleLength", { count: MASTER_MIN_LENGTH })],
    [strength(password).score >= 2, t("ruleStrong")],
    [!!password && password === repeat, t("ruleMatch")],
  ]
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const problem = masterProblem(password) ?? (password !== repeat ? t("errMismatch") : null)
    if (problem) return action.fail(problem)
    void action.run(async () => {
      try {
        let name = ""
        open.current = await session.create(password, async (step, fileName) => {
          name = fileName
          setSealing({ step, fileName })
          // Long enough to read each step.
          await pause(400)
        })
        setSealing({ step: "done", fileName: name })
      } catch (e) {
        setSealing(null)
        throw e
      }
    })
  }
  return (
    <>
      <button type="button" onClick={onBack} className="mb-4 flex items-center gap-1.5 rounded text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        <ArrowLeft className="size-4" /> {t("back")}
      </button>
      <Title>{t("chooseMaster")}</Title>
      <form onSubmit={submit} className="stagger mt-6 flex flex-col gap-4">
        <div className="space-y-2">
          <Label htmlFor="master">{t("masterPassword")}</Label>
          <PasswordInput id="master" autoFocus className="h-12 rounded-xl" value={password} onChange={(e) => setPassword(e.target.value)} />
          <StrengthMeter password={password} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="repeat">{t("repeat")}</Label>
          <PasswordInput
            id="repeat"
            className="h-12 rounded-xl"
            value={repeat}
            onChange={(e) => {
              setRepeat(e.target.value)
              action.setError("")
            }}
          />
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
          {rules.map(([ok, label]) => (
            <li key={label} className={cn("flex items-center gap-1.5 transition-colors", ok ? "text-good" : "text-muted-foreground")}>
              <span className={cn("grid size-4 place-items-center rounded-full border transition-colors", ok && "border-transparent bg-good/25")}>
                {ok && <Check className="draw size-2.5" strokeWidth={4} />}
              </span>
              {label}
            </li>
          ))}
        </ul>
        <p className="flex gap-2.5 rounded-xl bg-warn/10 px-3.5 py-3 text-sm leading-relaxed text-warn">
          <KeyRound className="mt-0.5 size-4 shrink-0" />
          {t("permanent")}
        </p>
        <ErrorText>{action.error}</ErrorText>
        <Primary disabled={action.busy}>
          {action.busy ? <Busy /> : <FilePlus2 />}
          {t(canUseDisk ? "createHere" : "createDownload")}
        </Primary>
      </form>
      {sealing && <SealingPortal {...sealing} onOpen={() => open.current()} />}
    </>
  )
}

function Unlock({ session, state, action, password, setPassword, onCreate }: ViewProps & { state: SessionState; onCreate: () => void }) {
  const [now, setNow] = useState(Date.now)
  const wait = secondsToWait(now)
  useEffect(() => {
    if (!wait) return
    const timer = setTimeout(() => setNow(Date.now()), 250)
    return () => clearTimeout(timer)
  }, [wait, now])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!password || secondsToWait()) return
    void action.run(async () => {
      try {
        await session.unlock(password).catch(missed)
        setPassword("")
        if (!session.getState().asking) resetAttempts()
      } finally {
        setNow(Date.now())
      }
    })
  }
  return (
    <>
      <Title>
        <DecryptText text={t("lockedTitle")} />
      </Title>
      <p className="mt-3 inline-flex max-w-full items-center gap-2 sticker bg-muted px-3 py-1 font-mono text-xs text-foreground/80">
        <LockKeyhole className="size-3.5 shrink-0 text-primary" />
        <span className="truncate">{state.fileName}</span>
      </p>
      <form className="stagger mt-7 flex flex-col gap-4" onSubmit={submit}>
        <div className="space-y-2">
          <Label htmlFor="unlock">{t("masterPassword")}</Label>
          <PasswordInput
            id="unlock"
            autoFocus
            className="h-13 rounded-xl"
            value={password}
            aria-invalid={!!action.error}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {state.dirty && <p className="text-sm leading-relaxed text-warn">{t("unsavedLocked")}</p>}
        <ErrorText>{action.error}</ErrorText>
        <Primary disabled={action.busy || !password || wait > 0}>
          {action.busy ? <Busy /> : <LockKeyholeOpen />}
          {wait ? t("waitSeconds", { n: wait }) : t("unlock")}
        </Primary>
      </form>
      {!state.dirty && (
        <div className="mt-4 grid grid-cols-2 gap-2 border-t pt-4">
          <OpenButton session={session} action={action} label={t("otherFile")} variant="ghost" className="h-11 px-2" />
          <Button
            variant="ghost"
            size="lg"
            className="h-11 rounded-xl px-2"
            disabled={action.busy}
            onClick={() => {
              void session.forget()
              onCreate()
            }}
          >
            <FilePlus2 /> {t("newVault")}
          </Button>
        </div>
      )}
    </>
  )
}
