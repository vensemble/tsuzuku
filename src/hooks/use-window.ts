import { useEffect, useState } from "react"

/** Renders only the rows on screen (plus a few around them), so lists of thousands stay instant. */
export function useWindow(box: HTMLElement | null, count: number, rowHeight: number) {
  const [range, setRange] = useState({ first: 0, size: 20 })
  useEffect(() => {
    if (!box) return
    const measure = () => {
      const first = Math.max(0, Math.floor(box.scrollTop / rowHeight) - 6)
      const size = Math.ceil(box.clientHeight / rowHeight) + 12
      setRange((r) => (r.first === first && r.size === size ? r : { first, size }))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    box.addEventListener("scroll", measure, { passive: true })
    return () => {
      observer.disconnect()
      box.removeEventListener("scroll", measure)
    }
  }, [box, rowHeight])
  const first = Math.min(range.first, Math.max(0, count - range.size))
  const last = Math.min(count, first + range.size)
  return { first, last, before: first * rowHeight, after: (count - last) * rowHeight }
}
