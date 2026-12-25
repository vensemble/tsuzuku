import { RefreshCw, ShieldAlert, ShieldCheck } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { CheckList } from "@/components/check-list"
import { Gauge } from "@/components/gauge"
import { LangSwitch } from "@/components/lang-switch"
import { Sky } from "@/components/sky"
import { t } from "@/lib/i18n"
import { Button } from "@/components/ui/button"
import { CHECKS, runChecks, type Results } from "@/lib/checks"

export function SecurityCheck({ onDone }: { onDone: () => void }) {
  const [results, setResults] = useState<Results>({})
  const started = useRef(false)
  const count = Object.keys(results).length
  const passed = CHECKS.filter((c) => results[c.id]).length
  const failed = CHECKS.filter((c) => results[c.id] === false)
  const finished = count === CHECKS.length

  const run = useCallback(async () => {
    setResults({})
    const all = await runChecks(80, setResults)
    if (Object.values(all).every(Boolean)) setTimeout(onDone, 350)
  }, [onDone])

  useEffect(() => {
    if (started.current) return
    started.current = true
    void run()
  }, [run])

  return (
    <main
      className="relative isolate grid min-h-dvh place-items-center px-6 py-10"
    >
      <Sky />
      <LangSwitch className="absolute top-6 right-6 sm:right-10" />
      <div className="panel w-full max-w-md rounded-2xl p-7 shadow-[8px_9px_0_var(--shadow)] sm:p-9">
        <Gauge value={passed} />
        <h1 role="status" className="mt-8 flex items-center gap-3 text-2xl leading-tight">          {finished && failed.length ? (
            <ShieldAlert className="size-7 shrink-0 text-destructive" />
          ) : (
            <ShieldCheck key={String(finished)} className={finished ? "pop size-7 shrink-0 text-primary" : "size-7 shrink-0 text-muted-foreground"} />
          )}
                  {!finished ? t("checking") : failed.length ? t("checkFail") : t("checkOk")}
        </h1>
        <CheckList
          className="mt-7"
          rows={CHECKS.map((c, i) => ({
            id: c.id,
            label: t(c.label),
            state: c.id in results ? (results[c.id] ? "ok" : "failed") : i === count ? "running" : "waiting",
          }))}
        />
        {finished && failed.length > 0 && (
          <div className="mt-7 w-full space-y-3">
            {failed.map((c) => (
              <p key={c.id} className="rounded-xl bg-destructive/15 px-4 py-3 text-sm leading-relaxed text-destructive">
                {t(c.problem)}
              </p>
            ))}
            <Button className="w-full" onClick={run}>
              <RefreshCw /> {t("checkAgain")}
            </Button>
            <Button variant="ghost" className="w-full text-muted-foreground" onClick={onDone}>
              {t("continueAnyway")}
            </Button>
          </div>
        )}
      </div>
    </main>
  )
}
