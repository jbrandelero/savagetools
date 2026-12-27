/** The app's drawn symbols: one 24-unit grid, one stroke, the color of the text. */
const PATHS = {
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M4.5 12.5l5 5L19.5 7',
  left: 'M20 12H4.5M11 5l-7 7 7 7',
  right: 'M4 12h15.5M13 5l7 7-7 7',
  up: 'M5 15l7-7 7 7',
  down: 'M5 9l7 7 7-7',
  forward: 'M9 5l7 7-7 7',
  backward: 'M15 5l-7 7 7 7',
  swap: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  star: 'M12 3l2.8 5.8 6.4.8-4.7 4.4 1.2 6.3-5.7-3.1-5.7 3.1 1.2-6.3L2.8 9.6l6.4-.8z',
  pencil: 'M4 20l1-4.5L16.5 4a2 2 0 0 1 2.9 0l.6.6a2 2 0 0 1 0 2.9L8.5 19zM14 6.5l3.5 3.5',
  download: 'M12 3.5v12M7 11l5 5 5-5M4 20.5h16',
  image: 'M4 5h16v14H4zM4.5 16.5l4.5-5 4 4.2 2.5-2.7 4 4M15.5 9.2h.01',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.7 2.6 4 5.6 4 9s-1.3 6.4-4 9c-2.7-2.6-4-5.6-4-9s1.3-6.4 4-9z',
  warning: 'M12 4L2.8 19.5h18.4zM12 10v4.5M12 17.2h.01',
  menu: 'M4 7h16M4 12h16M4 17h16',
  moon: 'M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3L19 19M5 19l1.7-1.7M17.3 6.7L19 5',
  palette:
    'M12 3a9 9 0 0 0 0 18c1.6 0 2.2-1 1.7-2.2-.6-1.5.3-2.8 1.9-2.8H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10zM7.5 12h.01M9.5 8h.01M14 7.5h.01M17 10.5h.01',
  play: 'M7 4.5v15l12-7.5z',
  pause: 'M8 5v14M16 5v14',
  previous: 'M18 5v14l-10-7zM6 5v14',
  next: 'M6 5v14l10-7zM18 5v14',
  sound: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11',
  mute: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
} as const

export type IconSymbol = keyof typeof PATHS

/** As tall as the text beside it, unless `className` says otherwise. */
export function Icon({
  name,
  filled,
  className = 'h-[1.1em] w-[1.1em]',
}: {
  name: IconSymbol
  filled?: boolean
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`inline-block shrink-0 align-[-0.15em] ${className}`}
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
