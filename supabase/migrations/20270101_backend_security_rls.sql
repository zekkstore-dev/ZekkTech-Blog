-- =============================================================================
-- ZekkTech Blog — Tahap 1: Hardening Keamanan Backend & RLS Supabase
-- =============================================================================
-- Cara menjalankan:
-- 1. Buka Supabase Dashboard -> SQL Editor -> New Query
-- 2. Tempel seluruh isi file ini lalu klik Run (aman dijalankan ulang / idempotent)
--
-- Apa yang diperbaiki skrip ini:
-- 1. Menutup kebocoran `comments.user_email` ke publik (cabut SELECT & INSERT anon)
-- 2. Mencegah bypass Cloudflare Turnstile (cabut INSERT anon pada comments,
--    subscribers, dan page_views — semua tulis publik wajib lewat API Next.js)
-- 3. Mengunci tabel `login_attempts` & menambah kolom `ip_address` khusus service_role
-- 4. Membuat tabel `api_rate_limits` khusus service_role untuk IP rate limiting
-- 5. Mengetatkan policy admin agar wajib punya `app_metadata.role = 'admin'`
-- 6. Mengamankan trigger `increment_post_views()` (SECURITY DEFINER) dan mencabut
--    akses anon pada RPC `check_is_subscriber` (mencegah enumerasi email publik)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Helper: cek apakah JWT user adalah Admin resmi (diset lewat service_role)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_zekk_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', FALSE);
$$;

-- -----------------------------------------------------------------------------
-- 2. Tabel `login_attempts` & `api_rate_limits` (khusus service_role)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.login_attempts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL,
  ip_address TEXT,
  attempted_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.login_attempts
  ADD COLUMN IF NOT EXISTS ip_address TEXT;

CREATE INDEX IF NOT EXISTS idx_login_attempts_email_time
  ON public.login_attempts (email, attempted_at DESC);

CREATE INDEX IF NOT EXISTS idx_login_attempts_ip_time
  ON public.login_attempts (ip_address, attempted_at DESC);

ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;

-- Hapus semua policy lama pada login_attempts agar anon & authenticated tidak bisa baca/tulis
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'login_attempts'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.login_attempts', pol.policyname);
  END LOOP;
END $$;

-- Tabel rate limit server-side untuk /api/comments, /api/subscribe, /admin-zt/login
CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  scope TEXT NOT NULL,
  identifier TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_api_rate_limits_lookup
  ON public.api_rate_limits (scope, identifier, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_api_rate_limits_created
  ON public.api_rate_limits (created_at);

ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'api_rate_limits'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.api_rate_limits', pol.policyname);
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 3. Tabel `comments`: tutup kebocoran user_email & cegah bypass Turnstile
--    - Publik membaca komentar disetujui via Server ISR (tanpa user_email)
--    - Publik mengirim komentar wajib lewat POST /api/comments (Turnstile + Rate Limit)
--    - Admin resmi boleh membaca, menyetujui, dan menghapus komentar
-- -----------------------------------------------------------------------------
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'comments'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.comments', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "Admins manage comments"
  ON public.comments
  FOR ALL
  TO authenticated
  USING (public.is_zekk_admin())
  WITH CHECK (public.is_zekk_admin());

-- -----------------------------------------------------------------------------
-- 4. Tabel `subscribers`: cegah bypass Turnstile & lindungi privasi email
--    - Publik mendaftar/berhenti wajib lewat /api/subscribe & /api/unsubscribe
--    - Admin resmi boleh membaca, mengubah status, dan menghapus subscriber
-- -----------------------------------------------------------------------------
ALTER TABLE public.subscribers ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'subscribers'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.subscribers', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "Admins manage subscribers"
  ON public.subscribers
  FOR ALL
  TO authenticated
  USING (public.is_zekk_admin())
  WITH CHECK (public.is_zekk_admin());

-- -----------------------------------------------------------------------------
-- 5. Tabel `page_views`: cegah bot flood langsung lewat anon key
--    - Pencatatan views wajib lewat POST /api/views (bot filter + IP cooldown)
--    - Admin resmi boleh membaca statistik page_views
-- -----------------------------------------------------------------------------
ALTER TABLE public.page_views ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'page_views'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.page_views', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "Admins read page_views"
  ON public.page_views
  FOR SELECT
  TO authenticated
  USING (public.is_zekk_admin());

-- -----------------------------------------------------------------------------
-- 6. Tabel `posts` & `site_settings`: publik tetap baca, tulis khusus admin resmi
-- -----------------------------------------------------------------------------
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'posts'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.posts', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "Public can read published posts"
  ON public.posts
  FOR SELECT
  USING (published = true);

CREATE POLICY "Admins manage posts"
  ON public.posts
  FOR ALL
  TO authenticated
  USING (public.is_zekk_admin())
  WITH CHECK (public.is_zekk_admin());

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'site_settings'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.site_settings', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "Public can read site_settings"
  ON public.site_settings
  FOR SELECT
  USING (true);

CREATE POLICY "Admins manage site_settings"
  ON public.site_settings
  FOR ALL
  TO authenticated
  USING (public.is_zekk_admin())
  WITH CHECK (public.is_zekk_admin());

-- -----------------------------------------------------------------------------
-- 7. Trigger `increment_post_views()` aman dengan SECURITY DEFINER
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.increment_post_views()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.post_id IS NOT NULL THEN
    UPDATE public.posts
    SET views = COALESCE(views, 0) + 1
    WHERE id = NEW.post_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_page_view_insert ON public.page_views;
CREATE TRIGGER on_page_view_insert
  AFTER INSERT ON public.page_views
  FOR EACH ROW
  EXECUTE FUNCTION public.increment_post_views();

-- -----------------------------------------------------------------------------
-- 8. Amankan RPC `check_is_subscriber`: cegah enumerasi email oleh publik/anon
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_is_subscriber(check_email TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM public.subscribers
    WHERE LOWER(TRIM(email)) = LOWER(TRIM(check_email))
      AND COALESCE(status, 'active') = 'active'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_is_subscriber(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_is_subscriber(TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.check_is_subscriber(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.check_is_subscriber(TEXT) TO authenticated;
