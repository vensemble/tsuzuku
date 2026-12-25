import { Bookmark, CircleCheck, CirclePlay, CircleX, type LucideIcon } from "lucide-react"
import { t } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { STATUSES, statusLabel, type Item, type ItemType, type Status } from "@/lib/vault"

export const STATUS_ICONS: Record<Status, LucideIcon> = { watching: CirclePlay, planned: Bookmark, completed: CircleCheck, dropped: CircleX }
export const statusColor = (status: Status) => `var(--${status})`

export function StatusBadge({ item, className }: { item: Pick<Item, "type" | "status">; className?: string }) {
  const Icon = STATUS_ICONS[item.status]
  return (
    <span className={cn("sticker inline-flex items-center gap-1.5 bg-card px-2.5 py-0.5 text-xs", className)}>
      <Icon className="size-3.5" style={{ color: statusColor(item.status) }} /> {t(statusLabel(item.type, item.status))}
    </span>
  )
}

export function StatusPicker({ type, value, onChange }: { type: ItemType; value: Status; onChange: (status: Status) => void }) {
  return (
    <div role="group" aria-label={t("status")} className="grid grid-cols-2 gap-2">
      {STATUSES.map((status) => {
        const Icon = STATUS_ICONS[status]
        const on = value === status
        return (
          <button
            key={status}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(status)}
            className={cn(
              "flex items-center gap-2 rounded-lg border-2 px-3 py-2 text-left text-sm transition-[background-color,border-color,scale] duration-200 outline-none active:scale-97 focus-visible:ring-2 focus-visible:ring-ring",
              on ? "border-ink bg-accent font-bold text-accent-foreground" : "border-border hover:border-ink",
            )}
          >
            <Icon className="size-4 shrink-0" style={on ? undefined : { color: statusColor(status) }} />
            <span className="min-w-0 leading-tight">{t(statusLabel(type, status))}</span>
          </button>
        )
      })}
    </div>
  )
}

export function ProgressBar({ item, className }: { item: Item; className?: string }) {
  const part = item.total ? item.progress / item.total : item.progress ? 0.5 : 0
  return (
    <span className={cn("block h-2 overflow-hidden rounded-full border border-ink bg-muted", className)}>
      <span className={cn("block h-full origin-left transition-transform duration-500 ease-out", !item.total && "opacity-50")} style={{ background: statusColor(item.status), transform: `scaleX(${part})` }} />
    </span>
  )
}
