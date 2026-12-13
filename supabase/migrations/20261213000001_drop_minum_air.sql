-- ============================================================
-- DayTrack — HAPUS TAB Minum Air + database-nya (tabel minum_air)
-- Jalankan di: Supabase Dashboard → SQL Editor → New query → RUN SEKALI
--
-- PERHATIAN: DROP TABLE TIDAK BISA DIBATALKAN. Seluruh catatan minum air
-- ikut hilang permanen (backup JSON sudah dibuat sebelumnya di
-- workspace/logs/minum_air-backup-20261213.json — 335 baris).
--
-- Urutan AMAN (WAJIB seperti ini):
--   1) RPC get_overview_data di-RECREATE dulu TANPA field 'water'
--      (kalau tabel di-drop duluan, tab Overview bisa error total,
--       karena RPC-nya STABLE tapi query-nya mati)
--   2) Pengaman: pastikan tidak ada fungsi lain yang masih membaca tabel ini
--   3) Baru tabelnya dihapus (index, trigger, RLS policy, realtime ikut terhapus)
-- ============================================================

-- ===== 1) RPC Overview tanpa 'water' =====
CREATE OR REPLACE FUNCTION public.get_overview_data(p_start date, p_end date)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
SELECT jsonb_build_object(
  'prayer',  (SELECT COALESCE(jsonb_agg(t), '[]'::jsonb) FROM sholat_wajib t WHERE t.user_id = auth.uid() AND t.tanggal >= p_start AND t.tanggal <= p_end),
  'quran',   (SELECT COALESCE(jsonb_agg(t), '[]'::jsonb) FROM quran t WHERE t.user_id = auth.uid() AND t.tanggal >= p_start AND t.tanggal <= p_end),
  'sunnah',  (SELECT COALESCE(jsonb_agg(t), '[]'::jsonb) FROM sholat_sunnah t WHERE t.user_id = auth.uid() AND t.tanggal >= p_start AND t.tanggal <= p_end),
  'pmo',     (SELECT COALESCE(jsonb_agg(t), '[]'::jsonb) FROM pmo t WHERE t.user_id = auth.uid() AND t.tanggal >= p_start AND t.tanggal <= p_end),
  'pmo_all', (SELECT COALESCE(jsonb_agg(t), '[]'::jsonb) FROM pmo t WHERE t.user_id = auth.uid()),
  'tidur',   (SELECT COALESCE(jsonb_agg(t), '[]'::jsonb) FROM tidur t WHERE t.user_id = auth.uid() AND t.tanggal >= p_start AND t.tanggal <= p_end),
  'masalah', (SELECT COALESCE(jsonb_agg(t), '[]'::jsonb) FROM refleksi t WHERE t.user_id = auth.uid())
)
$$;

GRANT EXECUTE ON FUNCTION public.get_overview_data(date, date) TO authenticated;

-- ===== 2) Pengaman: batal kalau masih ada fungsi lain yang membaca minum_air =====
-- REVISI: versi pertama memakai pg_get_functiondef(p.oid) dan GAGAL di Supabase
-- dengan error 42809 "array_agg/max is an aggregate function" — fungsi bawaan
-- Postgres itu memang error saat barisnya adalah fungsi AGREGAT (sum/max/array_agg),
-- dan query-nya menelusuri seluruh pg_proc sehingga pasti ketemu. Diverifikasi
-- lokal di PostgreSQL 16.16 (reproduksi identik), lalu diganti ke kolom prosrc.
DO $$
DECLARE
  v_sisa text;
BEGIN
  SELECT COALESCE(string_agg(p.proname, ', '), '') INTO v_sisa
    FROM pg_proc p
   WHERE p.pronamespace = 'public'::regnamespace
     AND p.prosrc ILIKE '%minum_air%';

  IF v_sisa <> '' THEN
    RAISE EXCEPTION
      'GAGAL: masih ada fungsi public yang menyebut minum_air: %. '
      'Recreate fungsi itu TANPA referensi minum_air dulu, baru jalankan script ini lagi.',
      v_sisa;
  END IF;
END $$;

-- ===== 3) Hapus tabel Minum Air =====
DROP TABLE IF EXISTS public.minum_air CASCADE;

-- ===== 4) Cek cepat (opsional — harus keluar kosong): =====
-- select table_name from information_schema.tables
--  where table_schema='public' and table_name='minum_air';
