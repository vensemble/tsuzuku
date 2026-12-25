import { flushSync } from "react-dom"
import { canAnimate } from "./motion"

const NAME = "cover"
const visible = (el: Element) => {
  const { top, bottom, width } = el.getBoundingClientRect()
  return width > 0 && bottom > 0 && top < innerHeight
}
const coverOf = (id: string, root: ParentNode | null | undefined) => [...(root?.querySelectorAll<HTMLElement>(`[data-cover="${CSS.escape(id)}"]`) ?? [])].find(visible)

/**
 * Runs an update that opens or closes a title, letting its cover travel between the two pages.
 * Where the browser can't do it, or motion is off, the page simply changes.
 */
export function morph(id: string, update: () => void) {
  if (!canAnimate() || !document.startViewTransition) return update()
  const pressed = document.activeElement?.closest("article, section, li")
  const from = coverOf(id, pressed) ?? coverOf(id, document)
  if (from) from.style.viewTransitionName = NAME
  let to: HTMLElement | undefined
  const run = document.startViewTransition(() => {
    flushSync(update)
    if (from) from.style.viewTransitionName = ""
    to = coverOf(id, document)
    if (to) to.style.viewTransitionName = NAME
  })
  run.ready.catch(() => {}) // Skipped by the next one: nothing to do.
  void run.finished.finally(() => {
    if (to) to.style.viewTransitionName = ""
  })
}
