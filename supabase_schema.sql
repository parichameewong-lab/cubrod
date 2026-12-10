-- ==============================================================================
-- CLUBROD Database Schema for Supabase (Prefix: clubrod_*)
-- ปลอดภัย 100% สามารถรันใน Supabase เดียวกับ kaitong ได้โดยไม่ชนกับตารางเดิม
-- ==============================================================================

-- 1. Master Car Features (ออฟชั่นและคุณสมบัติรถยนต์ส่วนกลาง)
CREATE TABLE IF NOT EXISTS public.clubrod_car_features (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL DEFAULT 'comfort',
    icon TEXT DEFAULT '✓',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Advertisers (เต็นท์รถ / ผู้ลงประกาศ)
CREATE TABLE IF NOT EXISTS public.clubrod_advertisers (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    store_name TEXT NOT NULL,
    owner_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    line TEXT,
    province TEXT NOT NULL,
    address TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    storefront_image_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Agents (นายหน้า Affiliate)
CREATE TABLE IF NOT EXISTS public.clubrod_agents (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    line TEXT,
    province TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    payout_type TEXT DEFAULT 'promptpay',
    payout_account TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Cars (รายการรถยนต์)
CREATE TABLE IF NOT EXISTS public.clubrod_cars (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    advertiser_id TEXT REFERENCES public.clubrod_advertisers(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    brand TEXT NOT NULL,
    model TEXT NOT NULL,
    submodel TEXT,
    year INTEGER NOT NULL,
    price NUMERIC NOT NULL,
    down_payment NUMERIC DEFAULT 0,
    monthly_payment NUMERIC DEFAULT 0,
    mileage INTEGER DEFAULT 0,
    gear TEXT DEFAULT 'อัตโนมัติ',
    fuel TEXT DEFAULT 'เบนซิน',
    color TEXT,
    license_plate TEXT,
    province TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'sold', 'hidden')),
    is_clubrod_choice BOOLEAN DEFAULT FALSE,
    commission_total NUMERIC DEFAULT 0,
    commission_agent NUMERIC DEFAULT 0,
    images JSONB DEFAULT '[]'::jsonb,
    features JSONB DEFAULT '[]'::jsonb,
    inspection_pdf_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Leads (ข้อมูลลูกค้าและสถานะการขาย)
CREATE TABLE IF NOT EXISTS public.clubrod_leads (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    car_id TEXT REFERENCES public.clubrod_cars(id) ON DELETE SET NULL,
    agent_code TEXT NOT NULL DEFAULT 'PLATFORM',
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    line TEXT,
    contact_time TEXT DEFAULT '13:00–16:00 น.',
    lead_status TEXT NOT NULL DEFAULT 'ใหม่' CHECK (lead_status IN ('ใหม่', 'กำลังติดตาม', 'นัดดูรถ', 'ไม่สำเร็จ')),
    sale_status TEXT NOT NULL DEFAULT 'สนใจรถ' CHECK (sale_status IN ('สนใจรถ', 'จอง', 'ไฟแนนซ์', 'ส่งมอบสำเร็จ', 'ยกเลิก', 'ไฟแนนซ์ไม่ผ่าน', 'รถขายแล้ว')),
    payout_status TEXT NOT NULL DEFAULT 'ยังไม่เกิดสิทธิ์' CHECK (payout_status IN ('ยังไม่เกิดสิทธิ์', 'รอตรวจสอบ', 'โอนเงินสำเร็จแล้ว')),
    commission_amount NUMERIC DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Chat Conversations (ระบบแชตสด)
CREATE TABLE IF NOT EXISTS public.clubrod_chats (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    car_id TEXT,
    agent_code TEXT DEFAULT 'PLATFORM',
    customer_name TEXT,
    customer_phone TEXT,
    car_title TEXT,
    last_message TEXT,
    messages JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Agent Shared Cars (ประวัติรถที่นายหน้าแชร์ พร้อมยอดคลิกและยอดวิว)
CREATE TABLE IF NOT EXISTS public.clubrod_agent_shares (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    agent_code TEXT NOT NULL,
    car_id TEXT NOT NULL REFERENCES public.clubrod_cars(id) ON DELETE CASCADE,
    share_count INTEGER NOT NULL DEFAULT 1,
    click_count INTEGER NOT NULL DEFAULT 0,
    view_count INTEGER NOT NULL DEFAULT 0,
    last_shared_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_clicked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (agent_code, car_id)
);

CREATE OR REPLACE FUNCTION public.clubrod_track_share_event(
    p_agent_code TEXT,
    p_car_id TEXT,
    p_event_type TEXT
)
RETURNS public.clubrod_agent_shares
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    v_row public.clubrod_agent_shares;
BEGIN
    IF p_event_type = 'share' THEN
        INSERT INTO public.clubrod_agent_shares (
            agent_code, car_id, share_count, click_count, view_count, last_shared_at, updated_at
        )
        VALUES (
            p_agent_code, p_car_id, 1, 0, 0, NOW(), NOW()
        )
        ON CONFLICT (agent_code, car_id) DO UPDATE SET
            share_count = public.clubrod_agent_shares.share_count + 1,
            last_shared_at = NOW(),
            updated_at = NOW()
        RETURNING * INTO v_row;
    ELSIF p_event_type = 'click' THEN
        INSERT INTO public.clubrod_agent_shares (
            agent_code, car_id, share_count, click_count, view_count, last_shared_at, last_clicked_at, updated_at
        )
        VALUES (
            p_agent_code, p_car_id, 1, 1, 1, NOW(), NOW(), NOW()
        )
        ON CONFLICT (agent_code, car_id) DO UPDATE SET
            click_count = public.clubrod_agent_shares.click_count + 1,
            view_count = public.clubrod_agent_shares.view_count + 1,
            last_clicked_at = NOW(),
            updated_at = NOW()
        RETURNING * INTO v_row;
    ELSIF p_event_type = 'view' THEN
        INSERT INTO public.clubrod_agent_shares (
            agent_code, car_id, share_count, click_count, view_count, last_shared_at, last_clicked_at, updated_at
        )
        VALUES (
            p_agent_code, p_car_id, 1, 0, 1, NOW(), NOW(), NOW()
        )
        ON CONFLICT (agent_code, car_id) DO UPDATE SET
            view_count = public.clubrod_agent_shares.view_count + 1,
            updated_at = NOW()
        RETURNING * INTO v_row;
    END IF;

    RETURN v_row;
END;
$$;

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE public.clubrod_car_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clubrod_advertisers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clubrod_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clubrod_cars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clubrod_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clubrod_chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clubrod_agent_shares ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read on features" ON public.clubrod_car_features;
CREATE POLICY "Allow public read on features" ON public.clubrod_car_features FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read on advertisers" ON public.clubrod_advertisers;
CREATE POLICY "Allow public read on advertisers" ON public.clubrod_advertisers FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read on agents" ON public.clubrod_agents;
CREATE POLICY "Allow public read on agents" ON public.clubrod_agents FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read on cars" ON public.clubrod_cars;
CREATE POLICY "Allow public read on cars" ON public.clubrod_cars FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read/write on leads" ON public.clubrod_leads;
CREATE POLICY "Allow public read/write on leads" ON public.clubrod_leads FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read/write on chats" ON public.clubrod_chats;
CREATE POLICY "Allow public read/write on chats" ON public.clubrod_chats FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read/write on agent shares" ON public.clubrod_agent_shares;
CREATE POLICY "Allow public read/write on agent shares" ON public.clubrod_agent_shares FOR ALL USING (true) WITH CHECK (true);

-- ==============================================================================
-- Initial Seed Data (ตัวเลือกออฟชั่นเริ่มต้น)
-- ==============================================================================
INSERT INTO public.clubrod_car_features (name, category, icon)
VALUES
  ('เบาะหนังปรับไฟฟ้า', 'comfort', '💺'),
  ('ระบบดันหลังไฟฟ้า (Lumbar Support)', 'comfort', '💺'),
  ('ระบบปรับอากาศอัตโนมัติแยกซ้าย-ขวา', 'comfort', '❄️'),
  ('ช่องแอร์สำหรับผู้โดยสารตอนหลัง', 'comfort', '❄️'),
  ('กุญแจ Smart Keyless Entry', 'comfort', '🔑'),
  ('ปุ่มสตาร์ทเครื่องยนต์ Push Start', 'comfort', '🔘'),
  ('กระจกมองข้างพับ/ปรับไฟฟ้าพร้อมไฟเลี้ยว', 'comfort', '🪟'),
  ('พวงมาลัยมัลติฟังก์ชันหุ้มหนัง', 'comfort', '🏎️'),
  ('หลังคาซันรูฟ / พานอรามิคซันรูฟ', 'comfort', '☀️'),
  ('หน้าจอเครื่องเสียงระบบสัมผัส', 'entertainment', '📺'),
  ('รองรับ Apple CarPlay / Android Auto', 'entertainment', '📱'),
  ('ระบบนำทาง Navigation System', 'entertainment', '🗺️'),
  ('ลำโพงรอบทิศทางระดับพรีเมียม', 'entertainment', '📻'),
  ('แท่นชาร์จโทรศัพท์ไร้สาย (Wireless Charger)', 'entertainment', '⚡'),
  ('ช่องเชื่อมต่อ USB-C / Type-A', 'entertainment', '🔌'),
  ('ถุงลมนิรภัยรอบคัน (SRS Airbags)', 'safety', '🛡️'),
  ('ระบบเบรก ABS / EBD / BA', 'safety', '🛑'),
  ('ระบบควบคุมเสถียรภาพการทรงตัว (VSA/ESP)', 'safety', '🛡️'),
  ('ระบบช่วยออกตัวบนทางลาดชัน (HSA)', 'safety', '🛡️'),
  ('กล้องมองภาพขณะถอยจอดพร้อมเส้นกะระยะ', 'safety', '📷'),
  ('กล้องมองภาพรอบทิศทาง 360 องศา', 'safety', '📷'),
  ('เซนเซอร์กะระยะช่วยจอด หน้า-หลัง', 'safety', '📡'),
  ('ระบบเตือนมุมอับสายตา (BSM)', 'safety', '👁️'),
  ('ระบบเตือนเมื่อออกนอกเลน (LDW/LKA)', 'safety', '🛣️'),
  ('ระบบเตือนการชนด้านหน้าพร้อมเบรกอัตโนมัติ', 'safety', '⚠️'),
  ('ระบบควบคุมความเร็วอัตโนมัติแบบแปรผัน (ACC)', 'performance', '🏎️'),
  ('แป้นเปลี่ยนเกียร์ที่พวงมาลัย (Paddle Shift)', 'performance', '🕹️'),
  ('โหมดการขับขี่ Eco / Normal / Sport', 'performance', '⚡'),
  ('ไฟหน้า Projector Lens แบบ LED', 'appearance', '💡'),
  ('ไฟส่องสว่างเวลากลางวัน Daytime Running Lights', 'appearance', '💡'),
  ('ไฟท้ายแบบ LED Light Guiding', 'appearance', '💡'),
  ('ล้ออัลลอยแท้ศูนย์ตกแต่งสปอร์ต', 'appearance', '🛞'),
  ('สปอยเลอร์หลังพร้อมไฟเบรกดวงที่ 3', 'appearance', '🚘'),
  ('ชุดแต่งสเกิร์ตรอบคัน', 'appearance', '✨')
ON CONFLICT (name) DO NOTHING;

-- ==============================================================================
-- FOREIGN KEY INDEXES & SUPABASE STORAGE BUCKET ('clubrod-media')
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_clubrod_cars_advertiser_id ON public.clubrod_cars(advertiser_id);
CREATE INDEX IF NOT EXISTS idx_clubrod_leads_car_id ON public.clubrod_leads(car_id);
CREATE INDEX IF NOT EXISTS idx_clubrod_agent_shares_car_id ON public.clubrod_agent_shares(car_id);
CREATE INDEX IF NOT EXISTS idx_clubrod_agent_shares_agent_recent ON public.clubrod_agent_shares(agent_code, last_shared_at DESC);

INSERT INTO storage.buckets (id, name, public)
VALUES ('clubrod-media', 'clubrod-media', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Allow public read clubrod-media" ON storage.objects;
CREATE POLICY "Allow public read clubrod-media" ON storage.objects
  FOR SELECT USING (bucket_id = 'clubrod-media');

DROP POLICY IF EXISTS "Allow public insert clubrod-media" ON storage.objects;
CREATE POLICY "Allow public insert clubrod-media" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'clubrod-media');

DROP POLICY IF EXISTS "Allow public update clubrod-media" ON storage.objects;
CREATE POLICY "Allow public update clubrod-media" ON storage.objects
  FOR UPDATE USING (bucket_id = 'clubrod-media') WITH CHECK (bucket_id = 'clubrod-media');

