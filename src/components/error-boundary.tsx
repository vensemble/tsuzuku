import { TriangleAlert } from "lucide-react"
import { Component, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { t } from "@/lib/i18n"

/** Turns a crash into a readable screen. The error itself is not shown or logged: it could quote vault data. */
export class ErrorBoundary extends Component<{ onCrash: () => void; children: ReactNode }, { crashed: boolean }> {
  state = { crashed: false }
  static getDerivedStateFromError = () => ({ crashed: true })
  componentDidCatch() {
    this.props.onCrash()
  }
  render() {
    if (!this.state.crashed) return this.props.children
    return (
      <main role="alert" className="grid min-h-dvh place-items-center p-6 text-center">
        <div className="max-w-sm">
          <TriangleAlert className="mx-auto size-8 text-warn" />
          <h1 className="mt-4 text-xl font-semibold">{t("errCrash")}</h1>
          <p className="mt-2 mb-6 leading-relaxed text-muted-foreground">{t("errCrashText")}</p>
          <Button onClick={() => location.reload()}>{t("reload")}</Button>
        </div>
      </main>
    )
  }
}
