-- ============================================================
-- DayTrack — HAPUS TAB Makan + database-nya
-- Jalankan di: Supabase Dashboard → SQL Editor → New query → RUN SEKALI
--
-- PERHATIAN: DROP TABLE TIDAK BISA DIBATALKAN. Seluruh catatan jam makan
-- (pagi/siang/malam) ikut hilang permanen.
-- ============================================================

-- ===== 0) Pengaman: pastikan tidak ada fungsi lain yang masih membaca
--         tabel ini. Kalau get_overview_data masih menyebut "makan",
--         DROP akan merusak tab Overview — jadi proses DIBATALKAN dulu.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND pg_get_functiondef(p.oid) ILIKE '%makan%'
  ) THEN
    RAISE EXCEPTION
      'GAGAL: masih ada fungsi public yang mereferensikan tabel makan. '
      'Recreate fungsi itu TANPA referensi makan dulu, baru jalankan script ini lagi.';
  END IF;
END $$;

-- ===== 1) Hapus tabel Makan (index, trigger, RLS policy ikut terhapus) =====
DROP TABLE IF EXISTS public.makan CASCADE;

-- ===== 2) Cek cepat (opsional — harus keluar kosong): =====
-- select table_name from information_schema.tables
--  where table_schema='public' and table_name='makan';
