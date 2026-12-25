import { useEffect, useState } from "react"
import { canAnimate } from "@/lib/motion"

const GLYPHS = "abcdefghikmnoprstuvxz0123456789#%&*+="
const scramble = (text: string, solved: number) =>
  Array.from(text, (c, i) => (i < solved || c === " " ? c : GLYPHS[(i * 7 + solved * 13 + c.charCodeAt(0)) % GLYPHS.length])).join("")

/** Text that decrypts itself from left to right, once. Screen readers get the finished text right away. */
export function DecryptText({ text, className, delay = 150 }: { text: string; className?: string; delay?: number }) {
  const [solved, setSolved] = useState(() => (canAnimate() ? 0 : text.length))
  useEffect(() => {
    if (!canAnimate()) return setSolved(text.length)
    let n = 0
    setSolved(0)
    let timer = setTimeout(function step() {
      setSolved(++n)
      if (n < text.length) timer = setTimeout(step, 38)
    }, delay)
    return () => clearTimeout(timer)
  }, [text, delay])
  const done = solved >= text.length
  return (
    <span className={className}>
      <span className={done ? undefined : "sr-only"}>{text}</span>
      {!done && <span aria-hidden="true">{scramble(text, solved)}</span>}
    </span>
  )
}
