import { Link } from 'react-router-dom'

interface LogoProps {
  size?: number
  withWordmark?: boolean
  wordmarkClassName?: string
  className?: string
}

export default function Logo({
  size = 32,
  withWordmark = true,
  wordmarkClassName = 'font-display text-2xl font-bold text-white group-hover:text-[#C9A227] transition-colors',
  className = '',
}: LogoProps) {
  return (
    <Link to="/" className={`flex items-center gap-2.5 group ${className}`}>
      <span className="relative inline-flex shrink-0">
        <span
          className="absolute inset-0 bg-[#C9A227]/25 blur-lg opacity-0 group-hover:opacity-100 transition-opacity"
          aria-hidden="true"
        />
        <img
          src="/logo.png"
          alt="Tatlight"
          style={{ height: size, width: 'auto' }}
          className="relative rounded-lg"
        />
      </span>
      {withWordmark && (
        <span className={wordmarkClassName}>
          Tatlight
        </span>
      )}
    </Link>
  )
}
