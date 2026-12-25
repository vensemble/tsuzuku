import { toast } from "sonner"
import { t } from "./i18n"

const CLEAR_AFTER = 30_000
let timer: ReturnType<typeof setTimeout> | undefined
let pending = false

async function clear() {
  clearTimeout(timer)
  if (!pending) return
  try {
    await navigator.clipboard.writeText("")
    pending = false
  } catch {
    // Browsers block clipboard access without focus: clear it once the tab is active again.
    window.addEventListener("focus", () => void clear(), { once: true })
  }
}

export const clearClipboardNow = clear

export async function copy(value: string, label: string, autoClear: boolean): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value)
  } catch {
    toast.error(t("errClipboard"))
    return false
  }
  clearTimeout(timer)
  pending = autoClear
  if (autoClear) timer = setTimeout(() => void clear(), CLEAR_AFTER)
  toast.success(t("copied", { label }), { description: autoClear ? t("clipboardNote") : undefined })
  return true
}
