import { RefreshCw } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { CheckList } from "@/components/check-list"
import { EntryShell, Steps } from "@/components/entry-shell"
import { Button } from "@/components/ui/button"
import { CHECKS, runChecks, type Results } from "@/lib/checks"
import { t } from "@/lib/i18n"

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
    <EntryShell load={false}>
      <h1 role="status" className="text-5xl leading-[0.95] sm:text-6xl">
        {!finished ? t("checking") : failed.length ? t("checkFail") : t("checkOk")}
      </h1>
      <div className="mt-6">
        <Steps value={passed} />
      </div>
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
            <p key={c.id} className="rounded-xl bg-destructive/15 px-4 py-3 leading-relaxed text-destructive">
              {t(c.problem)}
            </p>
          ))}
          <Button size="lg" className="w-full" onClick={run}>
            <RefreshCw /> {t("checkAgain")}
          </Button>
          <Button variant="ghost" className="w-full text-muted-foreground" onClick={onDone}>
            {t("continueAnyway")}
          </Button>
        </div>
      )}
    </EntryShell>
  )
}
