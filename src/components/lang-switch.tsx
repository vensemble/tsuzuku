import { toast } from "sonner"
import { getLang, LANGUAGES, setLang, t, type Lang } from "@/lib/i18n"
import { cn } from "@/lib/utils"

const SHORT: Record<Lang, string> = { en: "EN", uk: "UA" }

export function LangSwitch({ className }: { className?: string }) {
  return (
    <div role="group" aria-label={t("language")} className={cn("relative flex rounded-lg bg-secondary p-1 text-sm font-semibold", className)}>
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 w-10 rounded-md bg-foreground transition-transform duration-300 ease-out"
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
            "relative w-10 rounded-md py-1 text-center transition-colors duration-300 outline-none focus-visible:ring-2 focus-visible:ring-ring",
            getLang() === id ? "text-background" : "text-foreground/75 hover:text-foreground",
          )}
        >
          {SHORT[id]}
        </button>
      ))}
    </div>
  )
}
