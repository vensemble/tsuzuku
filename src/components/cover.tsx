import { useState } from "react"
import { thumbnail } from "@/lib/anilist"
import { cn } from "@/lib/utils"

/** Cover art, or the title on a plain card when there is no picture or no connection. */
export function Cover({ src: full, title, small, className, imgClass }: { src: string; title: string; small?: boolean; className?: string; imgClass?: string }) {
  const src = small ? thumbnail(full) : full
  const [failed, setFailed] = useState("")
  const [loaded, setLoaded] = useState("")
  const show = src && failed !== src
  return (
    <span className={cn("relative block aspect-[2/3] overflow-hidden bg-muted", className)}>
      {!show && (
        <span aria-hidden="true" className="absolute inset-0 grid place-items-center bg-linear-to-b from-muted to-card p-3 text-center font-display text-xl leading-none font-bold break-words text-muted-foreground">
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
          className={cn("absolute inset-0 size-full object-cover transition-[opacity,scale] duration-500 ease-out", loaded !== src && "opacity-0", imgClass)}
        />
      )}
    </span>
  )
}

/** Artwork across the whole width, fading into the page. Without a banner the cover is used, out of focus. */
export function Backdrop({ banner, cover }: { banner: string; cover: string }) {
  const src = banner || cover
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
      {src && <img key={src} src={src} alt="" referrerPolicy="no-referrer" className={cn("settle size-full object-cover object-[60%_30%]", !banner && "scale-115 blur-2xl")} />}
      <div className="scrim absolute inset-0" />
    </div>
  )
}
