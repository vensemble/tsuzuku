import { ChevronDown, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getLang, t, type Key } from "@/lib/i18n"
import { statusLabel, TRACKED, type Change, type Item } from "@/lib/vault"

/** Earlier values of the title. Restoring one is itself a change, so nothing gets lost on the way. */
export function ItemHistory({ item, onRestore }: { item: Item; onRestore?: (was: Change["was"]) => void }) {
  if (!item.history.length) return null
  const LABELS: Record<(typeof TRACKED)[number], Key> = { title: "title", status: "status", progress: item.type === "anime" ? "episodes" : "chapters", score: "myScore", notes: "notes" }
  return (
    <details className="group panel">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-2xl px-5 py-5 sm:px-6 outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex-1 font-display text-2xl leading-none font-bold">{t("history")}</span>
        <span className="text-sm text-muted-foreground tabular-nums">{item.history.length}</span>
        <ChevronDown className="size-4 text-muted-foreground transition-transform duration-300 group-open:-scale-y-100" />
      </summary>
      <ol className="divide-y border-t px-5">
        {item.history.map((change, i) => (
          <li key={`${change.at}-${i}`} className="flex items-center gap-2 py-3">
            <div className="min-w-0 flex-1">
              <div className="text-xs text-muted-foreground">{new Date(change.at).toLocaleString(getLang(), { dateStyle: "medium", timeStyle: "short" })}</div>
              {TRACKED.filter((f) => f in change.was).map((f) => (
                <div key={f} className="mt-0.5 line-clamp-3 text-sm break-words">
                  {t(LABELS[f])}: <span className="font-bold">{f === "status" ? t(statusLabel(item.type, change.was.status!)) : change.was[f] || "\u2013"}</span>
                </div>
              ))}
            </div>
            {onRestore && (
              <Button size="icon" variant="ghost" aria-label={t("historyRestore")} title={t("historyRestore")} onClick={() => onRestore(change.was)}>
                <RotateCcw />
              </Button>
            )}
          </li>
        ))}
      </ol>
    </details>
  )
}
