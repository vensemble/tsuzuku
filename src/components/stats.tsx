import { BarChart3 } from "lucide-react"
import { useMemo } from "react"
import { CountUp } from "@/components/count-up"
import { Glow } from "@/components/cover"
import { PageHeader } from "@/components/page-header"
import { STATUS_ICONS, statusColor } from "@/components/status"
import { getLang, t } from "@/lib/i18n"
import { genreLabel, stats, STATUSES, statusLabel, TYPES, type Item, type VaultData } from "@/lib/vault"

export function Stats({ data }: { data: VaultData }) {
  const s = useMemo(() => stats(data.items), [data.items])
  // The page takes its colour from the title you rate highest.
  const favorite = useMemo(() => data.items.reduce<Item | null>((a, b) => (b.cover && (!a || b.score > a.score) ? b : a), null)?.cover ?? "", [data.items])
  const topGenre = s.genres[0]?.[1] ?? 1
  const topScore = Math.max(1, ...s.scores)
  const tiles = [
    ["statTitles", data.items.length],
    ["statEpisodes", s.episodes],
    ["statChapters", s.chapters],
  ] as const
  return (
    <div className="wrap page relative isolate space-y-8 pb-14">
      <Glow src={favorite} className="top-0" />
      <PageHeader title={t("stats")} text={t("statsText")} />
      {!data.items.length ? (
        <p className="rise panel p-10 text-center text-lg leading-relaxed text-muted-foreground">
          <BarChart3 className="mx-auto mb-4 size-8" /> {t("statsEmpty")}
        </p>
      ) : (
        <div className="stagger space-y-12">
          <dl className="stagger grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
            {tiles.map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse justify-end">
                <dt className="mt-2 text-lg text-muted-foreground">{t(label)}</dt>
                <dd className="font-display text-7xl leading-[0.85] font-bold tabular-nums sm:text-8xl"><CountUp value={value} /></dd>
              </div>
            ))}
            <div className="flex flex-col-reverse justify-end">
              <dt className="mt-2 text-lg text-muted-foreground">{t("statMean")}</dt>
              <dd className="font-display text-7xl leading-[0.85] font-bold tabular-nums sm:text-8xl">{s.mean ? s.mean.toLocaleString(getLang(), { maximumFractionDigits: 1, minimumFractionDigits: 1 }) : "\u2013"}</dd>
            </div>
          </dl>

          <section className="reveal panel p-5 sm:p-8">
            <h2 className="text-3xl leading-none">{t("byStatus")}</h2>
            <div className="mt-5 grid gap-8 md:grid-cols-2">
              {TYPES.map((type) => {
                const counts = s.byStatus[type]
                const total = counts.reduce((a, b) => a + b, 0)
                return (
                  <div key={type}>
                    <h3 className="mb-3 flex justify-between font-sans text-lg font-bold">
                      {t(type)} <span className="tabular-nums">{total}</span>
                    </h3>
                    <div aria-hidden="true" className="grow-x flex h-6 gap-0.5 overflow-hidden rounded-md">
                      {!total && <span className="flex-1 bg-muted" />}
                      {STATUSES.map((status, i) => counts[i] > 0 && <span key={status} title={`${t(statusLabel(type, status))}: ${counts[i]}`} style={{ flex: counts[i], background: statusColor(status) }} />)}
                    </div>
                    <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5">
                      {STATUSES.map((status, i) => {
                        const Icon = STATUS_ICONS[status]
                        return (
                          <li key={status} className="flex items-center gap-2">
                            <Icon className="size-4 shrink-0" style={{ color: statusColor(status) }} />
                            <span className="min-w-0 flex-1 leading-tight">{t(statusLabel(type, status))}</span>
                            <span className="font-bold tabular-nums">{counts[i]}</span>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )
              })}
            </div>
          </section>

          <div className="reveal grid gap-6 lg:grid-cols-2">
            <section className="reveal panel p-5 sm:p-8">
              <h2 className="text-3xl leading-none">{t("genres")}</h2>
              <ul className="mt-6 space-y-3">
                {s.genres.map(([genre, count]) => (
                  <li key={genre} className="grid grid-cols-[8.5rem_1fr_2rem] items-center gap-3">
                    <span className="truncate" title={genreLabel(genre)}>{genreLabel(genre)}</span>
                    <span className="h-4"><span className="grow-x block h-full rounded-r bg-watching" style={{ width: `${(count / topGenre) * 100}%` }} /></span>
                    <span className="text-right font-bold tabular-nums">{count}</span>
                  </li>
                ))}
                {!s.genres.length && <li className="text-muted-foreground">{"\u2013"}</li>}
              </ul>
            </section>
            <section className="panel flex flex-col p-5 sm:p-8">
              <h2 className="text-3xl leading-none">{t("scores")}</h2>
              <ol className="mt-5 grid min-h-52 flex-1 grid-cols-10 gap-1.5">
                {s.scores.map((count, i) => (
                  <li key={i} className="group flex flex-col text-center text-sm tabular-nums" aria-label={t("scoreBar", { n: i + 1, count })} title={t("scoreBar", { n: i + 1, count })}>
                    <span className="flex flex-1 flex-col justify-end border-b">
                      {count > 0 && <span className="mb-1 text-xs font-bold">{count}</span>}
                      <span className="grow-y mx-auto block w-full max-w-7 rounded-t bg-watching" style={{ height: `${(count / topScore) * 82}%` }} />
                    </span>
                    <span className="mt-1.5 text-muted-foreground">{i + 1}</span>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      )}
    </div>
  )
}
