import { Check, X } from "lucide-react"
import { Busy } from "@/components/busy"
import { t } from "@/lib/i18n"
import { cn } from "@/lib/utils"

/** One row per step: waiting, running, passed or failed. */
export function CheckList({ rows, className }: {
  rows: { id: string; label: string; state: "waiting" | "running" | "ok" | "failed" }[]
  className?: string
}) {
  return (
    <ul className={cn("stagger space-y-3", className)}>
      {rows.map(({ id, label, state }) => (
        <li key={id} className={cn("flex items-center gap-3 transition-colors duration-300", state === "waiting" && "text-muted-foreground/60")}>
          <span
            className={cn(
              "grid size-6 shrink-0 place-items-center rounded-full border transition-colors",
              state === "ok" && "border-transparent bg-good/20 text-good",
              state === "failed" && "border-transparent bg-destructive/25 text-destructive",
              state === "running" && "border-transparent text-primary",
            )}
          >
            {state === "running" && <Busy className="scale-75" />}
            {state === "ok" && <Check className="draw size-3.5" strokeWidth={3} />}
            {state === "failed" && <X className="pop size-3.5" strokeWidth={3} />}
          </span>
          {label}
          {state === "failed" && <span className="sr-only">{t("failed")}</span>}
        </li>
      ))}
    </ul>
  )
}
