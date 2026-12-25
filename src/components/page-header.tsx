import type { ReactNode } from "react"

export const PageHeader = ({ title, text, children }: { title: string; text?: ReactNode; children?: ReactNode }) => (
  <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pt-1 pb-1">
    <div className="min-w-0">
      <h1 className="text-2xl leading-tight sm:text-3xl">{title}</h1>
      {text && <p className="mt-1 truncate text-sm text-muted-foreground">{text}</p>}
    </div>
    {children}
  </header>
)
