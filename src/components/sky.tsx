import { cn } from "@/lib/utils"

const PUFFS = [[0, 40, 70], [70, -5, 95], [165, -60, 120], [285, -120, 130], [390, -50, 120], [490, 10, 95], [570, 50, 65], [250, 30, 130], [380, 50, 110], [120, 50, 90]]
function Cloud({ x, y, scale, far, seconds }: { x: number; y: number; scale: number; far: string; seconds: number }) {
  const puffs = PUFFS.map(([cx, cy, r]) => <circle key={cx} cx={cx} cy={cy} r={r} />)
  return (
    <g className="cloud" style={{ "--far": far, animationDuration: `${seconds}s` } as React.CSSProperties}>
      <g transform={`translate(${x} ${y}) scale(${scale})`}>
        <g fill="var(--cloud-shade)">{puffs}</g>
        <g fill="var(--cloud)" transform="translate(-14 -20) scale(0.97)">
          {puffs}
        </g>
      </g>
    </g>
  )
}

const PETALS = Array.from({ length: 16 }, (_, i) => ({
  left: `${(i * 41 + 12) % 112}%`,
  size: 9 + ((i * 5) % 9),
  duration: `${13 + ((i * 7) % 11)}s`,
  delay: `${-((i * 5) % 23)}s`,
}))

/** A cel-shaded summer sky (dusk in the night theme). Only transforms and opacity move. */
export const Sky = ({ className }: { className?: string }) => (
  <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0 -z-10 overflow-hidden", className)}>
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.05" stopColor="var(--sky-top)" />
          <stop offset="0.85" stopColor="var(--sky-low)" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#sky)" />
      <circle cx="1130" cy="190" r="88" fill="var(--orb)" />
      <Cloud x={860} y={620} scale={1.25} far="-3%" seconds={52} />
      <Cloud x={-120} y={640} scale={1.45} far="4%" seconds={46} />
      <Cloud x={560} y={760} scale={0.8} far="6%" seconds={38} />
      <Cloud x={120} y={150} scale={0.34} far="9%" seconds={44} />
      <Cloud x={1330} y={230} scale={0.26} far="-8%" seconds={40} />
      <path fill="var(--hill-far)" d="M0 790C180 720 330 700 520 750S860 800 1060 740s360-60 540 10v150H0Z" />
      <path fill="var(--hill)" d="M0 850c220-70 420-60 640-20s420 20 580-20 270-40 380-10v100H0Z" />
      <g stroke="var(--ink)" fill="none" strokeWidth="2.5">
        <path d="M-20 520Q170 640 355 600T760 655T1180 640T1640 560" />
        <path d="M-20 545Q170 665 355 622T760 675T1180 662T1640 585" />
      </g>
      <g fill="var(--ink)">
        {[[352, 590, 270], [757, 645, 200], [1177, 630, 200]].map(([x, y, h]) => (
          <g key={x}>
            <rect x={x} y={y - 22} width="9" height={h} />
            <rect x={x - 28} y={y + 4} width="65" height="7" />
            <rect x={x - 22} y={y + 26} width="53" height="7" />
          </g>
        ))}
      </g>
      {/* Torii gate */}
      <g fill="var(--primary)" stroke="var(--ink)" strokeWidth="4" strokeLinejoin="round">
        <path d="M1352 700h13l-6 125h-17zM1465 700h-13l6 125h17zM1336 722h146v13h-146zM1312 676q97 22 193 0l7 23q-104 15-207 0z" />
      </g>
    </svg>
    {PETALS.map(({ left, size, duration, delay }) => (
      <svg key={left} viewBox="0 0 10 10" className="petal absolute top-0" style={{ left, width: size, height: size, animationDuration: duration, animationDelay: delay }}>
        <path d="M1 9C0 4 4 0 9 1c1 5-3 9-8 8Z" fill="var(--petal)" />
      </svg>
    ))}
  </div>
)
