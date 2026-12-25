import { useLayoutEffect, useRef } from "react"

/** Line under the current item of the nav it sits in. It glides when the page changes. */
export function NavPill() {
  const pill = useRef<HTMLSpanElement>(null)
  // Runs after every render: the current item or the language may have changed.
  useLayoutEffect(() => {
    const el = pill.current!
    const place = () => {
      const target = el.parentElement!.querySelector<HTMLElement>("[aria-current=page]")
      if (target) {
        el.style.transform = `translateX(${target.offsetLeft}px)`
        el.style.width = `${target.offsetWidth}px`
        // Appear in place the first time; glide from then on.
        if (!el.dataset.ready) requestAnimationFrame(() => (el.dataset.ready = "1"))
      }
      el.style.opacity = target ? "1" : "0"
    }
    place()
    const observer = new ResizeObserver(place) // Fonts and window size change the widths.
    observer.observe(el.parentElement!)
    return () => observer.disconnect()
  })
  return (
    <span ref={pill} aria-hidden="true" className="nav-pill pointer-events-none absolute bottom-0 left-0 px-3">
      <span className="block h-[3px] rounded-full bg-primary" />
    </span>
  )
}
