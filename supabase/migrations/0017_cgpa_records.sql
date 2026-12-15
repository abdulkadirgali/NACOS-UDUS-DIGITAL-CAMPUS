CREATE TABLE IF NOT EXISTS public.cgpa_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  semester_label TEXT NOT NULL,
  courses JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_units INTEGER NOT NULL DEFAULT 0,
  total_points INTEGER NOT NULL DEFAULT 0,
  gpa NUMERIC(3, 2) NOT NULL DEFAULT 0.00,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, semester_label)
);

ALTER TABLE public.cgpa_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students manage own cgpa records" ON public.cgpa_records;
CREATE POLICY "Students manage own cgpa records"
  ON public.cgpa_records FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
