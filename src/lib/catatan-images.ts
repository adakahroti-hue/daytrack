// Helper gambar untuk tab Catatan — kompres + upload ke Supabase Storage.
// Bucket: "catatan-images" (publik). Folder per pengguna: <user_id>/<nama-file>.
// Client-only (createImageBitmap / canvas) — jangan dipanggil dari server action.

import { createClient } from "@/lib/supabase/client"

export const CATATAN_IMAGE_BUCKET = "catatan-images"

const MAX_DIMENSION = 1600 // sisi terpanjang setelah kompres (hemat storage)
const JPEG_QUALITY = 0.82
const MAX_BYTES = 8 * 1024 * 1024 // tolak sebelum diproses

/** Decode file gambar jadi bitmap, dengan fallback (beberapa format/heic hanya bisa lewat <img>). */
async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file)
  } catch {
    // fallback: lewat <img> + object URL
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      return img
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}

/**
 * Kompres gambar: perkecil sisi terpanjang ke MAX_DIMENSION dan simpan sebagai JPEG.
 * Mengembalikan blob hasil kompresi, atau file asli kalau kompresi justru lebih besar / gagal.
 */
export async function compressImage(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("File harus berupa gambar.")
  if (file.size > MAX_BYTES) throw new Error("Gambar terlalu besar (maks 8 MB).")

  let source: ImageBitmap | HTMLImageElement
  try {
    source = await decode(file)
  } catch {
    throw new Error("Gambar tidak bisa diproses — format mungkin belum didukung. Coba simpan ulang sebagai JPG/PNG.")
  }

  const w0 = "width" in source ? source.width : 0
  const h0 = "height" in source ? source.height : 0
  if (!w0 || !h0) throw new Error("Gambar tidak bisa dibaca.")

  const scale = Math.min(1, MAX_DIMENSION / Math.max(w0, h0))
  const w = Math.max(1, Math.round(w0 * scale))
  const h = Math.max(1, Math.round(h0 * scale))

  // Gambar kecil & sudah JPEG → kirim apa adanya (hindari recompressi ganda)
  if (scale === 1 && file.type === "image/jpeg" && file.size < 200 * 1024) return file

  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")
  if (!ctx) return file
  ctx.drawImage(source, 0, 0, w, h)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY))
  if (!blob) return file
  if (blob.size >= file.size) return file
  return blob
}

/** Upload gambar ke bucket, kembalikan URL publiknya. */
export async function uploadCatatanImage(file: File, userId: string): Promise<string> {
  const supabase = createClient()
  const blob = await compressImage(file)
  const ext = blob.type === "image/png" ? "png" : "jpg"
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`

  const { error } = await supabase.storage
    .from(CATATAN_IMAGE_BUCKET)
    .upload(path, blob, { contentType: blob.type || "image/jpeg", upsert: false })

  if (error) {
    const m = error.message || ""
    if (/row-level security|permission|403/i.test(m))
      throw new Error("Upload ditolak — jalankan SQL migrasi gambar catatan di Supabase dulu.")
    throw new Error(`Gagal mengunggah gambar: ${m}`)
  }

  const { data } = supabase.storage.from(CATATAN_IMAGE_BUCKET).getPublicUrl(path)
  return data.publicUrl
}

/** URL publik → path di dalam bucket (untuk menghapus file saat catatan dihapus). */
export function storagePathFromUrl(url: string): string | null {
  const marker = `/storage/v1/object/public/${CATATAN_IMAGE_BUCKET}/`
  const idx = url.indexOf(marker)
  if (idx === -1) return null
  const path = url.slice(idx + marker.length)
  return path ? decodeURIComponent(path) : null
}
