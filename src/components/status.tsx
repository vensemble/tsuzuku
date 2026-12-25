import { Bookmark, CircleCheck, CirclePlay, CircleX, type LucideIcon } from "lucide-react"
import { t } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { STATUSES, statusLabel, type Item, type ItemType, type Status } from "@/lib/vault"

export const STATUS_ICONS: Record<Status, LucideIcon> = { watching: CirclePlay, planned: Bookmark, completed: CircleCheck, dropped: CircleX }
export const statusColor = (status: Status) => `var(--${status})`

export function StatusBadge({ item, className }: { item: Pick<Item, "type" | "status">; className?: string }) {
  const Icon = STATUS_ICONS[item.status]
  return (
    <span data-status={item.status} className={cn("inline-flex items-center gap-1.5 font-semibold", className)}>
      <Icon className="size-4.5" style={{ color: statusColor(item.status) }} /> {t(statusLabel(item.type, item.status))}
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
              "flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-left leading-tight transition-[background-color,color,box-shadow] duration-200 outline-none focus-visible:ring-2 focus-visible:ring-ring",
              on ? "bg-foreground/12 font-semibold inset-ring-2 inset-ring-current" : "bg-input text-foreground/80 hover:bg-foreground/12 hover:text-foreground",
            )}
          >
            <Icon className="size-4.5 shrink-0" style={{ color: statusColor(status) }} />
            <span className="min-w-0">{t(statusLabel(type, status))}</span>
          </button>
        )
      })}
    </div>
  )
}

/** How much of the title is behind you. */
export function ProgressBar({ item, className }: { item: Item; className?: string }) {
  if (!item.total) return null // Without a known end there is no share to draw.
  return (
    <span className={cn("block h-1.5 overflow-hidden rounded-full bg-foreground/20", className)}>
      <span className={"block h-full origin-left rounded-full transition-transform duration-600 ease-out"} style={{ background: statusColor(item.status), transform: `scaleX(${item.progress / item.total})` }} />
    </span>
  )
}
