import {
  ArrowLeft, Check, FilePlus2, FolderOpen, Info, KeyRound, LockKeyhole, LockKeyholeOpen, ShieldAlert,
  ShieldCheck,
} from "lucide-react"
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import { Busy } from "@/components/busy"
import { EntryShell } from "@/components/entry-shell"
import { PasswordInput, StrengthMeter } from "@/components/password-input"
import { ErrorText, ProofForm } from "@/components/proof-form"
import { SealingPortal, type SealingState } from "@/components/sealing"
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
    <EntryShell
      load
      status={
        <span className="flex h-10 items-center gap-2 rounded-lg bg-background/80 px-3 text-sm font-semibold" title={t("checksPassed", { n: passed, total: CHECKS.length })}>
          {passed === CHECKS.length ? <ShieldCheck className="size-5 text-good" /> : <ShieldAlert className="size-5 text-warn" />}
          <span className="hidden sm:inline">{t("checksPassed", { n: passed, total: CHECKS.length })}</span>
          <span className="sm:hidden">
            {passed}/{CHECKS.length}
          </span>
        </span>
      }
    >
      <section key={view} className="rise">
        {view === "start" && <Start {...shared} onCreate={() => go(true)} />}
        {view === "create" && <Create {...shared} onBack={() => go(false)} />}
        {view === "unlock" && <Unlock {...shared} state={state} onCreate={() => go(true)} />}
        {view === "second" && state.asking && (
          <>
            <Back onClick={session.cancelSecond} />
            <Title>{t("secondTitle")}</Title>
            <p className="mt-4 mb-7 text-lg leading-relaxed text-muted-foreground">{t(state.asking === "app" ? "secondApp" : "secondPasskey")}</p>
            <ProofForm method={state.asking} action={action} submitLabel={t("confirm")} onProve={(proof) => session.prove(proof).then(resetAttempts, missed)} />
          </>
        )}
      </section>
    </EntryShell>
  )
}

const Back = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} className="mb-5 flex items-center gap-1.5 rounded font-semibold text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
    <ArrowLeft className="size-4" /> {t("back")}
  </button>
)

interface ViewProps {
  session: VaultSession
  action: Action
  password: string
  setPassword: (value: string) => void
}

const Title = ({ children }: { children: ReactNode }) => (
  <h1 className="text-5xl leading-[0.93] text-balance sm:text-6xl">{children}</h1>
)

const Primary = ({ className, ...props }: React.ComponentProps<typeof Button>) => (
  <Button size="lg" className={cn("w-full", className)} {...props} />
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
        className={cn("w-full", className)}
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
      <h1 className="text-[clamp(3.75rem,7vw,6rem)] leading-[0.92] lg:w-max">
        {t("hero1")}
        <br />
        <span className="text-primary">{t("hero2")}</span>
      </h1>
      <p className="mt-6 text-lg leading-relaxed text-pretty text-foreground/85">{t("heroText")}</p>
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
      <Back onClick={onBack} />
      <Title>{t("chooseMaster")}</Title>
      <form onSubmit={submit} className="stagger mt-6 flex flex-col gap-4">
        <div className="space-y-2">
          <Label htmlFor="master">{t("masterPassword")}</Label>
          <PasswordInput id="master" autoFocus className="h-12" value={password} onChange={(e) => setPassword(e.target.value)} />
          <StrengthMeter password={password} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="repeat">{t("repeat")}</Label>
          <PasswordInput
            id="repeat"
            className="h-12"
            value={repeat}
            onChange={(e) => {
              setRepeat(e.target.value)
              action.setError("")
            }}
          />
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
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
      <Title>{t("lockedTitle")}</Title>
      <p className="mt-3 flex max-w-full items-center gap-2 text-muted-foreground">
        <LockKeyhole className="size-4 shrink-0" />
        <span className="truncate">{state.fileName}</span>
      </p>
      <form className="stagger mt-7 flex flex-col gap-4" onSubmit={submit}>
        <div className="space-y-2">
          <Label htmlFor="unlock">{t("masterPassword")}</Label>
          <PasswordInput
            id="unlock"
            autoFocus
            className="h-12"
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
          <OpenButton session={session} action={action} label={t("otherFile")} variant="ghost" className="h-11 px-2 text-[0.95rem]" />
          <Button
            variant="ghost"
            size="lg"
            className="h-11 px-2 text-[0.95rem]"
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
