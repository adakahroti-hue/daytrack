import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Card dasar tab Overview — dipakai SEMUA card di dalam grid
 * (Sedang Berjalan, Ibadah, Habit, Refleksi, Tugas Primer) supaya
 * tampilannya selalu sama: judul kecil + panah di sebelah kanan.
 *
 * Dipindah ke file sendiri (dari RoutineTodaySection) supaya card baru
 * bisa memakainya tanpa bikin circular import.
 */
export function RoutineCard({
  tint,
  icon: Icon,
  iconColor,
  title,
  href,
  linkColor,
  className,
  hideIcon,
  arrowAdjacent,
  children,
}: {
  tint: string
  icon: React.ComponentType<{ className?: string }>
  iconColor: string
  title: string
  href?: string
  linkColor?: string
  className?: string
  hideIcon?: boolean
  arrowAdjacent?: boolean
  children: React.ReactNode
}) {
  return (
    <div className={cn('rounded-xl border px-4 py-3 flex flex-col', tint, className)}>
      <div className="flex items-center gap-2">
        <p className="text-sm font-medium text-slate-700 truncate">{title}</p>
        {/* Rev: arrowAdjacent — ikon panah persis di sebelah kanan teks nama section */}
        {arrowAdjacent && href && (
          <Link
            href={href}
            aria-label={`Buka ${title}`}
            className={cn('p-1.5 rounded-lg transition-colors hover:bg-slate-100 shrink-0', linkColor ?? 'text-slate-400')}
          >
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
          {!arrowAdjacent && href && (
            <Link
              href={href}
              aria-label={`Buka ${title}`}
              className={cn('p-1.5 rounded-lg transition-colors hover:bg-slate-100', linkColor ?? 'text-slate-400')}
            >
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
          {!hideIcon && (
            <div className="p-1.5 rounded-lg bg-slate-100">
              <Icon className={cn('h-4 w-4', iconColor)} />
            </div>
          )}
        </div>
      </div>
      {children}
    </div>
  )
}
