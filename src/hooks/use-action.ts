import { useState } from "react"
import { isAbort } from "@/lib/file"
import { t } from "@/lib/i18n"

/** Shared wrapper for async actions: busy state and error text. Cancelling a system dialog is not an error. */
export function useAction(onFail: () => void = () => {}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const fail = (message: string) => {
    setError(message)
    onFail()
  }
  const run = async (fn: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setError("")
    try {
      await fn()
    } catch (e) {
      if (!isAbort(e)) fail(e instanceof Error && e.message ? e.message : t("errGeneric"))
    }
    setBusy(false)
  }
  return { busy, error, setError, fail, run }
}
export type Action = ReturnType<typeof useAction>
