import { Check, Plus, RefreshCw, Star } from "lucide-react"
import { useCallback, useEffect, useState } from "react"
import { Cover } from "@/components/cover"
import { PageHeader } from "@/components/page-header"
import { ErrorText } from "@/components/proof-form"
import { TypeSwitch } from "@/components/search-dialog"
import { Button } from "@/components/ui/button"
import { discover, type Media } from "@/lib/anilist"
import { t } from "@/lib/i18n"
import type { ItemType } from "@/lib/vault"

const SHELVES = ["trending", "popular", "top"] as const

export function Discover({ known, onPick }: { known: Set<string>; onPick: (media: Media) => void }) {
  const [type, setType] = useState<ItemType>("anime")
  const [state, setState] = useState<{ type: ItemType; shelves?: Awaited<ReturnType<typeof discover>>; error?: string } | null>(null)
  const load = useCallback(() => {
    let current = true
    setState(null)
    discover(type).then(
      (shelves) => current && setState({ type, shelves }),
      (e: Error) => current && setState({ type, error: e.message }),
    )
    return () => void (current = false)
  }, [type])
  useEffect(load, [load])
  const shelves = state?.type === type ? state.shelves : undefined
  return (
    <div className="page mx-auto max-w-7xl space-y-7 p-4 sm:p-6">
      <PageHeader title={t("discover")} text={t("discoverText")}>
        <TypeSwitch value={type} onChange={setType} />
      </PageHeader>
      {state?.error ? (
        <div className="max-w-md space-y-4">
          <ErrorText>{state.error}</ErrorText>
          <Button variant="secondary" onClick={load}>
            <RefreshCw /> {t("retry")}
          </Button>
        </div>
      ) : (
        SHELVES.map((shelf) => (
          <section key={shelf} aria-busy={!shelves}>
            <h2 className="mb-3 text-xl">{t(shelf)}</h2>
            <ul className="stagger -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pt-1 pb-4 sm:-mx-6 sm:scroll-px-6 sm:px-6">
              {(shelves?.[shelf] ?? Array.from({ length: 8 }, () => null)).map((media, i) => (
                <li key={media?.sourceId ?? i} className="w-36 shrink-0 snap-start sm:w-40">
                  {media ? <Tile media={media} have={known.has(`${media.type}${media.sourceId}`)} onPick={onPick} /> : <span className="tone block aspect-[2/3] rounded-lg border-2 border-border bg-muted" />}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}

function Tile({ media, have, onPick }: { media: Media; have: boolean; onPick: (media: Media) => void }) {
  return (
    <button onClick={() => onPick(media)} className="group block w-full rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring">
      <span className="lift relative block overflow-hidden rounded-lg border-2 border-ink shadow-[3px_4px_0_var(--shadow)]">
        <Cover src={media.cover} title={media.title} />
        <span className={`absolute top-2 right-2 grid size-8 place-items-center rounded-full border-2 border-ink ${have ? "bg-card text-good" : "bg-primary text-primary-foreground"}`}>
          {have ? <Check className="size-4" strokeWidth={3} aria-label={t("inLibrary")} /> : <Plus className="size-4" strokeWidth={3} aria-label={t("add")} />}
        </span>
        {media.rating > 0 && (
          <span className="absolute right-0 bottom-0 flex items-center gap-1 rounded-tl-lg border-t-2 border-l-2 border-ink bg-card px-2 py-0.5 text-sm font-bold">
            <Star className="size-3 fill-sun" aria-label={t("community")} /> {(media.rating / 10).toFixed(1)}
          </span>
        )}
      </span>
      <span className="mt-2.5 line-clamp-2 text-sm leading-5 font-bold">{media.title}</span>
    </button>
  )
}
