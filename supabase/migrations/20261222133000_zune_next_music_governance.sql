-- ZUNE Next governance: rights decisions and immutable review event history.
-- Repository migration only. Do not apply to production without explicit approval.
-- This migration does not create buckets, change Storage policies, or enable audio upload.

alter table public.zune_music_releases
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists review_note text;

alter table public.zune_music_tracks
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists review_note text;

alter table public.zune_music_release_rights
  add column if not exists review_note text;

grant update (status, reviewed_by, reviewed_at, review_note, updated_at)
  on public.zune_music_releases to authenticated;
grant update (status, reviewed_by, reviewed_at, review_note, updated_at)
  on public.zune_music_tracks to authenticated;
grant update (status, reviewed_by, reviewed_at, review_note)
  on public.zune_music_release_rights to authenticated;

create table if not exists public.zune_music_review_events (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('contributor','release','track','release_rights')),
  entity_id uuid not null,
  event_type text not null check (event_type in ('created','updated','deleted')),
  previous_status text,
  current_status text,
  note text,
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists zune_music_review_events_entity_idx
  on public.zune_music_review_events(entity_type,entity_id,created_at desc);
create index if not exists zune_music_review_events_created_idx
  on public.zune_music_review_events(created_at desc);

alter table public.zune_music_review_events enable row level security;
revoke all on table public.zune_music_review_events from public, anon, authenticated;
grant select on public.zune_music_review_events to authenticated;
create policy "music review events admin read"
on public.zune_music_review_events for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  )
);

create or replace function public.zune_music_capture_review_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row jsonb := '{}'::jsonb;
  new_row jsonb := '{}'::jsonb;
  target_id uuid;
  action_name text;
begin
  if tg_op <> 'INSERT' then old_row := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then new_row := to_jsonb(new); end if;

  target_id := coalesce(new_row->>'id', old_row->>'id')::uuid;
  action_name := lower(tg_op);

  insert into public.zune_music_review_events (
    entity_type, entity_id, event_type, previous_status, current_status, note, actor_id
  ) values (
    case tg_table_name
      when 'zune_music_contributors' then 'contributor'
      when 'zune_music_releases' then 'release'
      when 'zune_music_tracks' then 'track'
      when 'zune_music_release_rights' then 'release_rights'
    end,
    target_id,
    case action_name when 'insert' then 'created' when 'delete' then 'deleted' else 'updated' end,
    old_row->>'status',
    new_row->>'status',
    nullif(btrim(coalesce(new_row->>'review_note','')), ''),
    auth.uid()
  );

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function public.zune_music_capture_review_event() from public, anon, authenticated;

drop trigger if exists zune_music_contributors_review_event on public.zune_music_contributors;
create trigger zune_music_contributors_review_event
after insert or update or delete on public.zune_music_contributors
for each row execute function public.zune_music_capture_review_event();

drop trigger if exists zune_music_releases_review_event on public.zune_music_releases;
create trigger zune_music_releases_review_event
after insert or update or delete on public.zune_music_releases
for each row execute function public.zune_music_capture_review_event();

drop trigger if exists zune_music_tracks_review_event on public.zune_music_tracks;
create trigger zune_music_tracks_review_event
after insert or update or delete on public.zune_music_tracks
for each row execute function public.zune_music_capture_review_event();

drop trigger if exists zune_music_release_rights_review_event on public.zune_music_release_rights;
create trigger zune_music_release_rights_review_event
after insert or update or delete on public.zune_music_release_rights
for each row execute function public.zune_music_capture_review_event();

comment on table public.zune_music_review_events is
  'Append-only Admin-visible history of music contributor, release, track and rights record changes. Does not store audio, credentials, or listening history.';
