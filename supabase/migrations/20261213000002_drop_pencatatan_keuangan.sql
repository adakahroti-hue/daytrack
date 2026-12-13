-- ============================================================
-- DayTrack — HAPUS TAB Arus Kas + database-nya (tabel pencatatan_keuangan)
-- Jalankan: Supabase Dashboard -> SQL Editor -> New query -> RUN SEKALI
--
-- Catatan:
--  * Tabel lama `arus_kas` SUDAH di-drop sebelumnya (migrasi
--    20261115000002_drop_arus_kas.sql) — tab Arus Kas versi baru memakai
--    tabel `pencatatan_keuangan` (dibuat 20261115000003).
--  * Status data saat script ini ditulis: tabel berisi 0 BARIS
--    (dicek langsung via REST), jadi tidak ada catatan yang hilang.
--  * Tabel Sedekah (catatan_sedekah / catatan_sedekah_benefit) TIDAK disentuh.
--  * DROP TABLE TIDAK BISA DIBATALKAN.
-- ============================================================

-- ===== 1) Pengaman: batal kalau masih ada fungsi public yang membaca tabel ini =====
-- (pakai prosrc, BUKAN pg_get_functiondef — pola lama error 42809 di Supabase)
DO $$
DECLARE v_sisa text;
BEGIN
  SELECT COALESCE(string_agg(p.proname, ', '), '') INTO v_sisa
    FROM pg_proc p
   WHERE p.pronamespace = 'public'::regnamespace
     AND p.prosrc ILIKE '%pencatatan_keuangan%';

  IF v_sisa <> '' THEN
    RAISE EXCEPTION
      'GAGAL: masih ada fungsi public yang menyebut pencatatan_keuangan: %. '
      'Perbaiki fungsi itu dulu, baru jalankan script ini lagi.',
      v_sisa;
  END IF;
END $$;

-- ===== 2) Hapus tabel (index, trigger, RLS, realtime ikut terhapus) =====
DROP TABLE IF EXISTS public.pencatatan_keuangan CASCADE;

-- ===== 3) Cek cepat — hasilnya harus KOSONG (tabel sudah tidak ada) =====
SELECT table_name
  FROM information_schema.tables
 WHERE table_schema = 'public'
   AND table_name = 'pencatatan_keuangan';
