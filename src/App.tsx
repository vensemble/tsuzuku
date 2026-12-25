import { lazy, Suspense, useCallback, useEffect, useState, useSyncExternalStore } from "react"
import { Toaster } from "sonner"
import { ErrorBoundary } from "@/components/error-boundary"
import { LockScreen } from "@/components/lock-screen"
import { SecurityCheck } from "@/components/security-check"
import { useLang } from "@/lib/i18n"
import { loadTitles, useTitles } from "@/lib/titles"
import { useNight } from "@/lib/motion"
import { VaultSession } from "@/lib/session"

// Most of the app is only needed after unlocking. It loads while the entry checks run.
const loadLibrary = () => import("@/components/library-screen")
const LibraryScreen = lazy(loadLibrary)

export default function App() {
  const night = useNight()
  const lang = useLang() // Re-render everything when the language changes.
  useTitles()
  useEffect(() => {
    if (lang === "uk") void loadTitles()
  }, [lang])
  const [session] = useState(() => new VaultSession())
  const [checked, setChecked] = useState(false)
  const state = useSyncExternalStore(session.subscribe, session.getState)
  const finishCheck = useCallback(() => setChecked(true), [])

  useEffect(() => {
    void session.init()
    void loadLibrary()
  }, [session])

  useEffect(() => {
    if (!state.dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [state.dirty])

  return (
    <>
      <ErrorBoundary onCrash={() => void session.lock()}>
          {!checked || state.status === "loading" ? (
            <SecurityCheck onDone={finishCheck} />
          ) : state.status === "unlocked" && state.data ? (
            <Suspense fallback={<div className="h-dvh" />}>
              <LibraryScreen session={session} state={state} data={state.data} />
            </Suspense>
          ) : (
            <LockScreen session={session} state={state} />
          )}
      </ErrorBoundary>
        <Toaster
          theme={night ? "dark" : "light"}
          position="bottom-right"
          mobileOffset={{ bottom: 84 }}
          toastOptions={{
            style: { fontFamily: "inherit", background: "var(--popover)", border: "1px solid var(--line)", boxShadow: "0 18px 44px -12px #0009", color: "var(--foreground)", borderRadius: "0.8rem" },
          }}
        />
    </>
  )
}
