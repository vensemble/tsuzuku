import { Check, Plus } from "lucide-react"
import { useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { t } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { TAG_COLORS, type Tag } from "@/lib/vault"

export const TagDot = ({ tag, className }: { tag: Tag; className?: string }) => (
  <span aria-hidden="true" className={cn("inline-block size-2.5 shrink-0 rounded-full", className)} style={{ background: TAG_COLORS[tag.color] }} />
)

export function TagChip({ tag }: { tag: Tag }) {
  return (
    <span className="pop inline-flex max-w-48 items-center gap-2 rounded-lg bg-input px-3 py-1.5 text-sm">
      <TagDot tag={tag} className="size-2" />
      <span className="truncate">{tag.name}</span>
    </span>
  )
}

/** Next color not used yet, so new tags are easy to tell apart. */
export const freeColor = (tags: Tag[]) => {
  const i = TAG_COLORS.findIndex((_, c) => !tags.some((tag) => tag.color === c))
  return i < 0 ? tags.length % TAG_COLORS.length : i
}
export const makeTag = (name: string, tags: Tag[]): Tag => ({ id: crypto.randomUUID(), name: name.trim().slice(0, 40), color: freeColor(tags) })
export const findTag = (name: string, tags: Tag[]) => tags.find((tag) => tag.name.toLowerCase() === name.trim().toLowerCase())

/** Toggles tags on an item and creates new ones in place. */
export function TagPicker({ tags, value, onChange, onCreate }: {
  tags: Tag[]
  value: string[]
  onChange: (ids: string[]) => void
  onCreate: (tag: Tag) => void
}) {
  const [name, setName] = useState("")
  const add = () => {
    if (!name.trim()) return
    const existing = findTag(name, tags)
    const tag = existing ?? makeTag(name, tags)
    if (!existing) onCreate(tag)
    if (!value.includes(tag.id)) onChange([...value, tag.id])
    setName("")
  }
  return (
    <div className="space-y-2.5">
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => {
            const on = value.includes(tag.id)
            const color = TAG_COLORS[tag.color]
            return (
              <button
                key={tag.id}
                type="button"
                aria-pressed={on}
                onClick={() => onChange(on ? value.filter((id) => id !== tag.id) : [...value, tag.id])}
                className={cn("flex max-w-full items-center gap-1.5 rounded-lg border border-transparent bg-input px-3 py-1.5 text-sm transition-[color,background-color,border-color,scale] duration-200 outline-none active:scale-95 focus-visible:ring-2 focus-visible:ring-ring", !on && "text-muted-foreground")}
                style={on ? { borderColor: color, background: `${color}2b` } : undefined}
              >
                {on ? <Check className="draw size-3.5" style={{ color }} /> : <TagDot tag={tag} className="size-2" />}
                <span className="truncate">{tag.name}</span>
              </button>
            )
          })}
        </div>
      )}
      <div className="flex gap-2">
        <Input
          value={name}
          maxLength={40}
          placeholder={t("newTag")}
          aria-label={t("newTag")}
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              add()
            }
          }}
        />
        <Button type="button" size="icon" variant="secondary" aria-label={`${t("add")}: ${t("newTag")}`} disabled={!name.trim()} onClick={add}>
          <Plus />
        </Button>
      </div>
    </div>
  )
}

export function TagDialog({ tag, isNew, onSave, onDelete, onClose }: {
  tag: Tag
  isNew: boolean
  onSave: (tag: Tag) => void
  onDelete: () => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState(tag)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (draft.name.trim()) onSave({ ...draft, name: draft.name.trim() })
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="rounded-2xl bg-popover sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t(isNew ? "newTag" : "editTag")}</DialogTitle>
          <DialogDescription>{t(isNew ? "tagsEmpty" : "tagDeleteNote")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="tag-name">{t("tagName")}</Label>
            <Input id="tag-name" autoFocus required maxLength={40} autoComplete="off" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </div>
          <div role="group" aria-label={t("tagColor")} className="flex justify-between">
            {TAG_COLORS.map((color, i) => (
              <button
                key={color}
                type="button"
                aria-label={`${t("tagColor")} ${i + 1}`}
                aria-pressed={draft.color === i}
                onClick={() => setDraft({ ...draft, color: i })}
                className="grid size-8 place-items-center rounded-full ring-offset-2 transition-transform duration-200 hover:scale-110 ring-offset-popover outline-none focus-visible:ring-2 focus-visible:ring-foreground aria-pressed:ring-2 aria-pressed:ring-foreground/70"
                style={{ background: color }}
              >
                {draft.color === i && <Check className="draw size-4 text-black/70" strokeWidth={3} />}
              </button>
            ))}
          </div>
          <DialogFooter className="sm:justify-between">
            {isNew ? (
              <span />
            ) : (
              <Button type="button" variant="ghost" className="text-destructive" onClick={onDelete}>
                {t("delete")}
              </Button>
            )}
            <Button type="submit">{t("save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
