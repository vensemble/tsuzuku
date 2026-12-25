import {
  ArrowDownUp, BarChart3, BookOpen, Check, Clapperboard, Compass, Download, Heart, House, LockKeyhole, Pencil, Plus, RefreshCw, Search,
  Settings as Cog, Trash2, TriangleAlert, type LucideIcon,
} from "lucide-react"
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { Discover } from "@/components/discover"
import { EntryDialog } from "@/components/entry-dialog"
import { Logo } from "@/components/logo"
import { NavPill } from "@/components/nav-pill"
import { Overview } from "@/components/overview"
import { PosterGrid } from "@/components/poster-grid"
import { SearchDialog } from "@/components/search-dialog"
import { Settings } from "@/components/settings"
import { Stats } from "@/components/stats"
import { STATUS_ICONS, statusColor } from "@/components/status"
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
import type { SessionState, VaultSession } from "@/lib/session"
import { cn } from "@/lib/utils"
import {
  matches, newItem, recordChange, STATUSES, statusLabel, TRASH_DAYS, withProgress, type Item, type ItemType, type Status, type Tag, type VaultData,
} from "@/lib/vault"

type View = "home" | ItemType | "favorite" | "trash" | "discover" | "stats" | "settings" | `tag:${string}`

const NAV: { id: View; label: Key; icon: LucideIcon }[] = [
  { id: "home", label: "overview", icon: House },
  { id: "anime", label: "anime", icon: Clapperboard },
  { id: "manga", label: "manga", icon: BookOpen },
  { id: "favorite", label: "favorites", icon: Heart },
  { id: "discover", label: "discover", icon: Compass },
  { id: "stats", label: "stats", icon: BarChart3 },
  { id: "trash", label: "trash", icon: Trash2 },
  { id: "settings", label: "settings", icon: Cog },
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
  const search = useRef<HTMLInputElement>(null)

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
  const inList = useMemo(() => (PAGES.has(view) ? [] : source.filter((i) => inView(i, view))), [source, view])
  const sorted = useMemo(() => {
    const { compare } = new Intl.Collator(lang, { numeric: true })
    return [...inList].sort((a, b) => (sort === "title" ? 0 : b[sort] - a[sort]) || compare(a.title, b.title))
  }, [inList, lang, sort])
  const typed = useDeferredValue(query)
  const items = useMemo(() => sorted.filter((i) => (status === "all" || i.status === status) && matches(i, typed, data.tags)), [sorted, status, typed, data.tags])
  const statusCounts = useMemo(() => new Map(STATUSES.map((s) => [s, inList.filter((i) => i.status === s).length])), [inList])
  const counts = useMemo(() => {
    const n = new Map<View, number>()
    const bump = (id: View) => n.set(id, (n.get(id) ?? 0) + 1)
    for (const i of data.items) {
      bump(i.type)
      if (i.favorite) bump("favorite")
      for (const tag of i.tags) bump(`tag:${tag}`)
    }
    n.set("trash", data.trash.length)
    return n
  }, [data.items, data.trash])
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
      if (next.status === "completed" && item.status !== "completed") toast.success(t("finished", { title: item.title }))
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

  const navButton = (id: View, label: string, icon: React.ReactNode) => (
    <button
      key={id}
      onClick={() => open(id)}
      aria-current={view === id ? "page" : undefined}
      className={cn(
        "group relative flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
        view === id ? "font-bold text-accent-foreground" : "hover:text-primary",
      )}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {!PAGES.has(id) && (
        <span key={counts.get(id) ?? 0} className="pop text-xs tabular-nums opacity-70">
          {counts.get(id) ?? 0}
        </span>
      )}
    </button>
  )

  return (
    <div className="arrive paper flex h-dvh flex-col overflow-hidden md:flex-row">
      <header className="flex items-center gap-3 border-b-2 border-ink bg-card px-4 py-2.5 md:hidden">
        <Logo className="size-9" />
        <span className="flex-1 font-display text-lg">Tsuzuku</span>
        <Button size="icon" variant="ghost" aria-label={t("lockVault")} onClick={lock}>
          <LockKeyhole />
        </Button>
      </header>
      <aside className="from-left hidden w-60 shrink-0 flex-col border-r-2 border-ink bg-card p-4 md:flex">
        <div className="flex items-center gap-3 px-1 pt-1 pb-6">
          <Logo />
          <span className="font-display text-xl">Tsuzuku</span>
        </div>
        <nav aria-label="Main" className="relative -mx-1 min-h-0 flex-1 space-y-0.5 overflow-y-auto px-1">
          <NavPill />
          {NAV.map(({ id, label, icon: Icon }) => navButton(id, t(label), <Icon className="size-4.5 transition-[scale] duration-300 group-hover:scale-115" />))}
          <div className="flex items-center pt-5 pr-1 pb-1 pl-3 text-xs text-muted-foreground">
            <span className="flex-1">{t("tags")}</span>
            <Button size="icon-xs" variant="ghost" aria-label={t("newTag")} onClick={newTag}>
              <Plus />
            </Button>
          </div>
          {data.tags.map((tag) => navButton(`tag:${tag.id}`, tag.name, <TagDot tag={tag} className="mx-1" />))}
        </nav>
        <div className="mt-4 space-y-3 border-t-2 border-border pt-4">
          <SaveStatus state={state} />
          <Button variant="secondary" className="w-full" onClick={lock}>
            <LockKeyhole /> {t("lock")}
          </Button>
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <SaveBanner session={session} state={state} />
        {current ? (
          <main key={current.id} className="flex-1 overflow-y-auto">
            <TitlePage
              item={current}
              tags={data.tags}
              onBack={() => setSelected(null)}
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
          <main key={view} className="flex-1 overflow-y-auto">
            {view === "home" && <Overview data={data} onOpen={setSelected} onView={open} onAdd={() => setSearching("anime")} onPlus={plus} onNewTag={newTag} />}
            {view === "discover" && <Discover known={known} onPick={pick} />}
            {view === "stats" && <Stats data={data} />}
            {view === "settings" && <Settings session={session} state={state} data={data} />}
          </main>
        ) : (
          <main className="flex min-h-0 flex-1 flex-col">
            <div key={view} className="page flex flex-wrap items-center gap-3 px-4 pt-4 sm:px-6 sm:pt-6">
              <h1 className="mr-auto min-w-0 truncate text-2xl sm:text-3xl">{viewName}</h1>
              {viewTag && (
                <Button size="icon" variant="ghost" aria-label={t("editTag")} title={t("editTag")} onClick={() => setTagEdit({ tag: data.tags.find((x) => x.id === viewTag)!, isNew: false })}>
                  <Pencil />
                </Button>
              )}
              <div className="flex w-full gap-2 sm:w-auto">
                <div className="relative flex-1 sm:w-56">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input ref={search} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchHint")} aria-label={t("search")} className="pl-9" />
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
                <div className="flex items-center gap-3 px-4 py-4 text-sm text-muted-foreground sm:px-6">
                  <span className="flex-1">{t("trashNote", { n: TRASH_DAYS })}</span>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button size="sm" variant="secondary">{t("emptyTrashNow")}</Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="rounded-2xl bg-card">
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
              <div role="group" aria-label={t("status")} className="flex shrink-0 gap-2 overflow-x-auto px-4 py-4 [scrollbar-width:none] sm:px-6">
                {(["all", ...STATUSES] as const).map((s) => {
                  const Icon = s === "all" ? null : STATUS_ICONS[s]
                  const on = status === s
                  return (
                    <button
                      key={s}
                      aria-pressed={on}
                      onClick={() => setStatus(s)}
                      className={cn("sticker flex shrink-0 items-center gap-2 px-3.5 py-1 text-sm transition-[background-color,color,scale] duration-200 outline-none active:scale-95 focus-visible:ring-2 focus-visible:ring-ring", on ? "bg-accent text-accent-foreground" : "bg-card hover:bg-muted")}
                    >
                      {Icon && s !== "all" && <Icon className="size-4" style={on ? undefined : { color: statusColor(s) }} />}
                      {s === "all" ? t("allStatuses") : t(isType(view) ? statusLabel(view, s) : s === "watching" ? "sWatching" : s === "planned" ? "sPlanned" : s)}
                      <span className="text-xs tabular-nums opacity-70">{s === "all" ? inList.length : statusCounts.get(s)}</span>
                    </button>
                  )
                })}
              </div>
            )}
            <PosterGrid items={items} fresh={`${view} ${status} ${sort} ${typed}`} onOpen={setSelected} onPlus={inTrash ? undefined : plus}>
              <div className="rise mx-auto max-w-sm py-16 text-center">
                <p className="font-display text-xl">{query || (status !== "all" && inList.length) ? t("nothingFound") : t(EMPTY[view] ?? "emptyTag")}</p>
                {!query && !inTrash && view !== "favorite" && (
                  <Button className="mt-5" onClick={() => setSearching(addType)}>
                    <Plus /> {t(isType(view) ? (view === "anime" ? "addAnime" : "addManga") : "addTitle")}
                  </Button>
                )}
              </div>
            </PosterGrid>
          </main>
        )}
      </div>

      <nav aria-label="Main" className="relative flex border-t-2 border-ink bg-card px-2 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] md:hidden">
        {TABS.map((id) => {
          const { icon: Icon, label } = NAV.find((n) => n.id === id)!
          const active = view === id
          return (
            <button key={id} onClick={() => open(id)} aria-current={active ? "page" : undefined} className={cn("flex min-w-0 flex-1 flex-col items-center gap-0.5 py-1 text-[11px]", active ? "font-bold" : "text-muted-foreground")}>
              <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors duration-300", active && "bg-accent text-accent-foreground")}>
                <Icon className="size-5" />
              </span>
              <span className="max-w-full truncate">{t(id === "home" ? "tabHome" : label)}</span>
            </button>
          )
        })}
      </nav>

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
            toast.success(t("added", { title: item.title }))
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
    <div className="text-xs" role="status">
      <div className="truncate font-mono" title={state.fileName}>
        {state.fileName}
      </div>
      <div key={text} className={cn("unblur mt-1 flex items-center gap-1.5", state.dirty ? "text-warn" : "text-muted-foreground")}>
        {state.dirty ? <RefreshCw className="size-3" /> : <Check className="draw text-good size-3" />}
        {text}
      </div>
    </div>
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
    <div role="alert" className="rise bg-warn/10 text-warn flex flex-wrap items-center gap-3 border-b-2 border-ink px-4 py-3 text-sm">
      <TriangleAlert className="size-4 shrink-0" />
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
