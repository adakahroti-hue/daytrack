"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { MAX_JEJAK_DURATION_SECONDS } from "@/lib/utils"

const startSchema = z.object({
  name: z.string().trim().min(1, "Nama kegiatan wajib diisi"),
})

// Tutup timer yang masih running (ubah jadi completed + hitung durasi).
// Mode:
//  - "all"     → tutup SEMUA baris running, TANPA limit (dipakai saat aktivitas
//                baru dimulai; dulu pakai limit(1) sehingga baris kedua+ nyangkut)
//  - "expired" → tutup hanya yang sudah lewat batas 12 jam (dipakai saat data
//                dibaca / app dibuka, biar timer lama tidak nyangkut selamanya)
// Durasi SELALU di-cap MAX_JEJAK_DURATION_SECONDS (12 jam) supaya tidak pernah
// ada durasi berhari-hari walau app tidak dibuka berminggu-minggu.
async function closeRunningTimers(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  mode: "all" | "expired"
): Promise<number> {
  const now = Date.now()

  let query = supabase
    .from("jejak_waktu")
    .select("id, started_at")
    .eq("user_id", userId)
    .eq("status", "running")
  if (mode === "expired") {
    query = query.lte("started_at", new Date(now - MAX_JEJAK_DURATION_SECONDS * 1000).toISOString())
  }

  const { data, error } = await query
  if (error) throw new Error(error.message)
  const running = (data ?? []) as { id: string; started_at: string }[]
  if (running.length === 0) return 0

  let closed = 0
  for (const r of running) {
    const start = new Date(r.started_at).getTime()
    // elapsed di-cap ke batas: baris kedaluwarsa jadi tepat 12 jam,
    // baris yang masih muda tetap memakai durasi aslinya
    const durationSeconds = Math.min(
      MAX_JEJAK_DURATION_SECONDS,
      Math.max(0, Math.round((now - start) / 1000))
    )
    const { error: updateError } = await supabase
      .from("jejak_waktu")
      .update({
        // ended_at ikut start + durasi (tercap) supaya timeline tetap masuk akal,
        // bukan membentang berhari-hari sampai "now"
        ended_at: new Date(start + durationSeconds * 1000).toISOString(),
        duration_seconds: durationSeconds,
        status: "completed",
      })
      .eq("id", r.id)
      .eq("user_id", userId)
      .eq("status", "running") // jangan timpa baris yang keburu ditutup di tempat lain
    if (updateError) throw new Error(updateError.message)
    closed++
  }
  return closed
}

export type JejakWaktu = {
  id: string
  user_id: string
  name: string
  started_at: string
  ended_at: string | null
  duration_seconds: number | null
  status: "running" | "completed"
  created_at: string
  updated_at: string
}

export type WaktuPeriod = "harian" | "kemarin" | "shot" | "mingguan" | "bulanan" | "tahunan"

// Semua batas periode dihitung dalam WIB (UTC+7) agar "hari ini" = tengah malam WIB,
// bukan tengah malam UTC (yang bergeser 7 jam & membuat aktivitas pagi WIB masuk hari salah).
const WIB_MS = 7 * 60 * 60 * 1000
// Kembalikan Date yang field UTC-nya merepresentasikan kalender WIB dari d
function asWib(d: Date): Date {
  return new Date(d.getTime() + WIB_MS)
}
// Instant UTC dari awal hari WIB (00:00 WIB) untuk d
function wibDayStart(d: Date): Date {
  const w = asWib(d)
  const s = Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate())
  return new Date(s - WIB_MS)
}

// Shot: rentang Minggu–Sabtu (7 hari), dihitung dalam WIB
function getShotStart(anchor: Date): Date {
  const w = asWib(anchor)
  const day = w.getUTCDay() // 0=Minggu
  let sun = Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate() - day) // Minggu 00:00 WIB
  if (day === 0) sun -= 7 * 24 * 60 * 60 * 1000 // jika hari ini Minggu, mundur 1 minggu
  return new Date(sun - WIB_MS)
}

function getPeriodRange(period: WaktuPeriod, anchor: Date = new Date()): { start: string; end: string | null } {
  if (period === "harian") {
    return { start: wibDayStart(anchor).toISOString(), end: null }
  }
  if (period === "kemarin") {
    const today = wibDayStart(anchor)
    const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000)
    return { start: yesterday.toISOString(), end: today.toISOString() }
  }
  if (period === "shot") {
    const s = getShotStart(anchor)
    const e = new Date(s.getTime() + 7 * 24 * 60 * 60 * 1000)
    return { start: s.toISOString(), end: e.toISOString() }
  }
  if (period === "mingguan") {
    const w = asWib(anchor)
    const day = w.getUTCDay()
    const diff = (day + 6) % 7 // Senin awal minggu
    const monday = Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate() - diff)
    return { start: new Date(monday - WIB_MS).toISOString(), end: null }
  }
  if (period === "bulanan") {
    const w = asWib(anchor)
    return { start: new Date(Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), 1) - WIB_MS).toISOString(), end: null }
  }
  // tahunan
  const w = asWib(anchor)
  return { start: new Date(Date.UTC(w.getUTCFullYear(), 0, 1) - WIB_MS).toISOString(), end: null }
}

export async function getJejakWaktuByPeriod(period: WaktuPeriod = "harian", anchor: Date = new Date()): Promise<JejakWaktu[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("Unauthorized")
  // Self-heal saat data dibaca (app dibuka / refetch tiap 15 detik): tutup timer
  // yang sudah kedaluwarsa (> 12 jam) supaya tidak nyangkut selamanya.
  // Best-effort — kegagalan di sini tidak boleh menjatuhkan halaman.
  try {
    await closeRunningTimers(supabase, user.id, "expired")
  } catch (e) {
    console.error("jejak_waktu: gagal menutup timer kedaluwarsa", e)
  }
  const { start, end } = getPeriodRange(period, anchor)
  let query = supabase
    .from("jejak_waktu")
    .select("id, user_id, name, started_at, ended_at, duration_seconds, status, created_at, updated_at")
    .eq("user_id", user.id)
    .gte("started_at", start)
  if (end) query = query.lt("started_at", end)
  const { data } = await query.order("started_at", { ascending: false })
  return (data || []) as JejakWaktu[]
}

export async function getJejakWaktuNames(): Promise<string[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("Unauthorized")
  const { data } = await supabase
    .from("jejak_waktu")
    .select("name")
    .eq("user_id", user.id)
    .order("started_at", { ascending: false })
    .limit(200)
  const seen = new Set<string>()
  const out: string[] = []
  for (const row of (data || []) as { name: string }[]) {
    const n = row.name.trim()
    if (n && !seen.has(n.toLowerCase())) {
      seen.add(n.toLowerCase())
      out.push(n)
    }
  }
  return out
}

// Kegiatan yang SEDANG BERJALAN — dipakai card "Sedang Berjalan" di Overview.
// Self-heal timer kedaluwarsa dulu (best-effort), lalu baca baris running terbaru.
export async function getRunningActivity(): Promise<JejakWaktu | null> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("Unauthorized")

  try {
    await closeRunningTimers(supabase, user.id, "expired")
  } catch (e) {
    console.error("jejak_waktu: gagal menutup timer kedaluwarsa", e)
  }

  const { data, error } = await supabase
    .from("jejak_waktu")
    .select("id, user_id, name, started_at, ended_at, duration_seconds, status, created_at, updated_at")
    .eq("user_id", user.id)
    .eq("status", "running")
    .order("started_at", { ascending: false })
    .limit(1)
  if (error) throw new Error(error.message)
  return ((data ?? [])[0] as JejakWaktu) ?? null
}

// Dipakai tab Daftar Tugas: Stop/Selesai tugas → tutup aktivitas berjalan
// di tab Waktu DENGAN NAMA YANG SAMA. Return true kalau ada yang ditutup.
// (Dicari di server, bukan dari cache client, supaya tidak ada race 15 detik.)
export async function completeRunningActivityByName(name: string): Promise<boolean> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("Unauthorized")

  const { data, error } = await supabase
    .from("jejak_waktu")
    .select("id, started_at")
    .eq("user_id", user.id)
    .eq("status", "running")
    .eq("name", name)
    .order("started_at", { ascending: false })
    .limit(1)
  if (error) throw new Error(error.message)
  const row = (data ?? [])[0] as { id: string; started_at: string } | undefined
  if (!row) return false

  const now = Date.now()
  const start = new Date(row.started_at).getTime()
  const durationSeconds = Math.min(
    MAX_JEJAK_DURATION_SECONDS,
    Math.max(0, Math.round((now - start) / 1000))
  )
  const { error: updateError } = await supabase
    .from("jejak_waktu")
    .update({
      ended_at: new Date(start + durationSeconds * 1000).toISOString(),
      duration_seconds: durationSeconds,
      status: "completed",
    })
    .eq("id", row.id)
    .eq("user_id", user.id)
    .eq("status", "running")
  if (updateError) throw new Error(updateError.message)
  revalidatePath("/jejak-waktu")
  return true
}

export async function startActivity(input: unknown) {
  const validated = startSchema.parse(input)
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("Unauthorized")

  // Tutup SEMUA timer yang masih jalan (tanpa limit) + durasi di-cap 12 jam
  await closeRunningTimers(supabase, user.id, "all")

  const { error } = await supabase
    .from("jejak_waktu")
    .insert({ user_id: user.id, name: validated.name, status: "running" })
  if (error) throw new Error(error.message)
  revalidatePath("/jejak-waktu")
}

// Lanjutkan tugas: buat aktivitas baru dengan nama sama (record baru / posisi beda)
export async function continueActivity(input: unknown) {
  const validated = startSchema.parse(input)
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("Unauthorized")

  // Tutup SEMUA timer yang masih jalan (tanpa limit) + durasi di-cap 12 jam
  await closeRunningTimers(supabase, user.id, "all")

  const { error } = await supabase
    .from("jejak_waktu")
    .insert({ user_id: user.id, name: validated.name, status: "running" })
  if (error) throw new Error(error.message)
  revalidatePath("/jejak-waktu")
}

export async function completeActivity(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("Unauthorized")

  const { data: current } = await supabase
    .from("jejak_waktu")
    .select("started_at")
    .eq("id", id)
    .eq("user_id", user.id)
    .single()

  if (!current) throw new Error("Aktivitas tidak ditemukan")

  const start = new Date(current.started_at).getTime()
  const end = Date.now()
  // Durasi di-cap batas 12 jam (pengaman bila baris sempat nyangkut lama)
  const durationSeconds = Math.min(
    MAX_JEJAK_DURATION_SECONDS,
    Math.max(0, Math.round((end - start) / 1000))
  )

  const { error } = await supabase
    .from("jejak_waktu")
    .update({
      // ended_at ikut start + durasi (tercap) supaya timeline tetap masuk akal
      ended_at: new Date(start + durationSeconds * 1000).toISOString(),
      duration_seconds: durationSeconds,
      status: "completed",
    })
    .eq("id", id)
    .eq("user_id", user.id)
  if (error) throw new Error(error.message)
  revalidatePath("/jejak-waktu")
}

export async function deleteActivity(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("Unauthorized")
  const { error } = await supabase
    .from("jejak_waktu")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
  if (error) throw new Error(error.message)
  revalidatePath("/jejak-waktu")
}
