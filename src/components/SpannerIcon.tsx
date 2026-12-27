import { LOGO_PATH } from '@/lib/logo'

export function SpannerIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 512 512"
      className={className}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d={LOGO_PATH} />
    </svg>
  )
}
