'use client'

import { useEffect, useState } from 'react'
import { Timer } from 'lucide-react'
import { useRunningActivity } from '@/hooks/useJejakWaktu'
import { RoutineCard } from './RoutineCard'

/**
 * Overview — Sedang Berjalan.
 *
 * Menampilkan kegiatan yang SEDANG berjalan di tab Waktu (baris
 * jejak_waktu dengan status = 'running'). Durasi dihitung ulang dari
 * started_at tiap detik (bukan counter) supaya tetap akurat saat tab
 * dipindah/di-refresh.
 *
 * Refleksi-style: tidak ada timer yang jalan → card tidak dirender.
 */

function pad2(n: number) {
  return n.toString().padStart(2, '0')
}

function formatJam(iso: string) {
  return new Date(iso).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function useDurasiLive(startedAt: string | null) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!startedAt) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [startedAt])

  if (!startedAt) return '00:00:00'
  const total = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`
}

export function SedangBerjalanCard() {
  const { data: akt = null } = useRunningActivity()
  const durasi = useDurasiLive(akt?.started_at ?? null)

  if (!akt) return null

  return (
    <RoutineCard
      tint="bg-white border-slate-200"
      icon={Timer}
      iconColor="text-emerald-500"
      title="Sedang Berjalan"
      href="/jejak-waktu"
      linkColor="text-slate-700 hover:text-slate-900"
      className="col-span-1 order-1"
      hideIcon
      arrowAdjacent
    >
      <div className="mt-3 flex items-start gap-2 px-3 py-2 rounded-lg border border-emerald-100 bg-emerald-50/60">
        <span className="relative flex h-2 w-2 shrink-0 mt-1.5">
          <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        <span className="min-w-0 flex-1 text-sm text-slate-700 break-words">{akt.name}</span>
        <span className="text-sm font-semibold tabular-nums text-slate-900 shrink-0">{durasi}</span>
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Mulai pukul {formatJam(akt.started_at)}
      </p>
    </RoutineCard>
  )
}
