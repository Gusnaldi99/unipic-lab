-- ==============================================================================
-- UNIPIC LAB - SUPABASE DATABASE SCHEMA
-- Jalankan query ini di: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ==============================================================================

-- 1. TABEL BRANDS (KLIEN AGIS)
CREATE TABLE IF NOT EXISTS public.brands (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  category TEXT DEFAULT 'General Business',
  social_url TEXT,
  references_text TEXT,
  mandatory_hashtags TEXT[] DEFAULT '{}',
  quota_total INTEGER DEFAULT 15,
  quota_video INTEGER DEFAULT 10,
  quota_graphic INTEGER DEFAULT 5,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. TABEL CONTENT_CARDS (KARTU KONTEN KALENDER & PIPELINE)
CREATE TABLE IF NOT EXISTS public.content_cards (
  id TEXT PRIMARY KEY,
  brand_id TEXT NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  week TEXT DEFAULT 'Week 1',
  format TEXT DEFAULT 'Video',
  platform TEXT DEFAULT 'IG Reels & TikTok',
  pillar TEXT DEFAULT 'Edukasi',
  caption TEXT,
  caption_snippet TEXT,
  notes TEXT,
  status TEXT DEFAULT 'ide',
  due_date TEXT NOT NULL,
  assignee_name TEXT DEFAULT 'Internal Team',
  assignee_role TEXT DEFAULT 'Creator',
  assignee_avatar_bg TEXT DEFAULT '#4338E8',
  link_ref TEXT,
  link_asset TEXT,
  link_hasil TEXT,
  updated_by TEXT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Migrasi tambahan untuk tabel yang sudah ada sebelumnya
ALTER TABLE public.content_cards ADD COLUMN IF NOT EXISTS updated_by TEXT;
ALTER TABLE public.content_cards ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- 3. TABEL PROFILES (AKUN TIM SUPABASE AUTH)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT NOT NULL,
  role TEXT DEFAULT 'Creator / Editor',
  avatar_bg TEXT DEFAULT '#3B6EF5',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. ENABLE ROW LEVEL SECURITY (RLS) & POLICY AKSES PUBLIK / INTERNAL
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Policy untuk mengizinkan akses (tim internal)
DROP POLICY IF EXISTS "Public access for brands" ON public.brands;
CREATE POLICY "Public access for brands" ON public.brands
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access for content_cards" ON public.content_cards;
CREATE POLICY "Public access for content_cards" ON public.content_cards
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access for profiles" ON public.profiles;
CREATE POLICY "Public access for profiles" ON public.profiles
  FOR ALL USING (true) WITH CHECK (true);

-- 5. TRIGGER & SYNC OTOMATIS DARI auth.users KE public.profiles
-- Masukkan akun yang sudah terdaftar di auth.users ke public.profiles
INSERT INTO public.profiles (id, email, full_name, role)
SELECT 
  id, 
  email, 
  COALESCE(raw_user_meta_data->>'full_name', split_part(email, '@', 1)),
  'Tim Internal'
FROM auth.users
ON CONFLICT (id) DO UPDATE 
SET 
  email = EXCLUDED.email,
  full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name);

-- Trigger untuk akun baru saat mendaftar lewat auth.signUp
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    'Tim Internal'
  )
  ON CONFLICT (id) DO UPDATE
  SET 
    email = EXCLUDED.email,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name);
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 6. TABEL CLIENT_REPORTS (ARSIP LAPORAN BULANAN KLIEN + AUTO-MOM LINTAS TIM)
CREATE TABLE IF NOT EXISTS public.client_reports (
  id TEXT PRIMARY KEY,
  brand_id TEXT NOT NULL,
  period_label TEXT NOT NULL,
  status TEXT DEFAULT 'draft',
  payload JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.client_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access for client_reports" ON public.client_reports;
CREATE POLICY "Public access for client_reports" ON public.client_reports
  FOR ALL USING (true) WITH CHECK (true);
