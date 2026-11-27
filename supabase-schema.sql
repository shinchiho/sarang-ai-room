-- =========================================================
--  사랑가득 AI 단톡방 · Supabase 스키마
--  ---------------------------------------------------------
--  사용법
--   1. https://supabase.com 에서 무료 프로젝트를 만듭니다.
--   2. 왼쪽 메뉴 SQL Editor → New query 에 이 파일 전체를 붙여넣고 Run.
--   3. Settings → API 에서 Project URL 과 anon public key 를 복사해
--      앱의 ⚙️ 설정에 넣습니다.
--  ※ 무료 플랜은 프로젝트 2개까지, 7일간 접속이 없으면 일시정지됩니다.
-- =========================================================

create extension if not exists pgcrypto;

-- ── 1. 메시지 ─────────────────────────────────────────────
create table if not exists public.messages (
  id          uuid primary key default gen_random_uuid(),
  room_key    text not null default 'demo-room',
  room        text not null default 'command' check (room in ('hall', 'command', 'lounge')),
  sender_type text not null default 'owner' check (sender_type in ('owner', 'agent', 'system')),
  sender_id   text not null default 'owner',
  sender_name text not null default '관장님',
  body        text not null check (char_length(body) between 1 and 4000),
  mentions    text[] not null default '{}',
  created_at  timestamptz not null default now()
);

create index if not exists messages_room_time_idx
  on public.messages (room_key, created_at desc);

-- ── 2. 작업 ───────────────────────────────────────────────
create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  room_key    text not null default 'demo-room',
  title       text not null check (char_length(title) between 1 and 120),
  detail      text not null default '',
  status      text not null default 'waiting' check (status in ('doing', 'waiting', 'done')),
  assignee    text not null default '',
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists tasks_room_idx on public.tasks (room_key, status);

-- ── 3. 메모 ───────────────────────────────────────────────
create table if not exists public.memos (
  id          uuid primary key default gen_random_uuid(),
  room_key    text not null default 'demo-room',
  category    text not null default 'shared' check (category in ('guide', 'prompt', 'shared')),
  title       text not null check (char_length(title) between 1 and 80),
  body        text not null default '',
  updated_at  timestamptz not null default now()
);

create index if not exists memos_room_idx on public.memos (room_key, updated_at desc);

-- ── 4. 비서현황 ───────────────────────────────────────────
create table if not exists public.agent_status (
  room_key    text not null default 'demo-room',
  agent_id    text not null,
  name        text not null default '',
  role        text not null default '',
  role_full   text not null default '',
  emoji       text not null default '🤖',
  color       text not null default '#8B7358',
  areas       text[] not null default '{}',
  cycle       text not null default '',
  status      text not null default 'online' check (status in ('online', 'busy', 'away')),
  last_active timestamptz,
  updated_at  timestamptz not null default now(),
  primary key (room_key, agent_id)
);

-- ── 5. updated_at 자동 갱신 ───────────────────────────────
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists tasks_touch on public.tasks;
create trigger tasks_touch before update on public.tasks
  for each row execute function public.touch_updated_at();

drop trigger if exists memos_touch on public.memos;
create trigger memos_touch before update on public.memos
  for each row execute function public.touch_updated_at();

drop trigger if exists agents_touch on public.agent_status;
create trigger agents_touch before update on public.agent_status
  for each row execute function public.touch_updated_at();

-- ── 6. 접근 권한 ─────────────────────────────────────────
-- 앱 화면(브라우저)과 외부 AI가 anon 키로 접근합니다.
grant select, insert, update, delete on public.messages     to anon, authenticated;
grant select, insert, update, delete on public.tasks        to anon, authenticated;
grant select, insert, update, delete on public.memos        to anon, authenticated;
grant select, insert, update, delete on public.agent_status to anon, authenticated;

alter table public.messages     enable row level security;
alter table public.tasks        enable row level security;
alter table public.memos        enable row level security;
alter table public.agent_status enable row level security;

-- 이 앱 전용 프로젝트를 전제로, anon 키를 가진 쪽(앱 화면·AI)이 읽고 쓸 수 있게 합니다.
-- 방 분리는 room_key 값으로 하고, 앱은 자기 방 키로만 조회합니다.
-- (anon 키와 방 키를 아는 사람은 접근할 수 있습니다. 아래 '보안 강화' 참고)
drop policy if exists messages_all on public.messages;
create policy messages_all on public.messages
  for all to anon, authenticated using (true) with check (true);

drop policy if exists tasks_all on public.tasks;
create policy tasks_all on public.tasks
  for all to anon, authenticated using (true) with check (true);

drop policy if exists memos_all on public.memos;
create policy memos_all on public.memos
  for all to anon, authenticated using (true) with check (true);

drop policy if exists agent_status_all on public.agent_status;
create policy agent_status_all on public.agent_status
  for all to anon, authenticated using (true) with check (true);

-- ── 7. 실시간(Realtime) 켜기 ─────────────────────────────
do $$
begin
  begin
    execute 'alter publication supabase_realtime add table public.messages';
  exception when duplicate_object then null;
  end;
  begin
    execute 'alter publication supabase_realtime add table public.tasks';
  exception when duplicate_object then null;
  end;
  begin
    execute 'alter publication supabase_realtime add table public.memos';
  exception when duplicate_object then null;
  end;
  begin
    execute 'alter publication supabase_realtime add table public.agent_status';
  exception when duplicate_object then null;
  end;
end $$;

-- 삭제·수정 이벤트에 이전 값(id)이 실려 오도록
alter table public.messages     replica identity full;
alter table public.tasks        replica identity full;
alter table public.memos        replica identity full;
alter table public.agent_status replica identity full;

-- ── 8. 비서 4인 기본값 ───────────────────────────────────
insert into public.agent_status (room_key, agent_id, name, role, role_full, emoji, color, areas, cycle, status)
values
  ('demo-room', 'pickle', '피클', '팀장', '팀장 · 총괄과 검수', '🥒', '#4E9A5B',
   array['최종 검수', '시트·플레이스 반영', '계정이 필요한 실행'], '지시 즉시 · 수시', 'online'),
  ('demo-room', 'vooy', '부이', '실무·시트', '실무 · 시트와 자료', '📋', '#3B7DD8',
   array['공개 페이지 조사', '초안 작성', '표·자료 정리'], '약 1분', 'online'),
  ('demo-room', 'keyring', '키링', '마케팅·코칭', '마케팅 · 소재와 상담', '🗝️', '#D9584F',
   array['당근·블로그·인스타 소재', '상담 멘트', '이벤트 문구'], '약 5분', 'online'),
  ('demo-room', 'gemini', '제미나이', '전략·기획', '전략 · 기획과 설계', '✨', '#7B61C9',
   array['목표 역산 퍼널', '4주 캘린더', '성장 스토리텔링'], '약 60분', 'away')
on conflict (room_key, agent_id) do nothing;

-- ── 9. 확인용 (선택) ─────────────────────────────────────
-- select * from public.messages order by created_at desc limit 20;

-- =========================================================
--  보안 강화 (선택)
--  ---------------------------------------------------------
--  아래를 실행하면 "x-room-key" 헤더가 맞을 때만 읽고 쓸 수 있습니다.
--  앱과 AI 모두 요청 헤더에 방 키를 넣어야 합니다.
--  ⚠ 단, Supabase Realtime 은 사용자 정의 헤더를 보지 못하므로
--     실시간 알림이 오지 않습니다. 대신 앱을 새로 고치거나,
--     README 의 '폴링' 방식으로 10~30초마다 새 메시지를 받아 오세요.
--
--  create or replace function public.room_key_header() returns text
--  language plpgsql stable as $$
--  declare h json;
--  begin
--    begin
--      h := current_setting('request.headers', true)::json;
--    exception when others then
--      return '';
--    end;
--    return coalesce(h ->> 'x-room-key', '');
--  end;
--  $$;
--
--  drop policy if exists messages_all on public.messages;
--  create policy messages_room on public.messages for all to anon, authenticated
--    using (room_key = public.room_key_header())
--    with check (room_key = public.room_key_header());
--
--  (tasks, memos, agent_status 도 같은 방식으로 바꿉니다.)
-- =========================================================
