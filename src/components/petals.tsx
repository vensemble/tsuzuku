import { useEffect, useState } from "react"
import { canAnimate } from "@/lib/motion"

const COUNT = 26
const LIFE = 4200

/** A single, short fall of petals when a title is finished. */
export function Petals({ burst }: { burst: number }) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (!burst || !canAnimate()) return
    setShown(burst)
    const timer = setTimeout(() => setShown(0), LIFE)
    return () => clearTimeout(timer)
  }, [burst])
  if (!shown) return null
  return (
    <div key={shown} aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {Array.from({ length: COUNT }, (_, i) => {
        const size = 12 + ((i * 7) % 13)
        return (
          <svg
            key={i}
            viewBox="0 0 20 20"
            width={size}
            className="petal absolute -top-8"
            style={{ left: `${(i * 37 + 11) % 100}%`, "--sway": `${i % 2 ? 70 : -60}px`, animationDelay: `${(i * 53) % 900}ms`, animationDuration: `${2300 + ((i * 97) % 900)}ms` } as React.CSSProperties}
          >
            <path transform={`rotate(${(i * 47) % 360} 10 10)`} fill={["#ffb7c8", "#ff8fa8", "#ffd9e0"][i % 3]} d="M10 1c5 4 7 9 4 15l-4-2-4 2C3 10 5 5 10 1z" />
          </svg>
        )
      })}
    </div>
  )
}
