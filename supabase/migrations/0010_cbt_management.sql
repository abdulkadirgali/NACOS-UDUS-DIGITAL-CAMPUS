-- Apply after 0009. Draft exam questions are visible only to academic staff.
drop policy "Members can view CBT questions" on public.cbt_questions;
create policy "Members can view published CBT questions" on public.cbt_questions for select using (
  public.can_use_pending_student_tools() and exists (
    select 1 from public.cbt_exams e where e.id = exam_id and e.is_active
  )
);

alter table public.cbt_exams add constraint cbt_exam_input_limits
  check (char_length(btrim(title)) between 1 and 200
    and duration_minutes between 1 and 240 and passing_score between 0 and 100) not valid;
alter table public.cbt_questions add constraint cbt_question_input_limits
  check (char_length(btrim(question_text)) between 1 and 3000
    and char_length(btrim(option_a)) between 1 and 1000
    and char_length(btrim(option_b)) between 1 and 1000
    and char_length(btrim(option_c)) between 1 and 1000
    and char_length(btrim(option_d)) between 1 and 1000
    and points between 1 and 100 and order_index between 1 and 10000) not valid;
alter table public.courses add constraint course_input_limits
  check (char_length(btrim(title)) between 1 and 200 and char_length(btrim(track)) between 1 and 100
    and duration_weeks between 1 and 104 and (description is null or char_length(description) <= 4000)) not valid;
alter table public.modules add constraint module_input_limits
  check (char_length(btrim(title)) between 1 and 200 and week_number between 1 and 104
    and unlock_order between 1 and 10000 and (content_markdown is null or char_length(content_markdown) <= 50000)
    and (youtube_url is null or (char_length(youtube_url) <= 2048 and youtube_url ~* '^https?://'))
    and (drive_link is null or (char_length(drive_link) <= 2048 and drive_link ~* '^https?://'))) not valid;

create or replace function public.require_complete_cbt_before_publication()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_active and not old.is_active and (
    not exists (select 1 from public.cbt_questions q where q.exam_id = new.id)
    or exists (
      select 1 from public.cbt_questions q left join public.cbt_answers a on a.question_id = q.id
      where q.exam_id = new.id and a.id is null
    )
  ) then raise exception 'Add questions and correct answers before publishing'; end if;
  return new;
end;
$$;
create trigger trigger_cbt_publish_check before update of is_active on public.cbt_exams
  for each row execute function public.require_complete_cbt_before_publication();

create or replace function public.save_cbt_question(
  p_exam_id uuid, p_question_id uuid, p_question text, p_a text, p_b text,
  p_c text, p_d text, p_points integer, p_order integer, p_answer text
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if not public.can_manage_academics() then raise exception 'Not authorized'; end if;
  if p_answer is null or p_answer not in ('A', 'B', 'C', 'D') then
    raise exception 'Choose a correct answer';
  end if;
  if not exists (select 1 from public.cbt_exams where id = p_exam_id) then
    raise exception 'Exam not found';
  end if;
  if p_question_id is null then
    insert into public.cbt_questions (exam_id, question_text, option_a, option_b, option_c, option_d, points, order_index)
    values (p_exam_id, p_question, p_a, p_b, p_c, p_d, p_points, p_order)
    returning id into v_id;
  else
    update public.cbt_questions set question_text = p_question, option_a = p_a, option_b = p_b,
      option_c = p_c, option_d = p_d, points = p_points, order_index = p_order
    where id = p_question_id and exam_id = p_exam_id returning id into v_id;
    if not found then raise exception 'Question not found in this exam'; end if;
  end if;
  insert into public.cbt_answers (question_id, correct_option) values (v_id, p_answer)
  on conflict (question_id) do update set correct_option = excluded.correct_option;
  return v_id;
end;
$$;
revoke all on function public.save_cbt_question(uuid, uuid, text, text, text, text, text, integer, integer, text)
  from public, anon;
grant execute on function public.save_cbt_question(uuid, uuid, text, text, text, text, text, integer, integer, text)
  to authenticated;
