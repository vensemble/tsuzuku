import type { ReactNode } from "react"

export const PageHeader = ({ title, text, children }: { title: string; text?: ReactNode; children?: ReactNode }) => (
  <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pt-8 pb-2 lg:pt-12">
    <div className="min-w-0">
      <h1 className="text-5xl leading-[0.95] sm:text-6xl">{title}</h1>
      {text && <p className="mt-2 truncate text-muted-foreground">{text}</p>}
    </div>
    {children}
  </header>
)

export const SectionTitle = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="mb-4 flex items-end justify-between gap-4">
    <h2 className="text-3xl leading-none sm:text-[2.1rem]">{children}</h2>
    {action}
  </div>
)

export const MoreLink = ({ children, onClick }: { children: ReactNode; onClick: () => void }) => (
  <button onClick={onClick} className="rounded text-sm font-semibold text-muted-foreground underline-offset-4 transition-colors outline-none hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring">
    {children}
  </button>
)
