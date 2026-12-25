import { useLayoutEffect, useRef } from "react"

/** Highlight that glides to the current item of the nav it sits in. */
export function NavPill() {
  const pill = useRef<HTMLSpanElement>(null)
  // Runs after every render: the current item, the tags or the language may have changed.
  useLayoutEffect(() => {
    const el = pill.current!
    const target = el.parentElement!.querySelector<HTMLElement>("[aria-current=page]")
    const next = target ? `translateY(${target.offsetTop}px)` : ""
    if (target) el.style.height = `${target.offsetHeight}px`
    if (el.style.transform !== next && next) {
      el.style.transform = next
      // Appear in place the first time; glide from then on.
      if (!el.dataset.ready) requestAnimationFrame(() => (el.dataset.ready = "1"))
    }
    el.style.opacity = target ? "1" : "0"
  })
  return <span ref={pill} aria-hidden="true" className="nav-pill pointer-events-none absolute inset-x-0 top-0 rounded-lg border-2 border-ink bg-accent" />
}
