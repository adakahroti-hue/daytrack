"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"

// Tab "Income" (kategori Keuangan) — pemasukan.
// Kolom: tanggal, sumber income, nominal.
const incomeSchema = z.object({
  tanggal: z.string().trim().min(1, "Tanggal wajib diisi"),
  sumber: z.string().trim().min(1, "Sumber income wajib diisi").max(200, "Sumber terlalu panjang (maks 200)"),
  nominal: z.coerce.number().min(0),
})

export type IncomeFormData = z.infer<typeof incomeSchema>

export interface IncomeEntry {
  id: string
  user_id: string
  tanggal: string
  sumber: string
  nominal: number
  created_at: string
  updated_at: string
}

// Catatan: JANGAN throw di server action — di produksi Next.js menyembunyikan
// pesan errornya, sehingga pengguna tak tahu penyebabnya. Kembalikan pesannya
// sebagai data, lalu tampilkan di halaman.
export async function getIncomeAll(): Promise<{ entries: IncomeEntry[]; error: string | null }> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { entries: [], error: "Sesi login berakhir — logout lalu login lagi." }
    const { data, error } = await supabase
      .from("income")
      .select("*")
      .eq("user_id", user.id)
      .order("tanggal", { ascending: false })
      .order("created_at", { ascending: false })
    if (error) return { entries: [], error: friendlyIncomeError(error) }
    return { entries: (data || []) as IncomeEntry[], error: null }
  } catch (e) {
    return { entries: [], error: e instanceof Error ? e.message : String(e) }
  }
}

function friendlyIncomeError(error: { code?: string | null; message: string }): string {
  const m = error.message || ""
  if (error.code === "PGRST205" || error.code === "42P01" || m.includes("schema cache") || m.includes("income"))
    return "Tabel income belum ada — jalankan migrasi SQL 20261217000001 di Supabase SQL Editor."
  if (/URL|API key/i.test(m)) return "Konfigurasi Supabase (URL/API key) tidak terbaca di server."
  return m
}

export async function saveIncome(id: string | null, formData: IncomeFormData): Promise<{ error: string | null }> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: "Sesi login berakhir — logout lalu login lagi." }

    const parsed = incomeSchema.safeParse(formData)
    if (!parsed.success) return { error: parsed.error.errors[0]?.message || "Data tidak valid." }
    const v = parsed.data

    if (id) {
      const { error } = await supabase
        .from("income")
        .update({ tanggal: v.tanggal, sumber: v.sumber, nominal: v.nominal })
        .eq("id", id)
        .eq("user_id", user.id)
      if (error) return { error: friendlyIncomeError(error) }
    } else {
      const { error } = await supabase
        .from("income")
        .insert({ user_id: user.id, tanggal: v.tanggal, sumber: v.sumber, nominal: v.nominal })
        .select("id")
        .single()
      if (error) return { error: friendlyIncomeError(error) }
    }

    revalidatePath("/income")
    return { error: null }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
}

export async function deleteIncome(id: string): Promise<{ error: string | null }> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: "Sesi login berakhir — logout lalu login lagi." }
    const { error } = await supabase
      .from("income")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id)
    if (error) return { error: friendlyIncomeError(error) }
    revalidatePath("/income")
    return { error: null }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
}
