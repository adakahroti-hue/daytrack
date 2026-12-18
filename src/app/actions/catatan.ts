"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { CATATAN_IMAGE_BUCKET, storagePathFromUrl } from "@/lib/catatan-images"

const catatanSchema = z.object({
  judul: z.string().min(1, "Judul wajib diisi"),
  isi: z.string().min(1, "Isi wajib diisi"),
  warna: z.string().default("slate"),
  label: z.string().max(200, "Maksimal 200 karakter").optional().default(""),
  // URL gambar hasil upload ke bucket "catatan-images"
  images: z.array(z.string().max(2048)).max(20).default([]),
})

export type CatatanFormData = z.infer<typeof catatanSchema>

export interface CatatanEntry {
  id: string
  user_id: string
  judul: string
  isi: string
  label: string
  warna: string
  images?: string[] | null
  created_at: string
  updated_at: string
}

export async function createCatatan(formData: CatatanFormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("Unauthorized")

  const validated = catatanSchema.parse(formData)
  const base = {
    user_id: user.id,
    judul: validated.judul,
    isi: validated.isi,
    warna: validated.warna,
    label: validated.label ?? "",
  }
  let { data, error } = await supabase
    .from("catatan")
    .insert({ ...base, images: validated.images })
    .select()
    .single()
  // Kolom images belum ada (migrasi belum dijalankan) → ulangi tanpa kolom itu
  if (error && error.code === "42703") {
    const retry = await supabase.from("catatan").insert(base).select().single()
    data = retry.data
    error = retry.error
  }
  if (error) throw new Error(error.message)
  revalidatePath("/catatan")
  return { data, error: null }
}

export async function updateCatatan(id: string, formData: { judul?: string; isi?: string; warna?: string; label?: string; images?: string[] }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("Unauthorized")

  const updateData: Record<string, unknown> = {}
  if (formData.judul !== undefined) updateData.judul = formData.judul
  if (formData.isi !== undefined) updateData.isi = formData.isi
  if (formData.warna !== undefined) updateData.warna = formData.warna
  if (formData.label !== undefined) updateData.label = formData.label
  if (formData.images !== undefined) updateData.images = formData.images

  let { data, error } = await supabase
    .from("catatan")
    .update(updateData)
    .eq("id", id)
    .eq("user_id", user.id)
    .select()
    .single()
  // Kolom images belum ada (migrasi belum dijalankan) → ulangi tanpa kolom itu
  if (error && error.code === "42703" && "images" in updateData) {
    const { images: _drop, ...rest } = updateData
    const retry = await supabase
      .from("catatan")
      .update(rest)
      .eq("id", id)
      .eq("user_id", user.id)
      .select()
      .single()
    data = retry.data
    error = retry.error
  }
  if (error) throw new Error(error.message)
  revalidatePath("/catatan")
  return { data, error: null }
}

export async function deleteCatatan(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("Unauthorized")
  // Bersihkan file gambar ikut terhapus supaya bucket tak menumpuk
  try {
    const { data: row } = await supabase.from("catatan").select("images").eq("id", id).eq("user_id", user.id).single()
    const urls = Array.isArray(row?.images) ? (row.images as string[]) : []
    const paths = urls.map(storagePathFromUrl).filter((p): p is string => !!p)
    if (paths.length > 0) await supabase.storage.from(CATATAN_IMAGE_BUCKET).remove(paths)
  } catch { /* best-effort: catatan tetap terhapus walau pembersihan gagal */ }
  const { error } = await supabase.from("catatan").delete().eq("id", id).eq("user_id", user.id)
  if (error) throw new Error(error.message)
  revalidatePath("/catatan")
  return { error: null }
}

export async function getCatatanAll() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("Unauthorized")
  const { data, error } = await supabase
    .from("catatan")
    // select("*"): aman sebelum & sesudah kolom images ada (select kolom eksplisit
    // akan error 42703 kalau migrasi belum jalan)
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
  if (error) throw new Error(error.message)
  return data || []
}
