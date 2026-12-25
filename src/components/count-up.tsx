import { useEffect, useRef, useState } from "react"
import { canAnimate } from "@/lib/motion"

/** Counts from the previous number to the new one. */
export function CountUp({ value, ms = 700 }: { value: number; ms?: number }) {
  const [shown, setShown] = useState(() => (canAnimate() ? 0 : value))
  const from = useRef(shown)
  useEffect(() => {
    const start = from.current
    if (start === value) return
    if (!canAnimate()) {
      from.current = value
      setShown(value)
      return
    }
    const began = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const p = Math.min(1, Math.max(0, now - began) / ms)
      from.current = Math.round(start + (value - start) * (1 - (1 - p) ** 3))
      setShown(from.current)
      if (p < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [value, ms])
  return <span aria-label={String(value)}>{shown}</span>
}
