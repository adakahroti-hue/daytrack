"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  getJejakWaktuByPeriod,
  getJejakWaktuNames,
  getRunningActivity,
  completeRunningActivityByName,
  type WaktuPeriod,
  startActivity,
  completeActivity,
  deleteActivity,
  continueActivity,
} from "@/app/actions/jejak-waktu"

export function useJejakWaktuNames() {
  return useQuery({
    queryKey: ["jejak-waktu-names"],
    queryFn: getJejakWaktuNames,
    staleTime: 60000,
  })
}

// Card "Sedang Berjalan" di tab Overview — refetch tiap 15 dtk (sama seperti
// tab Waktu) supaya kegiatan baru langsung terlihat tanpa buka tab-nya.
export function useRunningActivity() {
  return useQuery({
    queryKey: ["jejak_waktu", "running"],
    queryFn: getRunningActivity,
    refetchInterval: 15000,
    staleTime: 10000,
    placeholderData: (prev) => prev,
  })
}

// Dipakai tab Daftar Tugas supaya "Jalankan tugas" ikut tercatat di tab Waktu:
//   start  → startActivity(nama tugas)  (menutup timer lama, lalu mulai baru)
//   stop   → completeRunningActivityByName(nama tugas)
export function useJejakWaktuSync() {
  const qc = useQueryClient()
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["jejak_waktu"] })
    qc.invalidateQueries({ queryKey: ["jejak-waktu"] })
  }
  const start = useMutation({
    mutationFn: (name: string) => startActivity({ name }),
    onSuccess: invalidate,
  })
  const stop = useMutation({
    mutationFn: (name: string) => completeRunningActivityByName(name),
    onSuccess: invalidate,
  })
  return { start, stop }
}

export function useJejakWaktu(period: WaktuPeriod = "harian", anchor: Date = new Date()) {
  const qc = useQueryClient()
  const invalidate = () => qc.invalidateQueries({ queryKey: ["jejak-waktu", period, anchor.toISOString().slice(0, 10)] })

  const data = useQuery({
    queryKey: ["jejak-waktu", period, anchor.toISOString().slice(0, 10)],
    queryFn: () => getJejakWaktuByPeriod(period, anchor),
    refetchInterval: 15000,
    staleTime: 30000,
    placeholderData: (prev) => prev,
  })

  const start = useMutation({
    mutationFn: (input: { name: string }) => startActivity(input),
    onSuccess: invalidate,
  })

  const complete = useMutation({
    mutationFn: (id: string) => completeActivity(id),
    onSuccess: invalidate,
  })

  const remove = useMutation({
    mutationFn: (id: string) => deleteActivity(id),
    onSuccess: invalidate,
  })

  const continueMut = useMutation({
    mutationFn: (name: string) => continueActivity({ name }),
    onSuccess: invalidate,
  })

  return { ...data, start, complete, remove, continue: continueMut }
}
