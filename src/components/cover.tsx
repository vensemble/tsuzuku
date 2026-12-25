import { useState } from "react"
import { thumbnail } from "@/lib/anilist"
import { cn } from "@/lib/utils"

/** Cover art, or the title on a plain card when there is no picture or no connection. */
export function Cover({ src: full, title, small, className, imgClass, morphId }: {
  src: string
  title: string
  small?: boolean
  className?: string
  imgClass?: string
  /** Lets the cover fly to the title's page and back (see lib/morph.ts). */
  morphId?: string
}) {
  const src = small ? thumbnail(full) : full
  const [failed, setFailed] = useState("")
  const [loaded, setLoaded] = useState("")
  const show = src && failed !== src
  return (
    <span data-cover={morphId} className={cn("relative block aspect-[2/3] overflow-hidden bg-muted", className)}>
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
          ref={(img) => {
            // From memory, a picture is there at once: no fade.
            if (img?.complete && img.naturalWidth) setLoaded(src)
          }}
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
  // The previous picture stays underneath until the new one has faded in.
  const [layers, setLayers] = useState([{ src, blur: !banner }])
  if (layers.at(-1)!.src !== src) setLayers([layers.at(-1)!, { src, blur: !banner }])
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-clip">
      {/* Stops just short of the edge, where rounding would let a line of the picture show. */}
      <div className="absolute inset-x-0 top-0 bottom-0.5 overflow-clip">
      <div className="parallax absolute inset-0">
        {layers.map((layer) => layer.src && <img key={layer.src} src={layer.src} alt="" referrerPolicy="no-referrer" className={cn("settle absolute inset-0 size-full object-cover object-[60%_30%]", layer.blur && "scale-115 blur-2xl")} />)}
      </div>
      </div>
      <div className="scrim absolute inset-0" />
    </div>
  )
}

/** The colours of a cover as soft light behind the page. */
export const Glow = ({ src, className }: { src: string; className?: string }) =>
  src ? <img key={src} src={thumbnail(src)} alt="" aria-hidden="true" referrerPolicy="no-referrer" className={cn("glow pointer-events-none absolute inset-x-0 -z-10 h-[46rem] w-full object-cover", className)} /> : null
