import deadSvg from '@/assets/dead-head.svg'
import jokerSvg from '@/assets/card-joker.svg'
import powerSvg from '@/assets/power-button.svg'
import helmetSvg from '@/assets/helmet-head-shot.svg'

/**
 * Renders an SVG file as a CSS mask, so the artwork takes the surrounding text
 * color and works in both themes (a plain `<img>` would keep its own color).
 */
function MaskIcon({ src, className }: { src: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block bg-current ${className ?? ''}`}
      style={{
        WebkitMaskImage: `url("${src}")`,
        maskImage: `url("${src}")`,
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        maskPosition: 'center',
      }}
    />
  )
}

/** Wild Card marker: "Card joker" by Delapouite (game-icons.net, CC BY 3.0). */
export function JokerIcon({ className }: { className?: string }) {
  return <MaskIcon src={jokerSvg} className={className} />
}

/** Shaken marker: "Helmet head shot" by Lorc (game-icons.net, CC BY 3.0). */
export function ShakenIcon({ className }: { className?: string }) {
  return <MaskIcon src={helmetSvg} className={className} />
}

/** Incapacitated marker: "Dead head" by Delapouite (game-icons.net, CC BY 3.0). */
export function DeadIcon({ className }: { className?: string }) {
  return <MaskIcon src={deadSvg} className={className} />
}

/** States menu handle: "Power button" by Lord Berandas (game-icons.net, CC BY 3.0). */
export function StatesIcon({ className }: { className?: string }) {
  return <MaskIcon src={powerSvg} className={className} />
}

/** A raise: one more d6. */
export function RaiseIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden>
      {/* The corner of the die gives way to the plus sign. */}
      <path d="M13 7H4.5A2.5 2.5 0 0 0 2 9.5v10A2.5 2.5 0 0 0 4.5 22h10a2.5 2.5 0 0 0 2.5-2.5V11" strokeLinecap="round" />
      <path d="M19 1.5v7M15.5 5h7" strokeWidth="2.5" strokeLinecap="round" />
      <g fill="currentColor" stroke="none">
        {[11, 14.5, 18].flatMap((y) =>
          [6.75, 12.25].map((x) => <circle key={`${x} ${y}`} cx={x} cy={y} r="1.3" />),
        )}
      </g>
    </svg>
  )
}

/** Settings. */
export function GearIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <circle cx="12" cy="12" r="6.5" />
      <circle cx="12" cy="12" r="2.5" />
      <path
        strokeWidth="3"
        d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4M4.6 4.6l2.8 2.8M16.6 16.6l2.8 2.8M4.6 19.4l2.8-2.8M16.6 7.4l2.8-2.8"
      />
    </svg>
  )
}

const LINE = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const

/** Starting over: an arrow turning back on itself. */
export function RenewIcon({ className }: { className?: string }) {
  return (
    <svg {...LINE} className={className}>
      <path d="M20.5 12a8.5 8.5 0 1 1-2.6-6.1M21 2.5V7h-4.5" />
    </svg>
  )
}

export function FullscreenIcon({ className }: { className?: string }) {
  return (
    <svg {...LINE} className={className}>
      <path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" />
    </svg>
  )
}

/** Open book with a star rising from it. */
export function SpellBookIcon({ className }: { className?: string }) {
  return (
    <svg {...LINE} className={className}>
      <path d="M12 21c-2.5-2-5.5-2.5-10-2.5V8c1.5 0 2.8.1 4 .3M12 21c2.5-2 5.5-2.5 10-2.5V8c-1.5 0-2.8.1-4 .3M12 21v-6" />
      <path d="M12 1.5l1.5 3.8 3.8 1.5-3.8 1.5L12 12.1l-1.5-3.8-3.8-1.5 3.8-1.5z" />
    </svg>
  )
}
