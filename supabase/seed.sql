-- ============================================================================
-- NACOS UDUS Digital Campus — Seed Data
-- Idempotent PL/pgSQL block using uuid variables to avoid CTE scope errors.
-- Run AFTER supabase/migrations/0001_initial_schema.sql
-- ============================================================================

DO $$
DECLARE
  v_mwe_id uuid;
  v_foc_id uuid;
  v_module_id uuid;
  v_lesson_id uuid;
  v_exam_id uuid;
  v_question_id uuid;
BEGIN
  -- ---------------------------------------------------------------------------
  -- 1. SEED 16 EXECUTIVE COUNCIL OFFICES (office_rank 1–16)
  -- ---------------------------------------------------------------------------
  INSERT INTO public.executive_offices (office_rank, office_title, is_active) VALUES
    (1,  'President', true),
    (2,  'Vice President', true),
    (3,  'General Secretary', true),
    (4,  'Assistant General Secretary', true),
    (5,  'Financial Secretary', true),
    (6,  'Treasurer', true),
    (7,  'Software Director', true),
    (8,  'Assistant Software Director', true),
    (9,  'Academic Director', true),
    (10, 'Public Relations Officer (PRO)', true),
    (11, 'Welfare Director', true),
    (12, 'Sports Director', true),
    (13, 'Social Director', true),
    (14, 'Director of Research & Innovation', true),
    (15, 'Provost / Auditor', true),
    (16, 'Ex-Officio', true)
  ON CONFLICT (office_rank) DO NOTHING;

  -- ---------------------------------------------------------------------------
  -- 2. SEED GLOBAL FEATURE KILL-SWITCHES (all enabled)
  -- ---------------------------------------------------------------------------
  INSERT INTO public.feature_flags (flag_name, is_enabled, description) VALUES
    ('cbt_practice', true, 'Enable CBT practice exams for students'),
    ('academy_enrollment', true, 'Enable new NACOS Academy course enrollments'),
    ('student_verification', true, 'Enable admin verification of pending students'),
    ('complaints_box', true, 'Enable student complaints/support tickets'),
    ('resource_centre', true, 'Enable access to Resource Centre links'),
    ('leaderboard', true, 'Enable opt-in Academy leaderboard')
  ON CONFLICT (flag_name) DO NOTHING;

  -- ---------------------------------------------------------------------------
  -- 3. SEED NACOS ACADEMY COURSES (capture IDs for modules)
  -- ---------------------------------------------------------------------------
  SELECT id INTO v_mwe_id FROM public.courses WHERE title = 'Modern Web Engineering';
  IF v_mwe_id IS NULL THEN
    INSERT INTO public.courses (title, description, track, duration_weeks, is_active)
    VALUES ('Modern Web Engineering',
            'A 4-week hands-on course covering HTML5, CSS3, JavaScript (ES6+), React, and responsive web design.',
            'web-development', 4, true)
    RETURNING id INTO v_mwe_id;
  END IF;

  SELECT id INTO v_foc_id FROM public.courses WHERE title = 'Foundations of Cybersecurity';
  IF v_foc_id IS NULL THEN
    INSERT INTO public.courses (title, description, track, duration_weeks, is_active)
    VALUES ('Foundations of Cybersecurity',
            'A 4-week introductory course covering network security, cryptography, threat modeling, and ethical hacking.',
            'cybersecurity', 4, true)
    RETURNING id INTO v_foc_id;
  END IF;

  -- ---------------------------------------------------------------------------
  -- 4. SEED MODULES — Modern Web Engineering (Weeks 1–4) with lessons
  -- ---------------------------------------------------------------------------
  -- Week 1
  SELECT id INTO v_module_id FROM public.modules WHERE course_id = v_mwe_id AND week_number = 1;
  IF v_module_id IS NULL THEN
    INSERT INTO public.modules (course_id, week_number, title, content_markdown, youtube_url, drive_link, unlock_order)
    VALUES (v_mwe_id, 1, 'Introduction to Web Technologies',
            '# Week 1: Introduction to Web Technologies

## Overview
Welcome to Modern Web Engineering! This week we cover the fundamentals of how the web works.

## Learning Objectives
- Understand client-server architecture
- Learn HTML5 semantic markup
- Introduction to CSS3 styling

## External Resources
- [MDN Web Docs - HTML](https://drive.google.com/placeholder/mwe-w1-html)
- [HTML Crash Course](https://www.youtube.com/watch?v=placeholder-mwe-w1)',
            'https://www.youtube.com/watch?v=placeholder-mwe-w1',
            'https://drive.google.com/placeholder/mwe-w1',
            1)
    RETURNING id INTO v_module_id;
  END IF;

  SELECT id INTO v_lesson_id FROM public.lessons WHERE module_id = v_module_id AND order_index = 1;
  IF v_lesson_id IS NULL THEN
    INSERT INTO public.lessons (module_id, title, content_markdown, order_index)
    VALUES (v_module_id, 'HTML5 Semantic Markup',
            '## HTML5 Semantic Elements

Learn header, nav, main, section, article, aside, footer.', 1);
  END IF;

  SELECT id INTO v_lesson_id FROM public.lessons WHERE module_id = v_module_id AND order_index = 2;
  IF v_lesson_id IS NULL THEN
    INSERT INTO public.lessons (module_id, title, content_markdown, order_index)
    VALUES (v_module_id, 'CSS Box Model',
            '## The CSS Box Model

Understand margin, border, padding, and content.', 2);
  END IF;

  -- Week 2
  SELECT id INTO v_module_id FROM public.modules WHERE course_id = v_mwe_id AND week_number = 2;
  IF v_module_id IS NULL THEN
    INSERT INTO public.modules (course_id, week_number, title, content_markdown, youtube_url, drive_link, unlock_order)
    VALUES (v_mwe_id, 2, 'CSS Layout & Responsive Design',
            '# Week 2: CSS Layout & Responsive Design

## Overview
Master CSS layout techniques including Flexbox and Grid.

## Learning Objectives
- CSS Flexbox
- CSS Grid
- Media queries for responsive design

## External Resources
- [CSS Flexbox Guide](https://drive.google.com/placeholder/mwe-w2-css)
- [Responsive Design Tutorial](https://www.youtube.com/watch?v=placeholder-mwe-w2)',
            'https://www.youtube.com/watch?v=placeholder-mwe-w2',
            'https://drive.google.com/placeholder/mwe-w2',
            2)
    RETURNING id INTO v_module_id;
  END IF;

  SELECT id INTO v_lesson_id FROM public.lessons WHERE module_id = v_module_id AND order_index = 1;
  IF v_lesson_id IS NULL THEN
    INSERT INTO public.lessons (module_id, title, content_markdown, order_index)
    VALUES (v_module_id, 'CSS Flexbox',
            '## Flexbox Layout

One-dimensional layout for rows and columns.', 1);
  END IF;

  SELECT id INTO v_lesson_id FROM public.lessons WHERE module_id = v_module_id AND order_index = 2;
  IF v_lesson_id IS NULL THEN
    INSERT INTO public.lessons (module_id, title, content_markdown, order_index)
    VALUES (v_module_id, 'CSS Grid',
            '## CSS Grid Layout

Two-dimensional layout system.', 2);
  END IF;

  -- Week 3
  SELECT id INTO v_module_id FROM public.modules WHERE course_id = v_mwe_id AND week_number = 3;
  IF v_module_id IS NULL THEN
    INSERT INTO public.modules (course_id, week_number, title, content_markdown, youtube_url, drive_link, unlock_order)
    VALUES (v_mwe_id, 3, 'JavaScript ES6+ Fundamentals',
            '# Week 3: JavaScript ES6+ Fundamentals

## Overview
Modern JavaScript syntax and core concepts.

## Learning Objectives
- let/const, arrow functions
- Destructuring and spread
- Promises and async/await

## External Resources
- [JS ES6+ Cheat Sheet](https://drive.google.com/placeholder/mwe-w3-js)
- [Modern JavaScript Tutorial](https://www.youtube.com/watch?v=placeholder-mwe-w3)',
            'https://www.youtube.com/watch?v=placeholder-mwe-w3',
            'https://drive.google.com/placeholder/mwe-w3',
            3)
    RETURNING id INTO v_module_id;
  END IF;

  SELECT id INTO v_lesson_id FROM public.lessons WHERE module_id = v_module_id AND order_index = 1;
  IF v_lesson_id IS NULL THEN
    INSERT INTO public.lessons (module_id, title, content_markdown, order_index)
    VALUES (v_module_id, 'ES6+ Syntax',
            '## Modern JavaScript

Arrow functions, destructuring, template literals.', 1);
  END IF;

  SELECT id INTO v_lesson_id FROM public.lessons WHERE module_id = v_module_id AND order_index = 2;
  IF v_lesson_id IS NULL THEN
    INSERT INTO public.lessons (module_id, title, content_markdown, order_index)
    VALUES (v_module_id, 'Promises & Async/Await',
            '## Asynchronous JavaScript

Handling async operations with Promises and async/await.', 2);
  END IF;

  -- Week 4
  SELECT id INTO v_module_id FROM public.modules WHERE course_id = v_mwe_id AND week_number = 4;
  IF v_module_id IS NULL THEN
    INSERT INTO public.modules (course_id, week_number, title, content_markdown, youtube_url, drive_link, unlock_order)
    VALUES (v_mwe_id, 4, 'React Fundamentals & Final Project',
            '# Week 4: React Fundamentals & Final Project

## Overview
Build your first React application.

## Learning Objectives
- React components and JSX
- State and props
- Building a final project

## External Resources
- [React Docs](https://drive.google.com/placeholder/mwe-w4-react)
- [React Project Walkthrough](https://www.youtube.com/watch?v=placeholder-mwe-w4)',
            'https://www.youtube.com/watch?v=placeholder-mwe-w4',
            'https://drive.google.com/placeholder/mwe-w4',
            4)
    RETURNING id INTO v_module_id;
  END IF;

  SELECT id INTO v_lesson_id FROM public.lessons WHERE module_id = v_module_id AND order_index = 1;
  IF v_lesson_id IS NULL THEN
    INSERT INTO public.lessons (module_id, title, content_markdown, order_index)
    VALUES (v_module_id, 'React Components',
            '## React Components

Functional components, props, and state.', 1);
  END IF;

  SELECT id INTO v_lesson_id FROM public.lessons WHERE module_id = v_module_id AND order_index = 2;
  IF v_lesson_id IS NULL THEN
    INSERT INTO public.lessons (module_id, title, content_markdown, order_index)
    VALUES (v_module_id, 'Final Project',
            '## Capstone Project

Build a complete React application.', 2);
  END IF;

  -- ---------------------------------------------------------------------------
  -- 5. SEED MODULES — Foundations of Cybersecurity (Weeks 1–4) with lessons
  -- ---------------------------------------------------------------------------
  -- Week 1
  SELECT id INTO v_module_id FROM public.modules WHERE course_id = v_foc_id AND week_number = 1;
  IF v_module_id IS NULL THEN
    INSERT INTO public.modules (course_id, week_number, title, content_markdown, youtube_url, drive_link, unlock_order)
    VALUES (v_foc_id, 1, 'Cybersecurity Fundamentals & Threat Modeling',
            '# Week 1: Cybersecurity Fundamentals

## Overview
Introduction to cybersecurity concepts and threat modeling.

## Learning Objectives
- CIA triad (Confidentiality, Integrity, Availability)
- Threat modeling basics
- Common attack vectors

## External Resources
- [CIA Triad Explained](https://drive.google.com/placeholder/foc-w1-cia)
- [Threat Modeling Intro](https://www.youtube.com/watch?v=placeholder-foc-w1)',
            'https://www.youtube.com/watch?v=placeholder-foc-w1',
            'https://drive.google.com/placeholder/foc-w1',
            1)
    RETURNING id INTO v_module_id;
  END IF;

  SELECT id INTO v_lesson_id FROM public.lessons WHERE module_id = v_module_id AND order_index = 1;
  IF v_lesson_id IS NULL THEN
    INSERT INTO public.lessons (module_id, title, content_markdown, order_index)
    VALUES (v_module_id, 'CIA Triad',
            '## Confidentiality, Integrity, Availability

The foundation of information security.', 1);
  END IF;

  SELECT id INTO v_lesson_id FROM public.lessons WHERE module_id = v_module_id AND order_index = 2;
  IF v_lesson_id IS NULL THEN
    INSERT INTO public.lessons (module_id, title, content_markdown, order_index)
    VALUES (v_module_id, 'Threat Modeling',
            '## Threat Modeling

STRIDE and PASTA methodologies.', 2);
  END IF;

  -- Week 2
  SELECT id INTO v_module_id FROM public.modules WHERE course_id = v_foc_id AND week_number = 2;
  IF v_module_id IS NULL THEN
    INSERT INTO public.modules (course_id, week_number, title, content_markdown, youtube_url, drive_link, unlock_order)
    VALUES (v_foc_id, 2, 'Network Security & Cryptography',
            '# Week 2: Network Security & Cryptography

## Overview
Network protocols, encryption, and secure communications.

## Learning Objectives
- TCP/IP and network layers
- Symmetric vs asymmetric encryption
- SSL/TLS and HTTPS

## External Resources
- [Network Security Notes](https://drive.google.com/placeholder/foc-w2-net)
- [Cryptography Basics](https://www.youtube.com/watch?v=placeholder-foc-w2)',
            'https://www.youtube.com/watch?v=placeholder-foc-w2',
            'https://drive.google.com/placeholder/foc-w2',
            2)
    RETURNING id INTO v_module_id;
  END IF;

  SELECT id INTO v_lesson_id FROM public.lessons WHERE module_id = v_module_id AND order_index = 1;
  IF v_lesson_id IS NULL THEN
    INSERT INTO public.lessons (module_id, title, content_markdown, order_index)
    VALUES (v_module_id, 'Symmetric Encryption',
            '## Symmetric Cryptography

AES, DES, and block ciphers.', 1);
  END IF;

  SELECT id INTO v_lesson_id FROM public.lessons WHERE module_id = v_module_id AND order_index = 2;
  IF v_lesson_id IS NULL THEN
    INSERT INTO public.lessons (module_id, title, content_markdown, order_index)
    VALUES (v_module_id, 'SSL/TLS',
            '## Transport Layer Security

How HTTPS works.', 2);
  END IF;

  -- Week 3
  SELECT id INTO v_module_id FROM public.modules WHERE course_id = v_foc_id AND week_number = 3;
  IF v_module_id IS NULL THEN
    INSERT INTO public.modules (course_id, week_number, title, content_markdown, youtube_url, drive_link, unlock_order)
    VALUES (v_foc_id, 3, 'Vulnerability Assessment & Ethical Hacking',
            '# Week 3: Vulnerability Assessment

## Overview
Common vulnerabilities and ethical hacking methodology.

## Learning Objectives
- OWASP Top 10
- Vulnerability scanning
- Penetration testing phases

## External Resources
- [OWASP Top 10](https://drive.google.com/placeholder/foc-w3-owasp)
- [Ethical Hacking Methodology](https://www.youtube.com/watch?v=placeholder-foc-w3)',
            'https://www.youtube.com/watch?v=placeholder-foc-w3',
            'https://drive.google.com/placeholder/foc-w3',
            3)
    RETURNING id INTO v_module_id;
  END IF;

  SELECT id INTO v_lesson_id FROM public.lessons WHERE module_id = v_module_id AND order_index = 1;
  IF v_lesson_id IS NULL THEN
    INSERT INTO public.lessons (module_id, title, content_markdown, order_index)
    VALUES (v_module_id, 'OWASP Top 10',
            '## Web Vulnerabilities

Injection, broken auth, XSS, and more.', 1);
  END IF;

  SELECT id INTO v_lesson_id FROM public.lessons WHERE module_id = v_module_id AND order_index = 2;
  IF v_lesson_id IS NULL THEN
    INSERT INTO public.lessons (module_id, title, content_markdown, order_index)
    VALUES (v_module_id, 'Penetration Testing',
            '## Ethical Hacking

Reconnaissance, scanning, exploitation, reporting.', 2);
  END IF;

  -- Week 4
  SELECT id INTO v_module_id FROM public.modules WHERE course_id = v_foc_id AND week_number = 4;
  IF v_module_id IS NULL THEN
    INSERT INTO public.modules (course_id, week_number, title, content_markdown, youtube_url, drive_link, unlock_order)
    VALUES (v_foc_id, 4, 'Incident Response & Final Capstone',
            '# Week 4: Incident Response

## Overview
Security operations and incident response.

## Learning Objectives
- Incident response lifecycle
- SIEM basics
- Final capstone project

## External Resources
- [Incident Response Playbook](https://drive.google.com/placeholder/foc-w4-ir)
- [Capstone Project Guide](https://www.youtube.com/watch?v=placeholder-foc-w4)',
            'https://www.youtube.com/watch?v=placeholder-foc-w4',
            'https://drive.google.com/placeholder/foc-w4',
            4)
    RETURNING id INTO v_module_id;
  END IF;

  SELECT id INTO v_lesson_id FROM public.lessons WHERE module_id = v_module_id AND order_index = 1;
  IF v_lesson_id IS NULL THEN
    INSERT INTO public.lessons (module_id, title, content_markdown, order_index)
    VALUES (v_module_id, 'Incident Response',
            '## IR Lifecycle

Preparation, detection, containment, eradication, recovery.', 1);
  END IF;

  SELECT id INTO v_lesson_id FROM public.lessons WHERE module_id = v_module_id AND order_index = 2;
  IF v_lesson_id IS NULL THEN
    INSERT INTO public.lessons (module_id, title, content_markdown, order_index)
    VALUES (v_module_id, 'Capstone Project',
            '## Final Capstone

Apply all concepts in a comprehensive project.', 2);
  END IF;

  -- ---------------------------------------------------------------------------
  -- 6. SEED SAMPLE CBT PRACTICE EXAM (CSC 101)
  -- ---------------------------------------------------------------------------
  SELECT id INTO v_exam_id FROM public.cbt_exams WHERE title = 'CSC 101 - Introduction to Computer Science';
  IF v_exam_id IS NULL THEN
    INSERT INTO public.cbt_exams (title, department, level, duration_minutes, passing_score, is_active)
    VALUES ('CSC 101 - Introduction to Computer Science', '12101', '100L', 30, 70, true)
    RETURNING id INTO v_exam_id;
  END IF;

  -- ---------------------------------------------------------------------------
  -- 7. SEED CBT QUESTIONS AND ANSWERS
  -- ---------------------------------------------------------------------------
  SELECT id INTO v_question_id FROM public.cbt_questions WHERE exam_id = v_exam_id AND order_index = 1;
  IF v_question_id IS NULL THEN
    INSERT INTO public.cbt_questions (exam_id, question_text, option_a, option_b, option_c, option_d, points, order_index)
    VALUES (v_exam_id, 'What does CPU stand for?', 'Central Processing Unit', 'Computer Personal Unit', 'Central Processor Unit', 'Central Peripheral Unit', 1, 1)
    RETURNING id INTO v_question_id;
  END IF;

  IF v_question_id IS NOT NULL THEN
    INSERT INTO public.cbt_answers (question_id, correct_option)
    VALUES (v_question_id, 'A') ON CONFLICT (question_id) DO NOTHING;
  END IF;

  SELECT id INTO v_question_id FROM public.cbt_questions WHERE exam_id = v_exam_id AND order_index = 2;
  IF v_question_id IS NULL THEN
    INSERT INTO public.cbt_questions (exam_id, question_text, option_a, option_b, option_c, option_d, points, order_index)
    VALUES (v_exam_id, 'Which of the following is an example of system software?', 'Microsoft Word', 'Windows 11', 'Adobe Photoshop', 'Google Chrome', 1, 2)
    RETURNING id INTO v_question_id;
  END IF;

  IF v_question_id IS NOT NULL THEN
    INSERT INTO public.cbt_answers (question_id, correct_option)
    VALUES (v_question_id, 'B') ON CONFLICT (question_id) DO NOTHING;
  END IF;

  SELECT id INTO v_question_id FROM public.cbt_questions WHERE exam_id = v_exam_id AND order_index = 3;
  IF v_question_id IS NULL THEN
    INSERT INTO public.cbt_questions (exam_id, question_text, option_a, option_b, option_c, option_d, points, order_index)
    VALUES (v_exam_id, 'What is the binary representation of decimal 5?', '100', '101', '110', '111', 1, 3)
    RETURNING id INTO v_question_id;
  END IF;

  IF v_question_id IS NOT NULL THEN
    INSERT INTO public.cbt_answers (question_id, correct_option)
    VALUES (v_question_id, 'B') ON CONFLICT (question_id) DO NOTHING;
  END IF;

  SELECT id INTO v_question_id FROM public.cbt_questions WHERE exam_id = v_exam_id AND order_index = 4;
  IF v_question_id IS NULL THEN
    INSERT INTO public.cbt_questions (exam_id, question_text, option_a, option_b, option_c, option_d, points, order_index)
    VALUES (v_exam_id, 'Which programming language is primarily used for web frontend development?', 'Python', 'Java', 'JavaScript', 'C++', 1, 4)
    RETURNING id INTO v_question_id;
  END IF;

  IF v_question_id IS NOT NULL THEN
    INSERT INTO public.cbt_answers (question_id, correct_option)
    VALUES (v_question_id, 'C') ON CONFLICT (question_id) DO NOTHING;
  END IF;

  SELECT id INTO v_question_id FROM public.cbt_questions WHERE exam_id = v_exam_id AND order_index = 5;
  IF v_question_id IS NULL THEN
    INSERT INTO public.cbt_questions (exam_id, question_text, option_a, option_b, option_c, option_d, points, order_index)
    VALUES (v_exam_id, 'What does RAM stand for?', 'Read Access Memory', 'Random Access Memory', 'Rapid Access Memory', 'Read-Only Access Memory', 1, 5)
    RETURNING id INTO v_question_id;
  END IF;

  IF v_question_id IS NOT NULL THEN
    INSERT INTO public.cbt_answers (question_id, correct_option)
    VALUES (v_question_id, 'B') ON CONFLICT (question_id) DO NOTHING;
  END IF;

END $$;
