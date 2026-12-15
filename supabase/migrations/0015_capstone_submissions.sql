-- 1. Add requires_project toggle to modules
ALTER TABLE public.modules
  ADD COLUMN IF NOT EXISTS requires_project BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Create project_submissions table tied to enrollment_id
CREATE TABLE IF NOT EXISTS public.project_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id UUID REFERENCES public.enrollments(id) ON DELETE CASCADE NOT NULL,
  module_id UUID REFERENCES public.modules(id) ON DELETE CASCADE NOT NULL,
  repo_or_live_url TEXT NOT NULL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewer_feedback TEXT,
  reviewed_by UUID REFERENCES auth.users(id),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  UNIQUE (enrollment_id, module_id)
);

-- 3. Enable RLS
ALTER TABLE public.project_submissions ENABLE ROW LEVEL SECURITY;

-- Students can view and submit for their own enrollments
CREATE POLICY "Students manage own project submissions"
  ON public.project_submissions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.enrollments e
      WHERE e.id = project_submissions.enrollment_id
        AND e.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.enrollments e
      WHERE e.id = project_submissions.enrollment_id
        AND e.user_id = auth.uid()
    )
  );

-- Academy Admins (Super Admin, Software Director, Academic Director) can review all
CREATE POLICY "Academy admins manage all project submissions"
  ON public.project_submissions FOR ALL
  USING (
    public.is_super_admin()
    OR public.has_executive_office('Software Director')
    OR public.has_executive_office('Academic Director')
  );

-- 4. Trigger: Automatically insert into module_completions when approved
CREATE OR REPLACE FUNCTION public.handle_approved_project_submission()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'approved' AND (OLD.status IS DISTINCT FROM 'approved') THEN
    INSERT INTO public.module_completions (enrollment_id, module_id)
    VALUES (NEW.enrollment_id, NEW.module_id)
    ON CONFLICT (enrollment_id, module_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_project_submission_approved ON public.project_submissions;
CREATE TRIGGER on_project_submission_approved
  AFTER UPDATE ON public.project_submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_approved_project_submission();
