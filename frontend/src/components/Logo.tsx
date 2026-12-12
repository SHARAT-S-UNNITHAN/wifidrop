import { useId } from "react"

/**
 * WiFiDrop brand mark: a soft-neumorphic tile with Wi-Fi arcs and a
 * two-way transfer glyph. Inline SVG so it stays crisp at every size.
 */
export default function Logo({ size = 40, className = "" }: { size?: number; className?: string }) {
  const uid = useId().replace(/:/g, "")
  const tile = `wd-tile-${uid}`
  const arc = `wd-arc-${uid}`

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="WiFiDrop"
    >
      <defs>
        <linearGradient id={tile} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#232c3b" />
          <stop offset="1" stopColor="#0f141b" />
        </linearGradient>
        <linearGradient id={arc} x1="14" y1="20" x2="50" y2="50" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7c8cf8" />
          <stop offset="0.55" stopColor="#8b7cf8" />
          <stop offset="1" stopColor="#5eead4" />
        </linearGradient>
      </defs>

      {/* soft-UI tile */}
      <rect x="1.5" y="1.5" width="61" height="61" rx="18" fill={`url(#${tile})`} />
      <rect x="2" y="2" width="60" height="60" rx="17.5" stroke="#ffffff" strokeOpacity="0.07" />
      <path
        d="M8 20c0-6.6 5.4-12 12-12h24c6.6 0 12 5.4 12 12"
        stroke="#ffffff"
        strokeOpacity="0.08"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Wi-Fi arcs */}
      <path
        d="M16.5 29.5a22 22 0 0 1 31 0"
        stroke={`url(#${arc})`}
        strokeWidth="4.4"
        strokeLinecap="round"
      />
      <path
        d="M23.2 37.2a12.6 12.6 0 0 1 17.6 0"
        stroke={`url(#${arc})`}
        strokeWidth="4.4"
        strokeLinecap="round"
        opacity="0.82"
      />
      <circle cx="32" cy="45.4" r="3.2" fill="#5eead4" />

      {/* transfer arrows */}
      <path
        d="M45 14.5l4.4 4.4-4.4 4.4"
        stroke="#5eead4"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M49.4 18.9h-8" stroke="#5eead4" strokeWidth="2.5" strokeLinecap="round" />
      <path
        d="M19 52l-4.4-4.4 4.4-4.4"
        stroke="#7c8cf8"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M14.6 47.6h8" stroke="#7c8cf8" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}
