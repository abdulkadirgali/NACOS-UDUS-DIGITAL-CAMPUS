# NACOS UDUS Digital Campus — Project Handoff

## Project Identity & Budget

**Project Name:** NACOS UDUS Digital Campus  
**Stack:** React + Vite + Tailwind CSS + Supabase (PostgreSQL, Auth, Storage) + Cloudflare Pages  
**Budget:** $0/month (100% free-tier architecture)  
**Deployment:** Static site on Cloudflare Pages  
**File Storage Strategy:** Study materials can be shared as external links or uploaded to the private Supabase `materials` bucket (up to 10 MB per file). External sharing permissions are controlled by the external provider.

## Audience & Dual Onboarding Rules

### NACOS UDUS Students (Student Portal & Campus Tools)
- **Departments:** Computer Science (`12101`), Software Engineering (`12106`), Cybersecurity (`12107`)
- **Registration:** `/student/register` — collects Full Name, Email, Password, UDUS Admission Number; checks the exact number and name against the administrator's roster on the server
- **Admission Number Regex:** `^\d{2}(12101|12106|12107)\d{3}$` (e.g., `2512106001`)
- **Auto-extracted:** `entry_year` (first 2 digits), `department` (digits 3–5)
- **New student status:** one matching name token activates an unclaimed roster entry automatically. Missing, mismatched or already claimed entries create a pending account. Email confirmation still follows the Supabase Auth configuration.
- **Pending accounts:** may use CBT, complaints and materials for the cohort derived from their submitted admission number; other student and Academy features remain unavailable. A representative may review their own cohort, while academic administrators may review all cohorts.
- **Existing pending accounts:** adding a matching roster entry activates a single eligible match. If several applications match the same number, they remain pending for manual review.

### External Academy Learners ("Outsiders")
- **Application:** `/academy/apply` — completely separate public form outside student login flow
- **Fields:** Full Name, Email, Phone/WhatsApp, Chosen Track, Learning Goal (no admission number)
- **Approval:** Approved by Academy/Software Director → account created/activated with `role_type = 'outsider'`, `status = 'active'`
- **Access:** NACOS Academy only — all UDUS student tools hidden

## 4-Tier RBAC & Governance Rules

### Tier 1 — Permanent Platform Maintainers (3 Super Admins)
- Stored in `super_admins` table, fixed to the 3 core app builders
- PostgreSQL trigger prevents deletion, demotion, or suspension of these 3 builder accounts
- Super Admins can update their own `full_name`, `avatar_url`, `phone`, `bio` but NOT `role_type` or `status`
- Full access to global feature kill-switches (`feature_flags`), system settings and audit logs (`security_events`)

### Tier 2 — Annual Elected Executives (16 NACOS UDUS Offices)
- Managed via `executive_offices` table (`office_rank` 1–16, `office_title`, `holder_user_id`, `photo_url`, `manifesto`)
- **Software Director & Academic Director:** Manage Academy courses, CBT question banks, Resource Centre links, student admission verifications, outsider applications
- **All active office holders:** Create and manage public announcements. The PRO can also manage events.
- **Welfare Director:** View and respond to private student complaints/support tickets
- **President & General Secretary:** Read-only oversight across verification queues and complaints
- **All 16 Offices:** Displayed in Public Executive Directory with verified badges

### Tier 3 — Cohort Moderators (Class Representatives)
- Scoped strictly to specific `department` + `level` (`100L`–`400L`)
- Can update their official WhatsApp/Telegram class invite link and approve or reject pending students in their own cohort

### Tier 4 — End Users
- **Verified Students:** Full Portal + Academy access
- **Approved Outsiders:** Academy access only

## What Is Already Completed

### Database Schema (`supabase/migrations/0001_initial_schema.sql`)
- 23 tables: `profiles`, `super_admins`, `executive_offices`, `cohort_moderators`, `announcements`, `events`, `feature_flags`, `security_events`, `courses`, `modules`, `lessons`, `enrollments`, `module_completions`, `certificates`, `leaderboard_optins`, `cbt_exams`, `cbt_questions`, `cbt_answers`, `cbt_attempts`, `resources`, `complaints`, `class_links`, `academy_applications`
- 40+ RLS policies with security definer helper functions (`public.is_super_admin()`, `public.has_executive_office()`) to prevent infinite recursion (42P17)
- Tier 1 super-admin immutable triggers (`prevent_super_admin_modification()`, `protect_super_admins_table()`)
- Audit logging trigger (`audit_profile_changes()` with security definer)
- Auto-profile creation on auth signup (`on_auth_user_created()`)
- Secure `submit_cbt_attempt()` RPC function — scores computed server-side, correct answers in `cbt_answers` with RLS blocking all browser SELECT
- Indexes on all frequently queried columns

### Frontend (`src/`) — Verified with `npm run build` (0 errors)
- `src/lib/supabase.js` — Supabase client singleton
- `src/contexts/AuthContext.jsx` — Auth + profile + super_admin context
- `src/hooks/useAuth.js`, `src/hooks/useRBAC.js` — Auth and RBAC hooks
- `src/components/common/` — SkeletonLoader, ThemeToggle, ProtectedRoute (StudentOnly, AcademyAccess, AdminOnly, SuperAdminOnly)
- `src/components/layout/` — Header, MobileBottomNav, DesktopSidebar
- `src/pages/public/` — Home, About, Departments, Announcements, Events, ExecutiveDirectory, VerifyCertificate
- `src/pages/student/` — Register, PendingVerification, Dashboard, Timetable, CGPACalculator, ClassLinks, Complaints, CBT
- `src/pages/academy/` — Apply, Courses, CourseDetail, Leaderboard, Certificates
- `src/pages/admin/` — VerifyStudents, ReviewOutsiders, ExecutiveManager, FeatureFlags, AuditLogs
- `src/App.jsx` — Routing with lazy loading, `PublicLayout`/`PortalLayout` and role guards (`src/components/common/ProtectedRoute.jsx`)
- `src/lib/access.js` — Single source of truth for permissions (mirrors the exact-title office checks in SQL)

### Configuration
- `vite.config.js` — `sourcemap: false` (production source code not exposed)
- `tailwind.config.js` — warm paper `#F6F4ED`, ink `#151B18`, green accent `#17604A`, and dark mode. Display and body fonts are Fraunces and Source Sans 3.
- `public/_headers` — Strict CSP headers with `connect-src` and `img-src` allowing `https://*.supabase.co`
- `.env.example` — Template for `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
- `package.json` — Dependencies: `@supabase/supabase-js`, `lucide-react`, `clsx`, `tailwind-merge`, `framer-motion`, `react-markdown`, `jspdf`, `react`, `react-dom`, `react-router-dom`, `date-fns`

## Exact Next Steps (In Order)

### Step 1: Supabase Schema Deployment ✅ COMPLETED (.env created)
- `.env` created in project root with Supabase credentials (listed in `.gitignore` — never committed)
1. Create a new Supabase project at https://supabase.com
2. Open the SQL Editor in the Supabase Dashboard
3. Run the full contents of `supabase/migrations/0001_initial_schema.sql`
4. Run `supabase/migrations/0002_security_and_features.sql`. It **must** be applied:
   - grants table/function privileges to the `anon`/`authenticated` API roles (without it every API call fails with `42501 permission denied`)
   - fixes privilege-escalation holes (self-approval, client-chosen role at signup, over-broad office matching, public certificate listing, forged CBT attempts)
   - adds the RPCs the app calls: `review_academy_application`, `assign_executive_office`, `get_executive_directory`, `verify_certificate`, `get_leaderboard`
5. Run `supabase/migrations/0003_staff_tools.sql` — RPCs for class representatives and the complaints inbox
6. Run `supabase/migrations/0004_cohort_tools.sql` — shared cohort timetable, cohort delegates, uploaded materials (private `materials` storage bucket, 10 MB per file) and the admin user-editing rules
7. After testing in a disposable Supabase project, run `supabase/migrations/0005_staff_and_material_access.sql` — require active staff profiles and restrict material access to the student's cohort (plus all-level materials). Authorized academic staff and cohort editors retain their assigned access.
8. Test `supabase/migrations/0006_student_roster.sql` in a disposable Supabase project, then apply it after 0005. The roster starts empty: new student registrations will be rejected until their records are added in `/admin/student-roster`.
9. Test `supabase/migrations/0007_student_verification.sql` in a disposable Supabase project, then apply it after 0006 and deploy the matching frontend. This changes signup, roster claims, review and pending-account access.
10. Test and apply `supabase/migrations/0008_notifications_and_complaints.sql`, `0009_academic_promotion.sql`, and `0010_cbt_management.sql` in that order. Deploy the matching frontend only after testing the new policies and workflows.
11. Test and apply `supabase/migrations/0011_readable_audit_log.sql` after 0010. New profile audit entries record the actor and person affected; older entries cannot recover information that was not recorded.
12. Test and apply `supabase/migrations/0012_announcement_attribution.sql` after 0011. This allows active executive office holders to manage announcements and records their names. Only the configured assistant offices can post on behalf of their active principal; events remain limited to the PRO and super admins.
13. Test and apply `supabase/migrations/0013_homepage_editor.sql` and `0014_executive_photos.sql` in that order. The matching frontend requires these migrations; deploy only after they have been tested and applied.
14. Verify all tables, RLS policies, triggers, and functions were created successfully. Check existing resources and storage paths before deploying the new restrictions.

Uploaded files use `{department}/{level}/{uuid}-{filename}` paths. Resource rows with
no level can be shared across levels in the same department; department must be set.
External links, including Google Drive links, remain subject to the external provider's
sharing settings and cannot be protected by Supabase RLS once disclosed. Suspending a
profile removes the covered database privileges but does not revoke Supabase Auth sessions.
`npm test` exercises the migrations and RLS with a disposable PostgreSQL-compatible
engine and simulated Auth/Storage schemas. It does not test the hosted Supabase services.

### Staff tools (who can do what)
| Page | Who |
|---|---|
| `/admin/users` (list, search, filter, edit any user) | Super Admin, Software Director, Academic Director |
| `/admin/student-roster` (add or remove admission numbers and full names) | Super Admin, Software Director, Academic Director |
| `/admin/cbt`, `/admin/academy` (manage exams, questions, courses and modules) | Super Admin, Software Director, Academic Director |
| `/admin/academic-promotion` (review and run annual promotion) | Super Admin, Software Director, Academic Director |
| `/admin/verify-students` | Super Admin, Software Director, Academic Director; class reps for their own cohort only |
| `/admin/review-outsiders` | Super Admin, Software Director, Academic Director |
| `/timetable` (edit slots; everyone else sees it read-only) | Super Admin, the cohort's class rep, and anyone the rep assigns via Cohort Team |
| `/admin/materials` (Drive/web links or file uploads, per cohort) | Same editors as the timetable, plus Software/Academic Directors (any cohort) |
| `/admin/cohort-team` (assign timetable/material editors) | Super Admin, Academic Director (any cohort), class rep (own cohort) |
| `/admin/announcements` (announcements) | Super Admin and active executive office holders |
| `/admin/announcements` (events) | Super Admin, PRO |
| `/admin/homepage` (block editor, preview and editor assignments) | Super Admin and assigned active homepage editors |
| `/admin/complaints` | Super Admin, Welfare Director, President, General Secretary |
| `/admin/class-links` | Super Admin (any cohort), class representative (own cohort only) |
| `/admin/moderators` (assign class reps) | Super Admin, Academic Director |
| `/admin/executives`, `/admin/feature-flags`, `/admin/audit-logs` | Super Admin |

Password reset needs the Supabase **Site URL / Redirect URLs** (Authentication → URL Configuration) to include `/reset-password` on your domain.

### Student roster and account removal
- Paste one student per line as `admission_number, full name`, up to 500 per submission. Admission numbers must match exactly. Names are lowercased, punctuation is removed, and words shorter than three characters are ignored. One token pair with normalized Levenshtein similarity of at least 0.80 is enough; the profile then uses the exact roster name.
- The roster also accepts a CSV file with `admission_number,full_name` headers. The list is ordered by admission number and can be filtered by department and admission year.
- One matching token and an admission number do **not** prove identity: someone who knows a common name and another student's number could claim that account. Email confirmation verifies access to the supplied email, not that it belongs to the student. Pending students can also access materials based on a self-supplied admission number.
- Pending applications do not reserve numbers. The review queue compares the submitted name and current roster name; if there is no roster entry, manual approval uses the submitted name and reserves the number. Adding a roster entry later assigns its official name to the active account. A claimed number remains reserved while its account is suspended.
- The database keeps `profiles.status` as the authorization source; the generated `verification_status` exposes `verified` for `active` and `pending_verification` for `pending`.
- Removing a roster entry suspends the associated active account. Adding it again does not restore a suspended account; an administrator must restore it deliberately. Existing signed file URLs may remain usable until they expire.
- `/admin/users` supports suspension and restoration. Only a Super Admin can permanently delete a login and its private account records; shared content remains without attribution. The roster entry remains, allowing a new registration.
- Deletion is blocked if the account owns Storage files. Transfer ownership or remove those files through the supported Storage API before retrying. Test deletion on a disposable Supabase project first: hosted Auth and Storage were not exercised by the local database tests.

### Academic management and communication
- Staff can create CBT exams as drafts, add or edit questions and correct answers, and publish exams after all questions have answers. Academy staff can manage courses and module content. Automated material-to-CBT generation is **not implemented**: it requires a suitable self-hosted Ollama/OCR server and Google OAuth configuration for private Drive files. No such host was available during development.
- In-app notifications cover verification approval, new cohort materials, timetable changes and complaint messages. Students and authorized staff can exchange private complaint messages. Students cannot reply to resolved or closed complaints until staff reopen them.
- Annual promotion is a manual, reviewed action for the current academic year, which this project calculates as beginning in September. Eligible active, pending and suspended student accounts advance one level; eligible 400L accounts become `graduated` while retaining their account status and portal access. Accounts for the new intake, accounts created during the current academic year, rejected accounts and accounts without an entry year are excluded. Review these exclusions before running promotion.
- Promotion clears all class-rep and delegate assignments, so staff must appoint them again. Graduates remain associated with their last level for access purposes. A preview must be current, and the action can run only once per academic year. Test on a disposable project and back up data before running it in production.

### Homepage and executive publishing
- Super admins and assigned active homepage editors can change block text and order, show or hide blocks, preview the result, and publish. Editors can also assign and remove other editors. Publishing rejects stale changes from another editor. Links must be internal paths.
- Super admins can upload JPEG, PNG or WebP executive photos up to 2 MB. Photos in the `executive-photos` bucket are **public**. Replacing an office holder clears the old portrait; failed storage cleanup is reported and may require manual cleanup.
- Active executives and super admins can publish, edit or delete announcements. Assistant General Secretaries and Assistant Software Directors can post on behalf of their respective active principal. The public byline shows both names. Existing announcements may lack historical attribution; deleting an account removes its public bylines.
- Audit entries for new profile, announcement, executive and homepage changes include an actor where available. Older entries cannot recover actors or names that were never recorded. The log does not capture every application action.

### Signup rate limits
- Signup calls Supabase Auth directly, so a browser-only or Cloudflare-only rate limit can be bypassed. In Supabase, review **Authentication → Rate Limits** and configure and test the IP-based signup limit there. Supabase documents a default of 30 signup/recovery/resend requests per five minutes per IP, with bursts up to 30; the deployed project's actual configuration has not been verified.
- Consider enabling Supabase Auth CAPTCHA for stronger bot protection; it requires provider setup and frontend CAPTCHA integration. Do not enable it until both are configured. See [Supabase Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits) and [CAPTCHA](https://supabase.com/docs/guides/auth/auth-captcha).

### Outsider (Academy) onboarding flow
1. Learner submits `/academy/apply` (public form)
2. A Software/Academic Director approves it in `/admin/review-outsiders`
3. Learner creates their account at `/academy/signup` using the **same email**; the signup trigger sees the approved application and creates the profile as `outsider` / `active`

### Step 2: Seed Data ✅ COMPLETED (`supabase/seed.sql` created)
1. Run `supabase/seed.sql` in the Supabase SQL Editor to seed:
   - 16 Executive Council offices (office_rank 1–16)
   - 6 global feature flags (all enabled)
   - 2 Academy courses with modules and lessons
   - 1 sample CBT exam (CSC 101) with 5 questions and answers

### Step 3: Create Super Admin Accounts
1. In Supabase Auth → Users, create the 3 core builder accounts (email/password sign-up)
2. Copy their `auth.users.id` UUIDs
3. Edit `supabase/bootstrap_super_admins.sql` — replace placeholder UUIDs with the real auth.users.id values
4. Run `supabase/bootstrap_super_admins.sql` in the Supabase SQL Editor
   - Inserts into `super_admins` table (3 permanent platform maintainers)
   - Upserts into `profiles` table with `status = 'active'`, `role_type = 'super_admin'`

### Step 4: Local Environment & Testing ✅ (.env ready)
1. `.env` already contains `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
2. Run `npm install` then `npm run dev`
3. Test every workflow:
   - Student signup → `pending` status → admin verification → `active`
   - Outsider application → Director approval → Academy access only
   - Academy 70% checkpoint gating (weekly quiz must score >= 70% to unlock next week)
   - PDF certificate generation + public verification at `/verify/:code`
   - Server-graded CBT exam (anti-cheating: scores computed in `submit_cbt_attempt()` RPC)
   - Admin kill-switches (`feature_flags`) toggling features on/off

### Step 5: Deploy to Cloudflare Pages
1. Run `npm run build` → outputs to `dist/`
2. Connect GitHub repo to Cloudflare Pages
3. Set build command: `npm run build`, output directory: `dist`
4. Configure Supabase Auth Redirect URLs to include your Cloudflare Pages domain
5. Add environment variables in Cloudflare Pages dashboard

## Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| External links or uploads up to 10 MB | Give cohorts a choice while limiting storage usage; external link privacy depends on the provider |
| `security definer` helper functions for RLS | Prevents infinite recursion (42P17) when policies cross-reference tables |
| `submit_cbt_attempt()` RPC with `security definer` | Anti-cheating: correct answers never exposed to browser; scores computed server-side |
| `sourcemap: false` in production | Prevents source code exposure in browser DevTools |
| `on_auth_user_created()` trigger | Auto-creates `profiles` row on every new Supabase Auth signup |
| Cohort-locked `class_links` RLS | Students only see WhatsApp/Telegram links matching their exact `department` + `level` |

## File Structure Summary

```
supabase/migrations/0001_initial_schema.sql   # Complete DB schema (23 tables, RLS, triggers, RPC)
src/
  main.jsx, App.jsx, index.css
  lib/supabase.js
  contexts/AuthContext.jsx
  hooks/useAuth.js, useRBAC.js
  components/common/{SkeletonLoader,ThemeToggle,ProtectedRoute}.jsx
  components/layout/{Header,MobileBottomNav,DesktopSidebar}.jsx
  pages/public/{Home,About,Departments,Announcements,Events,ExecutiveDirectory,VerifyCertificate}.jsx
  pages/student/{Register,PendingVerification,Dashboard,Timetable,CGPACalculator,ClassLinks,Complaints,CBT}.jsx
  pages/academy/{Apply,Courses,CourseDetail,Leaderboard,Certificates}.jsx
  pages/admin/{VerifyStudents,ReviewOutsiders,ExecutiveManager,FeatureFlags,AuditLogs}.jsx
public/_headers                               # CSP headers for Cloudflare Pages
.env.example                                  # Supabase env var template
vite.config.js                                # Vite config (sourcemap: false)
tailwind.config.js                            # NACOS colors + dark mode
package.json                                  # Dependencies & scripts
PROJECT_HANDOFF.md                            # This file
```