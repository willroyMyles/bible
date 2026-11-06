import { Link } from '@adonisjs/inertia/react'
import { BookOpen } from 'lucide-react'

export default function Logo({ size = 26 }: { size?: number }) {
  return (
    <Link route="home" aria-label="Bible home" className="bible-brand">
      <BookOpen size={size} strokeWidth={1.5} aria-hidden="true" />
      <span>Bible</span>
    </Link>
  )
}
