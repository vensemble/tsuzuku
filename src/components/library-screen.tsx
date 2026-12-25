import {
  ArrowDownUp, BarChart3, BookOpen, Check, Clapperboard, Compass, Download, Heart, House, LockKeyhole, Pencil, Plus, RefreshCw, Search,
  Settings as Cog, Trash2, TriangleAlert, type LucideIcon,
} from "lucide-react"
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { Glow } from "@/components/cover"
import { Discover } from "@/components/discover"
import { EntryDialog } from "@/components/entry-dialog"
import { Wordmark } from "@/components/logo"
import { NavPill } from "@/components/nav-pill"
import { Overview } from "@/components/overview"
import { Petals } from "@/components/petals"
import { PosterGrid } from "@/components/poster-grid"
import { SearchDialog } from "@/components/search-dialog"
import { Settings } from "@/components/settings"
import { Stats } from "@/components/stats"
import { statusColor } from "@/components/status"
import { makeTag, TagDialog, TagDot } from "@/components/tags"
import { TitlePage } from "@/components/title-page"
import { Button } from "@/components/ui/button"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { useAutoLock } from "@/hooks/use-auto-lock"
import { fetchTitle, type Media } from "@/lib/anilist"
import { clearClipboardNow } from "@/lib/clipboard"
import { isAbort } from "@/lib/file"
import { getLang, t, type Key } from "@/lib/i18n"
import { morph } from "@/lib/morph"
import type { SessionState, VaultSession } from "@/lib/session"
import { titleOf, useTitles } from "@/lib/titles"
import { cn } from "@/lib/utils"
import {
  matches, newItem, recordChange, STATUSES, statusLabel, TRASH_DAYS, withProgress, type Item, type ItemType, type Status, type Tag, type VaultData,
} from "@/lib/vault"

type View = "home" | ItemType | "favorite" | "trash" | "discover" | "stats" | "settings" | `tag:${string}`

const NAV: { id: View; label: Key; icon: LucideIcon; small?: boolean }[] = [
  { id: "home", label: "overview", icon: House },
  { id: "anime", label: "anime", icon: Clapperboard },
  { id: "manga", label: "manga", icon: BookOpen },
  { id: "favorite", label: "favorites", icon: Heart },
  { id: "discover", label: "discover", icon: Compass },
  { id: "stats", label: "stats", icon: BarChart3 },
  { id: "trash", label: "trash", icon: Trash2, small: true },
  { id: "settings", label: "settings", icon: Cog, small: true },
]
/** Pages that are not a list of titles. */
const PAGES = new Set<View>(["home", "discover", "stats", "settings"])
const TABS: View[] = ["home", "anime", "manga", "discover", "settings"]
const EMPTY: Partial<Record<View, Key>> = { anime: "emptyAnime", manga: "emptyManga", favorite: "emptyFavorites", trash: "emptyTrash" }

const SORTS = { updatedAt: "sortUpdated", title: "sortName", score: "sortScore", rating: "sortRating", createdAt: "sortCreated" } as const satisfies Record<string, Key>
type Sort = keyof typeof SORTS

const tagOf = (view: View) => (view.startsWith("tag:") ? view.slice(4) : null)
const isType = (view: View): view is ItemType => view === "anime" || view === "manga"
function inView(item: Item, view: View) {
  const tag = tagOf(view)
  if (tag) return item.tags.includes(tag)
  return view === "trash" || (view === "favorite" ? item.favorite : item.type === view)
}

export default function LibraryScreen({ session, state, data }: { session: VaultSession; state: SessionState; data: VaultData }) {
  const [view, setView] = useState<View>("home")
  const [status, setStatus] = useState<Status | "all">("all")
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState<Sort>("updatedAt")
  const [selected, setSelected] = useState<string | null>(null)
  const [searching, setSearching] = useState<ItemType | null>(null)
  const [editing, setEditing] = useState<{ item: Item; isNew: boolean } | null>(null)
  const [tagEdit, setTagEdit] = useState<{ tag: Tag; isNew: boolean } | null>(null)
  const [burst, setBurst] = useState(0)
  const search = useRef<HTMLInputElement>(null)
  const show = useCallback((id: string) => morph(id, () => setSelected(id)), [])

  const lock = useCallback(() => {
    void clearClipboardNow()
    toast.dismiss() // Their Undo buttons hold unlocked titles.
    void session.lock()
  }, [session])
  useAutoLock(data.settings.autoLockMinutes, data.settings.lockOnHide, lock)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyK") {
        e.preventDefault()
        setView((v) => (PAGES.has(v) ? "anime" : v))
        setSelected(null)
        search.current?.focus() // Already on a list: no letter typed next is lost.
        requestAnimationFrame(() => search.current?.focus())
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const inTrash = view === "trash"
  const source = inTrash ? data.trash : data.items
  const lang = getLang()
  const names = useTitles()
  const inList = useMemo(() => (PAGES.has(view) ? [] : source.filter((i) => inView(i, view))), [source, view])
  const sorted = useMemo(() => {
    const { compare } = new Intl.Collator(lang, { numeric: true })
    return [...inList].sort((a, b) => (sort === "title" ? 0 : b[sort] - a[sort]) || compare(titleOf(a), titleOf(b)))
  }, [inList, lang, names, sort])
  const typed = useDeferredValue(query)
  const items = useMemo(() => sorted.filter((i) => (status === "all" || i.status === status) && matches(i, typed, data.tags)), [sorted, status, typed, data.tags, names])
  const statusCounts = useMemo(() => new Map(STATUSES.map((s) => [s, inList.filter((i) => i.status === s).length])), [inList])
  const known = useMemo(() => new Set(data.items.filter((i) => i.sourceId).map((i) => `${i.type}${i.sourceId}`)), [data.items])
  const current = selected ? source.find((i) => i.id === selected) : undefined
  const viewTag = tagOf(view)
  const viewName = data.tags.find((tag) => tag.id === viewTag)?.name ?? t(NAV.find((n) => n.id === view)?.label ?? "tags")

  const put = useCallback(
    (item: Item) =>
      session.mutate((d) => ({
        ...d,
        items: d.items.some((i) => i.id === item.id) ? d.items.map((i) => (i.id === item.id ? item : i)) : [...d.items, item],
      })),
    [session],
  )
  /** Steps the counter from the newest saved value, so quick clicks all count. */
  const step = useCallback(
    (id: string, by: number) => {
      const item = session.getState().data?.items.find((i) => i.id === id)
      if (!item) return
      const next = recordChange(item, withProgress(item, item.progress + by))
      put(next)
      if (next.status === "completed" && item.status !== "completed") {
        toast.success(t("finished", { title: titleOf(item) }))
        setBurst((n) => n + 1)
      }
    },
    [put, session],
  )
  const plus = useCallback((item: Item) => step(item.id, 1), [step])
  const recover = ({ deletedAt: _, ...item }: Item) =>
    session.mutate((d) => ({ ...d, items: [...d.items.filter((i) => i.id !== item.id), item], trash: d.trash.filter((i) => i.id !== item.id) }))
  const toTrash = (item: Item) => {
    session.mutate((d) => ({ ...d, items: d.items.filter((i) => i.id !== item.id), trash: [{ ...item, deletedAt: Date.now() }, ...d.trash.filter((i) => i.id !== item.id)] }))
    setSelected(null)
    toast(t("movedToTrash"), { action: { label: t("undo"), onClick: () => recover(item) } })
  }
  const erase = (item: Item) => {
    session.mutate((d) => ({ ...d, trash: d.trash.filter((i) => i.id !== item.id) }))
    setSelected(null)
  }
  const refresh = async (item: Item) => {
    try {
      const { type: _, title: __, ...details } = await fetchTitle(item.type, item.sourceId)
      const latest = session.getState().data?.items.find((i) => i.id === item.id)
      if (!latest || !details.sourceId) return
      // A total you typed in yourself stays when AniList has none.
      put({ ...latest, ...details, total: details.total || latest.total })
      toast.success(t("refreshed"))
    } catch (e) {
      toast.error((e as Error).message)
    }
  }
  const open = (next: View, only: Status | "all" = "all") => {
    setView(next)
    setStatus(only)
    setSelected(null)
    setQuery("")
  }
  const tagIds = viewTag ? [viewTag] : []
  const pick = (media: Media) => {
    setSearching(null)
    const mine = data.items.find((i) => i.sourceId === media.sourceId && i.type === media.type)
    if (mine) {
      if (inTrash) setView(mine.type)
      setSelected(mine.id)
    } else setEditing({ item: newItem(media.type, { ...media, tags: tagIds }), isNew: true })
  }
  const newTag = () => setTagEdit({ tag: makeTag("", data.tags), isNew: true })
  const addType = isType(view) ? view : "anime"

  /** Pages that open with artwork let it run under the header until they are scrolled. */
  const overArt = !!current || view === "home" || view === "discover"
  const header = useRef<HTMLElement>(null)
  useEffect(() => void (header.current!.dataset.solid = String(!overArt)), [overArt, view, selected])

  return (
    <div
      className="arrive relative flex h-dvh flex-col overflow-hidden"
      onScrollCapture={(e) => {
        if (overArt && (e.target as HTMLElement).tagName === "MAIN") header.current!.dataset.solid = String((e.target as HTMLElement).scrollTop > 40)
      }}
    >
      <header ref={header} data-theme="night" className="site-header group/header absolute inset-x-0 top-0 z-30 text-foreground">
        <div aria-hidden="true" className="absolute inset-0 bg-background/97 opacity-0 shadow-lg shadow-black/20 transition-opacity duration-300 group-data-[solid=true]/header:opacity-100" />
        <div className="wrap relative flex h-16 items-center gap-5 xl:gap-8">
          <button onClick={() => open("home")} aria-label="Tsuzuku" className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Wordmark />
          </button>
          <nav aria-label="Main" className="relative hidden h-full flex-1 items-stretch lg:flex">
            <NavPill />
            {NAV.map(({ id, label, icon: Icon, small }) => (
              <button
                key={id}
                onClick={() => open(id)}
                aria-current={view === id ? "page" : undefined}
                aria-label={small ? t(label) : undefined}
                title={small ? t(label) : undefined}
                className={cn(
                  "flex items-center px-3 font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                  id === "trash" && "ml-auto",
                  view === id ? "text-foreground" : "text-foreground/75 hover:text-foreground",
                )}
              >
                {small ? <Icon className="size-5" /> : t(label)}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 lg:ml-0">
            <SaveStatus state={state} />
            {!inTrash && PAGES.has(view) && (
              <Button className="hidden lg:inline-flex" aria-label={t("addTitle")} title={t("addTitle")} onClick={() => setSearching(addType)}>
                <Plus /> <span className="max-xl:hidden">{t("addTitle")}</span>
              </Button>
            )}
            <Button size="icon" variant="ghost" aria-label={t("lock")} title={t("lock")} onClick={lock}>
              <LockKeyhole className="size-5" />
            </Button>
          </div>
        </div>
      </header>

      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <SaveBanner session={session} state={state} />
        {current ? (
          <main key={current.id} className="flex-1 overflow-y-auto">
            <TitlePage
              item={current}
              tags={data.tags}
              onBack={() => morph(current.id, () => setSelected(null))}
              onEdit={() => setEditing({ item: current, isNew: false })}
              onChange={(next) => put(recordChange(current, next))}
              onProgress={(by) => step(current.id, by)}
              onRefresh={() => refresh(current)}
              onDelete={() => (inTrash ? erase(current) : toTrash(current))}
              onRecover={() => {
                recover(current)
                setSelected(null)
                toast.success(t("restored"))
              }}
              onRestoreVersion={(was) => {
                put(recordChange(current, { ...current, ...was }))
                toast.success(t("restored"))
              }}
            />
          </main>
        ) : PAGES.has(view) ? (
          <main key={view} className={cn("flex-1 overflow-y-auto", !overArt && "mt-16")}>
            {view === "home" && <Overview data={data} known={known} onPick={pick} onOpen={show} onView={open} onAdd={() => setSearching("anime")} onPlus={plus} onNewTag={newTag} />}
            {view === "discover" && <Discover known={known} onPick={pick} />}
            {view === "stats" && <Stats data={data} />}
            {view === "settings" && <Settings session={session} state={state} data={data} />}
          </main>
        ) : (
          <main className="relative isolate flex min-h-0 flex-1 flex-col pt-16">
            <Glow src={items[0]?.cover ?? ""} className="top-0" />
            <div key={view} className="page wrap flex flex-wrap items-end gap-x-3 gap-y-4 pt-6 lg:pt-10">
              <h1 className="mr-auto min-w-0 truncate pb-0.5 text-5xl leading-[0.95] sm:text-6xl">{viewName}</h1>
              {viewTag && (
                <Button size="icon" variant="ghost" aria-label={t("editTag")} title={t("editTag")} onClick={() => setTagEdit({ tag: data.tags.find((x) => x.id === viewTag)!, isNew: false })}>
                  <Pencil />
                </Button>
              )}
              <div className="flex w-full gap-2 sm:w-auto">
                <div className="relative flex-1 sm:w-72">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input ref={search} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchHint")} aria-label={t("search")} className="h-10 pl-10" />
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="icon" variant="secondary" aria-label={t("sortBy")} title={t("sortBy")}>
                      <ArrowDownUp />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-48">
                    <DropdownMenuLabel className="text-xs text-muted-foreground">{t("sortBy")}</DropdownMenuLabel>
                    <DropdownMenuRadioGroup value={sort} onValueChange={(v) => setSort(v as Sort)}>
                      {Object.entries(SORTS).map(([id, label]) => (
                        <DropdownMenuRadioItem key={id} value={id}>
                          {t(label)}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
                {!inTrash && (
                  <Button onClick={() => setSearching(addType)} aria-label={t(isType(view) ? (view === "anime" ? "addAnime" : "addManga") : "addTitle")}>
                    <Plus /> <span className="hidden lg:inline">{t(isType(view) ? (view === "anime" ? "addAnime" : "addManga") : "addTitle")}</span>
                  </Button>
                )}
              </div>
            </div>
            {inTrash ? (
              data.trash.length > 0 && (
                <div className="wrap flex items-center gap-3 py-5 text-muted-foreground">
                  <span className="flex-1">{t("trashNote", { n: TRASH_DAYS })}</span>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button size="sm" variant="secondary">{t("emptyTrashNow")}</Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="rounded-2xl bg-popover">
                      <AlertDialogHeader>
                        <AlertDialogTitle>{t("emptyTrashNow")}</AlertDialogTitle>
                        <AlertDialogDescription>{t("deleteForeverText")}</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                        <AlertDialogAction variant="destructive" onClick={() => session.mutate((d) => ({ ...d, trash: [] }))}>
                          {t("deleteForever")}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              )
            ) : (
              <div className="mt-5 mb-6 shrink-0">
                <div className="border-b">
                  <div role="group" aria-label={t("status")} className="wrap -mb-px flex gap-7 overflow-x-auto [scrollbar-width:none]">
                    {(["all", ...STATUSES] as const).map((s) => {
                      const on = status === s
                      return (
                        <button
                          key={s}
                          aria-pressed={on}
                          onClick={() => setStatus(s)}
                          className={cn("relative flex shrink-0 items-center gap-2 py-3 font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset", on ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
                        >
                          {s === "all" ? t("allStatuses") : t(isType(view) ? statusLabel(view, s) : s === "watching" ? "sWatching" : s === "planned" ? "sPlanned" : s)}
                          <span className="text-sm font-normal tabular-nums">{s === "all" ? inList.length : statusCounts.get(s)}</span>
                          <span aria-hidden="true" className={cn("absolute inset-x-0 bottom-0 h-[3px] origin-left rounded-full transition-transform duration-300 ease-out", !on && "scale-x-0")} style={{ background: s === "all" ? "var(--primary)" : statusColor(s) }} />
                        </button>
                      )
                    })}
                  </div>
                </div>
                {data.tags.length > 0 && (
                  <div role="group" aria-label={t("tags")} className="wrap flex gap-2 overflow-x-auto pt-4 [scrollbar-width:none]">
                    {data.tags.map((tag) => (
                      <button
                        key={tag.id}
                        aria-pressed={viewTag === tag.id}
                        onClick={() => open(viewTag === tag.id ? "anime" : `tag:${tag.id}`)}
                        className={cn("flex max-w-52 shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring", viewTag === tag.id ? "bg-foreground text-background" : "bg-secondary hover:bg-foreground/18")}
                      >
                        <TagDot tag={tag} /> <span className="truncate">{tag.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <PosterGrid items={items} fresh={`${view} ${status} ${sort} ${typed}`} onOpen={show} onPlus={inTrash ? undefined : plus}>
              <div className="rise py-10">
                <p className="max-w-lg font-display text-4xl leading-none font-bold text-muted-foreground">{query || (status !== "all" && inList.length) ? t("nothingFound") : t(EMPTY[view] ?? "emptyTag")}</p>
                {!query && !inTrash && view !== "favorite" && (
                  <Button size="lg" className="mt-6" onClick={() => setSearching(addType)}>
                    <Plus /> {t(isType(view) ? (view === "anime" ? "addAnime" : "addManga") : "addTitle")}
                  </Button>
                )}
              </div>
            </PosterGrid>
          </main>
        )}
      </div>

      <nav aria-label="Main" className="site-tabs relative flex border-t bg-card px-2 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] lg:hidden">
        {TABS.map((id) => {
          const { icon: Icon, label } = NAV.find((n) => n.id === id)!
          const active = view === id
          return (
            <button key={id} onClick={() => open(id)} aria-current={active ? "page" : undefined} className={cn("flex min-w-0 flex-1 flex-col items-center gap-1 py-1 text-xs", active ? "font-semibold" : "text-muted-foreground")}>
              <Icon className={cn("size-6 transition-colors duration-300", active && "text-primary")} />
              <span className="max-w-full truncate">{t(id === "home" ? "tabHome" : label)}</span>
            </button>
          )
        })}
      </nav>

      <Petals burst={burst} />
      {searching && (
        <SearchDialog
          type={searching}
          known={known}
          onPick={pick}
          onManual={(type, title) => {
            setSearching(null)
            setEditing({ item: newItem(type, { title, tags: tagIds }), isNew: true })
          }}
          onClose={() => setSearching(null)}
        />
      )}
      {editing && (
        <EntryDialog
          {...editing}
          tags={data.tags}
          onClose={() => setEditing(null)}
          onSave={(item, newTags) => {
            if (newTags.length) session.mutate((d) => ({ ...d, tags: [...d.tags, ...newTags] }))
            put(editing.isNew ? item : recordChange(editing.item, item))
            setEditing(null)
            if (!editing.isNew) return
            toast.success(t("added", { title: titleOf(item) }))
            // Discover is for browsing: stay there. Elsewhere the new title opens.
            if (view === "discover") return
            if (!PAGES.has(view) && !inView(item, view)) setView(item.type)
            setSelected(item.id)
          }}
        />
      )}
      {tagEdit && (
        <TagDialog
          {...tagEdit}
          onClose={() => setTagEdit(null)}
          onSave={(tag) => {
            session.mutate((d) => ({ ...d, tags: tagEdit.isNew ? [...d.tags, tag] : d.tags.map((x) => (x.id === tag.id ? tag : x)) }))
            setTagEdit(null)
          }}
          onDelete={() => {
            const { id } = tagEdit.tag
            const without = (i: Item) => (i.tags.includes(id) ? { ...i, tags: i.tags.filter((x) => x !== id) } : i)
            session.mutate((d) => ({ ...d, tags: d.tags.filter((x) => x.id !== id), items: d.items.map(without), trash: d.trash.map(without) }))
            if (viewTag === id) open("home")
            setTagEdit(null)
          }}
        />
      )}
    </div>
  )
}

function SaveStatus({ state }: { state: SessionState }) {
  const text = state.problem || (state.manual && state.dirty) ? t("notSaved") : state.dirty ? t("saving") : t("savedToFile")
  return (
    <span key={text} role="status" title={state.fileName} className={cn("unblur flex items-center gap-1.5 text-sm", state.dirty ? "text-warn" : "text-foreground/75")}>
      {state.dirty ? <RefreshCw className="size-4" /> : <Check className="draw size-4 text-good" />}
      <span className="max-xl:sr-only">{text}</span>
    </span>
  )
}

const PROBLEMS = { conflict: "probConflict", permission: "probPermission", missing: "probMissing", toobig: "probTooBig", unknown: "probUnknown" } as const

function SaveBanner({ session, state }: { session: VaultSession; state: SessionState }) {
  const run = async (fn: () => Promise<void>) => {
    try {
      await fn()
    } catch (e) {
      if (!isAbort(e)) toast.error(t("errSave"))
    }
  }
  if (!state.problem && !(state.manual && state.dirty)) return null
  return (
    <div role="alert" className="rise absolute inset-x-3 bottom-3 z-20 mx-auto flex max-w-4xl flex-wrap items-center gap-3 rounded-xl border bg-popover px-4 py-3 shadow-2xl shadow-black/50">
      <TriangleAlert className="size-5 shrink-0 text-warn" />
      <span className="min-w-52 flex-1">
        {t(state.problem ? PROBLEMS[state.problem] : "probManual")}
      </span>
      {!state.problem && (
        <Button size="sm" onClick={() => run(() => session.downloadCopy())}>
          <Download /> {t("downloadVault")}
        </Button>
      )}
      {state.problem === "conflict" && (
        <>
          <Button size="sm" variant="secondary" onClick={() => run(() => session.reloadFromDisk())}>
            {t("useFile")}
          </Button>
          <Button size="sm" onClick={() => run(() => session.save(true))}>
            {t("keepMine")}
          </Button>
        </>
      )}
      {state.problem && state.problem !== "conflict" && (
        <>
          <Button size="sm" variant="secondary" onClick={() => run(() => session.moveTo())}>
            {t("saveElsewhere")}
          </Button>
          <Button size="sm" onClick={() => run(() => session.retry())}>
            {t("retry")}
          </Button>
        </>
      )}
    </div>
  )
}
