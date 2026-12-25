import "./lib/trusted-types"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import App from "./App"
import { t } from "./lib/i18n"
import "./index.css"

const root = document.getElementById("root")!
// Clickjacking protection: refuse to run inside a frame.
if (window.top !== window.self) root.textContent = t("framed")
else
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
