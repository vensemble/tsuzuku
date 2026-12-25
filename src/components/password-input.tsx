import { Eye, EyeOff } from "lucide-react"
import { useState, type ComponentProps } from "react"
import { t } from "@/lib/i18n"
import { Input } from "@/components/ui/input"
import { STRENGTH_LABELS, strength } from "@/lib/password"
import { cn } from "@/lib/utils"

export function PasswordInput({ className, ...props }: ComponentProps<"input">) {
  const [shown, setShown] = useState(false)
  return (
    <div className="relative">
      <Input
        {...props}
        type={shown ? "text" : "password"}
        autoComplete="off"
        spellCheck={false}
        className={cn("pr-11 font-mono", className)}
      />
      <button
        type="button"
        onClick={() => setShown(!shown)}
        aria-label={shown ? t("hidePassword") : t("showPassword")}
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md outline-none focus-visible:ring-2"
      >
        {shown ? <EyeOff className="pop size-4" /> : <Eye className="pop size-4" />}
      </button>
    </div>
  )
}

const COLORS = ["bg-destructive", "bg-destructive", "bg-warn", "bg-good", "bg-good"]

export function StrengthMeter({ password }: { password: string }) {
  const { score } = strength(password)
  return (
    <div className="flex items-center gap-3">
      <div className="flex flex-1 gap-1" aria-hidden="true">
        {COLORS.map((_, i) => (
          <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-foreground/15">
            <span
              className={cn("block size-full origin-left rounded-full transition-[transform,background-color] duration-300 ease-out", COLORS[score], !(password && i <= score) && "scale-x-0")}
              style={{ transitionDelay: `${i * 40}ms` }}
            />
          </span>
        ))}
      </div>
      <span className="text-muted-foreground w-28 text-right text-xs">{password ? t(STRENGTH_LABELS[score]) : t("strength")}</span>
    </div>
  )
}
