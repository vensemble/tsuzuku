import { Star } from "lucide-react"
import { useState, type FormEvent } from "react"
import { Cover } from "@/components/cover"
import { StatusPicker } from "@/components/status"
import { TagPicker } from "@/components/tags"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { t } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { formatLabel, MAX_COUNT, withProgress, withStatus, type Item, type Tag } from "@/lib/vault"

/** One to ten. Choosing the current score again clears it. */
export function ScorePicker({ value, onChange }: { value: number; onChange: (score: number) => void }) {
  return (
    <div role="group" aria-label={t("myScore")} className="flex">
      {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
        <button key={n} type="button" aria-label={`${t("myScore")}: ${n}`} aria-pressed={value === n} onClick={() => onChange(value === n ? 0 : n)} className="flex-1 rounded py-1 transition-[scale] duration-200 outline-none hover:scale-120 focus-visible:ring-2 focus-visible:ring-ring">
          <Star className={cn("mx-auto size-5 transition-colors sm:size-6", n <= value ? "fill-sun text-ink" : "text-muted-foreground/50")} />
        </button>
      ))}
    </div>
  )
}

export function EntryDialog({ item, isNew, tags, onSave, onClose }: {
  item: Item
  isNew: boolean
  tags: Tag[]
  onSave: (item: Item, newTags: Tag[]) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState(item)
  const [newTags, setNewTags] = useState<Tag[]>([])
  const set = (patch: Partial<Item>) => setDraft((d) => ({ ...d, ...patch }))
  const number = (value: string) => Math.min(MAX_COUNT, Math.max(0, Math.trunc(Number(value)) || 0))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const progress = draft.total ? Math.min(draft.progress, draft.total) : draft.progress
    const next = { ...draft, progress, title: draft.title.trim() || t("untitled") }
    onSave(next, newTags.filter((tag) => next.tags.includes(tag.id)))
  }
  const byHand = !draft.sourceId
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto rounded-2xl bg-card sm:max-w-lg" onInteractOutside={(e) => draft !== item && e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{t(isNew ? "addTitle" : "editTitle")}</DialogTitle>
          <DialogDescription className="sr-only">{draft.title || t(draft.type)}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="stagger space-y-5">
          {!byHand && (
            <div className="flex gap-4">
              <Cover src={draft.cover} title={draft.title} className="w-24 shrink-0 self-start rounded-lg border-2 border-ink" />
              <div className="min-w-0">
                <p className="text-lg leading-tight font-bold">{draft.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{[formatLabel(draft), draft.year || null].filter(Boolean).join(" \u00b7 ")}</p>
                <p className="mt-2 line-clamp-4 text-sm leading-relaxed">{draft.synopsis}</p>
              </div>
            </div>
          )}
          {(byHand || !isNew) && (
            <div className="space-y-2">
              <Label htmlFor="f-title">{t("title")}</Label>
              <Input id="f-title" required autoFocus={byHand} maxLength={300} autoComplete="off" value={draft.title} onChange={(e) => set({ title: e.target.value })} />
            </div>
          )}
          <StatusPicker type={draft.type} value={draft.status} onChange={(status) => setDraft((d) => withStatus(d, status))} />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="f-progress">{t(draft.type === "anime" ? "episodes" : "chapters")}</Label>
              <Input id="f-progress" type="number" inputMode="numeric" min={0} max={draft.total || MAX_COUNT} value={draft.progress || ""} placeholder="0" onChange={(e) => setDraft((d) => withProgress(d, number(e.target.value)))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="f-total">{t("outOf")}</Label>
              <Input id="f-total" type="number" inputMode="numeric" min={0} max={MAX_COUNT} value={draft.total || ""} placeholder="?" onChange={(e) => set({ total: number(e.target.value) })} />
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-sm font-medium">
              {t("myScore")} <span className="text-muted-foreground tabular-nums">{draft.score || t("noScore")}</span>
            </div>
            <ScorePicker value={draft.score} onChange={(score) => set({ score })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="f-notes">{t("notes")}</Label>
            <Textarea id="f-notes" rows={2} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} />
          </div>
          <div className="space-y-2">
            <div className="text-sm font-medium">{t("tags")}</div>
            <TagPicker tags={[...tags, ...newTags]} value={draft.tags} onChange={(ids) => set({ tags: ids })} onCreate={(tag) => setNewTags((list) => [...list, tag])} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button type="submit">{t(isNew ? "add" : "save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
