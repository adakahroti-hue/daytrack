'use client'

import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear } from 'date-fns'
import { type OverviewPeriod } from '@/components/overview/FocusTodaySection'
import { RoutineTodaySection } from '@/components/overview/RoutineTodaySection'
import { TugasPrimerSection } from '@/components/overview/TugasPrimerSection'
import { SedangBerjalanCard } from '@/components/overview/SedangBerjalanCard'
import { useHeaderControls, getShotRange } from '@/components/layout/HeaderControls'
import { useRunningActivity } from '@/hooks/useJejakWaktu'
import { cn } from '@/lib/utils'

// Revisi batch 18: kartu "Tugas" digabung ke grid Rutinitas (tema hitam-putih).
// Revisi batch 26: hapus ReflectionSection (card Mental duplikat di mingguan/bulanan/tahunan) —
// card Mental kini hanya dirender oleh RoutineTodaySection (acuan desain filter harian).
export default function OverviewPage() {
  const { period, currentDate } = useHeaderControls()
  // Dipakai juga di sini (bukan cuma di card-nya) supaya saat TIDAK ada kegiatan
  // yang berjalan, card Tugas Primer kembali lebar penuh (tidak menyisakan kolom kosong).
  const { data: sedangJalan = null } = useRunningActivity()

  const periodMap: Record<string, OverviewPeriod> = {
    daily: 'harian',
    yesterday: 'kemarin',
    weekly: 'mingguan',
    shot: 'shot',
    monthly: 'bulanan',
    yearly: 'tahunan',
  }
  const summaryPeriod: OverviewPeriod = periodMap[period] ?? 'harian'

  const [shotStart, shotEnd] = getShotRange(currentDate)
  const rangeStart =
    summaryPeriod === 'mingguan' ? startOfWeek(currentDate, { weekStartsOn: 1 })
    : summaryPeriod === 'shot' ? shotStart
    : summaryPeriod === 'bulanan' ? startOfMonth(currentDate)
    : summaryPeriod === 'tahunan' ? startOfYear(currentDate)
    : currentDate
  const rangeEnd =
    summaryPeriod === 'mingguan' ? endOfWeek(currentDate, { weekStartsOn: 1 })
    : summaryPeriod === 'shot' ? shotEnd
    : summaryPeriod === 'bulanan' ? endOfMonth(currentDate)
    : summaryPeriod === 'tahunan' ? endOfYear(currentDate)
    : currentDate

  const startStr = format(rangeStart, 'yyyy-MM-dd')
  const endStr = format(rangeEnd, 'yyyy-MM-dd')

  // Metrik di-cap ke hari ini (jangan hitung hari yang belum dilewati) — khusus shot.
  // Tampilan durasi/rentang tetap full Minggu–Sabtu (pakai endStr di atas).
  const todayStr = format(new Date(), 'yyyy-MM-dd')
  const metricEndStr = summaryPeriod === 'shot' && endStr > todayStr ? todayStr : endStr

  return (
    <div className="space-y-3">
      {/* Baris atas SEBARIS (permintaan): Sedang Berjalan di KIRI,
          Tugas Primer di KANAN — satu grid 2 kolom supaya sejajar. */}
      <div className={cn('grid grid-cols-1 gap-3', sedangJalan && 'lg:grid-cols-2')}>
        <SedangBerjalanCard />
        <TugasPrimerSection />
      </div>

      <RoutineTodaySection startStr={startStr} endStr={endStr} metricEndStr={metricEndStr} period={summaryPeriod} />
    </div>
  )
}
