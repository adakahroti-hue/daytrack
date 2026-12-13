'use client'

import Link from 'next/link'
import { format, parseISO } from 'date-fns'
import { id as localeId } from 'date-fns/locale'
import { ArrowRight, CheckCircle2, CircleDashed, Loader2, ListTodo } from 'lucide-react'
import { useTugasPrioritas } from '@/hooks/useTugasPrioritas'
import { cn, STATUS_SHORT_LABELS } from '@/lib/utils'

/**
 * Overview — Tugas Primer.
 *
 * Menampilkan baris `jenjang = 'primer'` dari tabel `tugas_prioritas` (tab
 * Tugas → Prioritas). Query key ["tugas_prioritas"] sudah dipakai bersama
 * dengan tab Prioritas, jadi data selalu sinkron tanpa fetch tambahan.
 *
 * Urutan: yang belum/selesai dikerjakan dulu (belum → proses → selesai),
 * lalu prioritas (p1 → p4), lalu tanggal. Maksimal 8 baris + tautan
 * "Lihat semua" ke tab Tugas Prioritas.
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
  p3: 'border-l-4 border-sky-400',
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
  const { data = [], isLoading } = useTugasPrioritas()

  const primer = data
    .filter((t) => t.jenjang === 'primer')
    .sort(
      (a, b) =>
        (URUTAN_STATUS[a.status] ?? 9) - (URUTAN_STATUS[b.status] ?? 9) ||
        (URUTAN_PRIORITAS[a.prioritas] ?? 9) - (URUTAN_PRIORITAS[b.prioritas] ?? 9) ||
        (a.tanggal || '').localeCompare(b.tanggal || '')
    )

  const tampil = primer.slice(0, 8)
  const belumSelesai = primer.filter((t) => t.status !== 'selesai').length

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-4 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-indigo-50 text-indigo-600 shrink-0">
            <ListTodo className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 truncate">Tugas Primer</h2>
            <p className="text-xs text-slate-500 truncate">
              {isLoading
                ? 'Memuat...'
                : primer.length === 0
                  ? 'Belum ada tugas primer'
                  : `${belumSelesai} belum selesai · ${primer.length} total`}
            </p>
          </div>
        </div>
        <Link
          href="/tugas/prioritas"
          aria-label="Buka tab Tugas Prioritas"
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors shrink-0"
        >
          Lihat semua
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {tampil.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-slate-400">
          {isLoading
            ? 'Memuat tugas...'
            : 'Belum ada tugas primer — tambahkan lewat tab Tugas lalu Prioritas.'}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {tampil.map((t) => (
            <li
              key={t.id}
              className={cn(
                'flex items-center gap-3 pl-3 pr-4 sm:pr-5 py-2.5 border-l-4 border-transparent',
                WARNA_PRIORITAS[t.prioritas] ?? 'border-l-4 border-slate-300'
              )}
            >
              <StatusDot status={t.status} />
              <span
                className={cn(
                  'min-w-0 flex-1 text-sm',
                  t.status === 'selesai' ? 'text-slate-400 line-through' : 'text-slate-800'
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
      )}
    </section>
  )
}
