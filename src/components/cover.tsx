import { useState } from "react"
import { cn } from "@/lib/utils"

/** Cover art, or a toned panel with the title when there is no picture or no connection. */
export function Cover({ src, title, className }: { src: string; title: string; className?: string }) {
  const [failed, setFailed] = useState("")
  const [loaded, setLoaded] = useState("")
  const show = src && failed !== src
  return (
    <span className={cn("tone relative block aspect-[2/3] overflow-hidden bg-muted", className)}>
      {(!show || loaded !== src) && (
        <span aria-hidden="true" className="absolute inset-0 grid place-items-center p-3 text-center font-display text-sm leading-tight break-words text-muted-foreground">
          <span className="line-clamp-4 max-w-full">{title}</span>
        </span>
      )}
      {show && (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(src)}
          onError={() => setFailed(src)}
          className={cn("absolute inset-0 size-full object-cover transition-opacity duration-300", loaded !== src && "opacity-0")}
        />
      )}
    </span>
  )
}
