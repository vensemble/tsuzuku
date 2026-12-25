import type { ReactNode } from "react"
import { LangSwitch } from "@/components/lang-switch"
import { Wordmark } from "@/components/logo"
import { Wall } from "@/components/wall"

/** Frame of every screen before the library: words on the left, artwork on the right. */
export function EntryShell({ load, status, children }: { load: boolean; status?: ReactNode; children: ReactNode }) {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <Wall load={load} />
      <header className="wrap flex items-center gap-4 py-6 lg:py-8">
        <span className="flex-1">
          <Wordmark />
        </span>
        {status}
        <LangSwitch className="bg-background/80" />
      </header>
      <div className="wrap flex flex-1 items-end pb-10 lg:items-center lg:pb-24">
        <div className="w-full max-w-[27rem]">{children}</div>
      </div>
    </main>
  )
}

/** Thin bar in five parts. */
export const Steps = ({ value, max = 5 }: { value: number; max?: number }) => (
  <div aria-hidden="true" className="flex gap-1.5">
    {Array.from({ length: max }, (_, i) => (
      <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-foreground/15">
        <span className={`block h-full origin-left rounded-full bg-primary transition-transform duration-400 ease-out ${i >= value ? "scale-x-0" : ""}`} />
      </span>
    ))}
  </div>
)
