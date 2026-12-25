import { toast } from "sonner"
import { getLang, LANGUAGES, setLang, t, type Lang } from "@/lib/i18n"
import { cn } from "@/lib/utils"

const SHORT: Record<Lang, string> = { en: "EN", uk: "UA" }

export function LangSwitch({ className }: { className?: string }) {
  return (
    <div role="group" aria-label={t("language")} className={cn("relative flex rounded-full border-2 border-ink bg-card p-0.5 text-xs font-bold", className)}>
      <span
        aria-hidden="true"
        className="absolute inset-y-0.5 left-0.5 w-9 rounded-full bg-foreground transition-transform duration-300 ease-out"
        style={{ transform: `translateX(${Object.keys(LANGUAGES).indexOf(getLang()) * 100}%)` }}
      />
      {(Object.keys(LANGUAGES) as Lang[]).map((id) => (
        <button
          key={id}
          type="button"
          lang={id}
          title={LANGUAGES[id]}
          aria-label={LANGUAGES[id]}
          aria-pressed={getLang() === id}
          onClick={() => {
            toast.dismiss() // Open messages are still in the previous language.
            setLang(id)
          }}
          className={cn(
            "relative w-9 rounded-full py-1 text-center transition-colors duration-300 outline-none focus-visible:ring-2 focus-visible:ring-ring",
            getLang() === id ? "text-background" : "text-foreground/70 hover:text-foreground",
          )}
        >
          {SHORT[id]}
        </button>
      ))}
    </div>
  )
}
