import { storedSwitch } from "./stored-switch"

/** The animation switch. The system's "reduce motion" setting always wins over it (see index.css). */
const motion = storedSwitch("tsuzuku-motion", "motion", ["on", "off"])
export const setMotion = motion.set
export const useMotion = motion.use
export const canAnimate = () => motion.get() && !document.hidden && !matchMedia("(prefers-reduced-motion: reduce)").matches

/** Night is the default: artwork looks best on a dark page. */
const night = storedSwitch("tsuzuku-theme", "theme", ["night", "day"])
export const setNight = night.set
export const useNight = night.use
