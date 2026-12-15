ALTER TABLE public.project_submissions
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE;

CREATE OR REPLACE FUNCTION public.get_featured_projects()
RETURNS TABLE (
  submission_id UUID,
  project_url TEXT,
  project_notes TEXT,
  submitted_at TIMESTAMPTZ,
  student_name TEXT,
  student_level TEXT,
  course_title TEXT,
  course_track TEXT,
  module_title TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    ps.id AS submission_id,
    ps.repo_or_live_url AS project_url,
    ps.notes AS project_notes,
    ps.submitted_at,
    p.full_name AS student_name,
    p.level AS student_level,
    c.title AS course_title,
    c.track AS course_track,
    m.title AS module_title
  FROM public.project_submissions ps
  JOIN public.enrollments e ON e.id = ps.enrollment_id
  JOIN public.profiles p ON p.id = e.user_id
  JOIN public.modules m ON m.id = ps.module_id
  JOIN public.courses c ON c.id = m.course_id
  WHERE ps.status = 'approved'
    AND ps.is_featured = TRUE
  ORDER BY ps.submitted_at DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_featured_projects() TO anon, authenticated;
