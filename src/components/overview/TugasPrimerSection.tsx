'use client'

import { format, parseISO } from 'date-fns'
import { id as localeId } from 'date-fns/locale'
import { CheckCircle2, CircleDashed, Loader2, ListTodo } from 'lucide-react'
import { useTugasPrioritas } from '@/hooks/useTugasPrioritas'
import { cn, STATUS_SHORT_LABELS } from '@/lib/utils'
import { RoutineCard } from './RoutineCard'

/**
 * Overview — Tugas Primer.
 *
 * Menampilkan baris `jenjang = 'primer'` dari tabel `tugas_prioritas` (tab
 * Tugas → Prioritas). Query key ["tugas_prioritas"] sudah dipakai bersama
 * dengan tab Prioritas, jadi data selalu sinkron tanpa fetch tambahan.
 *
 * Urutan: yang belum/selesai dikerjakan dulu (belum → proses),
 * lalu prioritas (p1 → p4), lalu tanggal. Maksimal 8 baris.
 * Baris status 'selesai' TIDAK ditampilkan (permintaan Aldy).
 *
 * Rev: TAMPILAN disamakan dengan card Refleksi di card grid Overview —
 * judul card + panah di sebelah kanan, baris berupa pil abu-abu, dan
 * card ikut HILANG saat tidak ada data (sama seperti Refleksi).
 */
const URUTAN_STATUS: Record<string, number> = { belum: 0, proses: 1, selesai: 2 }
const URUTAN_PRIORITAS: Record<string, number> = { p1: 0, p2: 1, p3: 2, p4: 3 }

/**
 * Prioritas di tab Tugas TIDAK ditulis sebagai teks (P1/P2/...) — ia
 * disampaikan lewat WARNA. Supaya Overview konsisten, pakai border kiri
 * dengan palet yang sama dengan `getMissionPriorityBorder` di lib/utils.
 */
const WARNA_PRIORITAS: Record<string, string> = {
  p1: 'border-l-4 border-red-400',
  p2: 'border-l-4 border-amber-400',
  p3: 'border-l-4 border-slate-400',
  p4: 'border-l-4 border-green-400',
}

function StatusDot({ status }: { status: string }) {
  if (status === 'selesai') return <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
  if (status === 'proses') return <Loader2 className="h-4 w-4 text-amber-500 animate-spin shrink-0" />
  return <CircleDashed className="h-4 w-4 text-slate-300 shrink-0" />
}

function tanggalPendek(tanggal: string) {
  try {
    return format(parseISO(tanggal), 'd MMM', { locale: localeId })
  } catch {
    return tanggal
  }
}

export function TugasPrimerSection() {
  const { data = [] } = useTugasPrioritas()

  // Tugas yang sudah SELESAI tidak ditampilkan lagi di dashboard
  // (di tab Daftar Tugas, selesai = baris sudah dihapus dari database;
  //  sisa baris 'selesai' lama tetap difilter di sini)
  const primer = data
    .filter((t) => t.jenjang === 'primer' && t.status !== 'selesai')
    .sort(
      (a, b) =>
        (URUTAN_STATUS[a.status] ?? 9) - (URUTAN_STATUS[b.status] ?? 9) ||
        (URUTAN_PRIORITAS[a.prioritas] ?? 9) - (URUTAN_PRIORITAS[b.prioritas] ?? 9) ||
        (a.tanggal || '').localeCompare(b.tanggal || '')
    )

  const tampil = primer.slice(0, 8)

  // Mirip card Refleksi: tidak ada data = card tidak dirender sama sekali
  if (primer.length === 0) return null

  return (
    <RoutineCard
      tint="bg-white border-slate-200"
      icon={ListTodo}
      iconColor="text-slate-700"
      title="Tugas Primer"
      href="/tugas/prioritas"
      linkColor="text-slate-700 hover:text-slate-900"
      className="col-span-1"
      hideIcon
      arrowAdjacent
    >
      <ul className="mt-3 space-y-1.5 pr-1">
        {tampil.map((t) => (
          <li
            key={t.id}
            className={cn(
              'flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-100 bg-slate-50/50',
              WARNA_PRIORITAS[t.prioritas] ?? 'border-l-4 border-slate-300'
            )}
          >
            <StatusDot status={t.status} />
            <span
              className={cn(
                'min-w-0 flex-1 text-sm',
                t.status === 'selesai' ? 'text-slate-400 line-through' : 'text-slate-600'
              )}
            >
              {t.nama}
            </span>
            <span className="hidden sm:block text-xs text-slate-400 shrink-0">
              {STATUS_SHORT_LABELS[t.status] ?? t.status}
            </span>
            {t.tanggal && (
              <span className="text-xs text-slate-400 tabular-nums shrink-0">
                {tanggalPendek(t.tanggal)}
              </span>
            )}
          </li>
        ))}
      </ul>
    </RoutineCard>
  )
}
