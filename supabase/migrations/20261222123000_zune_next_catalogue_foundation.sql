-- ZUNE Next music catalogue and private audio storage foundation.
-- Prepared for review only. Do not apply to production without explicit approval.
-- Does not modify Marketplace, seller allocations, driver payouts, or Smart Chat.

create table if not exists public.zune_music_contributors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  contributor_type text not null check (contributor_type in ('artist','label')),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 120),
  public_slug text unique,
  bio text,
  country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  status text not null default 'pending' check (status in ('pending','approved','rejected','suspended')),
  submitted_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, contributor_type),
  check ((status = 'pending' and reviewed_at is null and reviewed_by is null) or (status <> 'pending' and reviewed_at is not null and reviewed_by is not null))
);
create index if not exists zune_music_contributors_user_status_idx
  on public.zune_music_contributors(user_id,status);

create or replace view public.zune_music_public_contributors
with (security_barrier = true)
as
select id, contributor_type, display_name, public_slug, bio, country_code
from public.zune_music_contributors
where status = 'approved';
grant select on public.zune_music_public_contributors to anon, authenticated;

create table if not exists public.zune_music_releases (
  id uuid primary key default gen_random_uuid(),
  contributor_id uuid not null references public.zune_music_contributors(id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 1 and 180),
  release_type text not null check (release_type in ('single','ep','album','compilation')),
  status text not null default 'draft' check (status in ('draft','pending_review','approved','scheduled','published','rejected','takedown')),
  release_date timestamptz,
  artwork_object_path text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id, contributor_id)
);
create index if not exists zune_music_releases_contributor_status_idx
  on public.zune_music_releases(contributor_id,status);
create index if not exists zune_music_releases_publication_idx
  on public.zune_music_releases(status,release_date);

create table if not exists public.zune_music_tracks (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null,
  contributor_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 180),
  track_number integer not null check (track_number > 0),
  duration_ms integer check (duration_ms is null or duration_ms > 0),
  isrc text,
  is_explicit boolean not null default false,
  status text not null default 'draft' check (status in ('draft','pending_review','approved','published','rejected','takedown')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (release_id,contributor_id)
    references public.zune_music_releases(id,contributor_id) on delete cascade,
  unique(release_id,track_number)
);
create index if not exists zune_music_tracks_contributor_status_idx
  on public.zune_music_tracks(contributor_id,status);
create index if not exists zune_music_tracks_release_idx
  on public.zune_music_tracks(release_id,track_number);

create table if not exists public.zune_music_track_assets (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references public.zune_music_tracks(id) on delete cascade,
  asset_kind text not null check (asset_kind in ('master','rendition')),
  quality text not null check (quality in ('source_master','aac_128','aac_256','flac_lossless','hi_res')),
  object_path text not null unique check (object_path like 'tracks/' || track_id::text || '/%'),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  sha256_hex text not null check (sha256_hex ~ '^[0-9a-f]{64}$'),
  processing_status text not null default 'staged' check (processing_status in ('staged','processing','ready','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(track_id,asset_kind,quality)
);
create index if not exists zune_music_track_assets_track_status_idx
  on public.zune_music_track_assets(track_id,processing_status);

create table if not exists public.zune_music_release_rights (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.zune_music_releases(id) on delete cascade,
  rights_holder_name text not null check (char_length(btrim(rights_holder_name)) between 1 and 180),
  rights_holder_contributor_id uuid references public.zune_music_contributors(id) on delete set null,
  territory_code text not null check (territory_code = '*' or territory_code ~ '^[A-Z]{2}$'),
  valid_from timestamptz not null,
  valid_until timestamptz,
  agreement_reference text,
  status text not null default 'pending' check (status in ('pending','active','expired','revoked')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (valid_until is null or valid_until > valid_from),
  unique(release_id,territory_code,rights_holder_name)
);
create index if not exists zune_music_release_rights_window_idx
  on public.zune_music_release_rights(release_id,status,valid_from,valid_until);

create or replace function public.zune_music_release_globally_licensed(p_release_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.zune_music_release_rights rr
    where rr.release_id = p_release_id
      and rr.status = 'active'
      and rr.territory_code = '*'
      and rr.valid_from <= pg_catalog.now()
      and (rr.valid_until is null or rr.valid_until > pg_catalog.now())
  );
$$;
revoke all on function public.zune_music_release_globally_licensed(uuid) from public, anon, authenticated;
grant execute on function public.zune_music_release_globally_licensed(uuid) to anon, authenticated;

-- Dedicated private bucket. Existing public buckets used by Marketplace/Reels are untouched.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values (
  'zune-music-private',
  'zune-music-private',
  false,
  524288000,
  array['audio/mpeg','audio/mp4','audio/aac','audio/flac','audio/wav','audio/ogg','audio/webm']::text[]
)
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1 from storage.buckets
    where id = 'zune-music-private' and public = false
  ) then
    raise exception 'zune-music-private must exist and remain private';
  end if;
end;
$$;

alter table public.zune_music_contributors enable row level security;
alter table public.zune_music_releases enable row level security;
alter table public.zune_music_tracks enable row level security;
alter table public.zune_music_track_assets enable row level security;
alter table public.zune_music_release_rights enable row level security;

revoke all on table public.zune_music_contributors from public, anon, authenticated;
revoke all on table public.zune_music_releases from public, anon, authenticated;
revoke all on table public.zune_music_tracks from public, anon, authenticated;
revoke all on table public.zune_music_track_assets from public, anon, authenticated;
revoke all on table public.zune_music_release_rights from public, anon, authenticated;

grant select, insert on public.zune_music_contributors to authenticated;
grant update (display_name,public_slug,bio,country_code) on public.zune_music_contributors to authenticated;
grant update (status,reviewed_by,reviewed_at,review_note,updated_at) on public.zune_music_contributors to authenticated;
grant select, insert on public.zune_music_releases to authenticated;
grant select on public.zune_music_releases to anon;
grant update (title,release_type,release_date,metadata) on public.zune_music_releases to authenticated;
grant update (status,updated_at) on public.zune_music_releases to authenticated;
grant select, insert on public.zune_music_tracks to authenticated;
grant select on public.zune_music_tracks to anon;
grant update (title,track_number,duration_ms,isrc,is_explicit) on public.zune_music_tracks to authenticated;
grant update (status,updated_at) on public.zune_music_tracks to authenticated;
grant select on public.zune_music_track_assets to authenticated;
grant select on public.zune_music_release_rights to authenticated;

create policy "music contributors owner read"
on public.zune_music_contributors for select to authenticated
using (user_id = (select auth.uid()));
create policy "music contributors owner pending application"
on public.zune_music_contributors for insert to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
);
create policy "music contributors owner pending update"
on public.zune_music_contributors for update to authenticated
using (user_id = (select auth.uid()) and status = 'pending')
with check (user_id = (select auth.uid()) and status = 'pending' and reviewed_by is null and reviewed_at is null);
create policy "music contributors admin manage"
on public.zune_music_contributors for all to authenticated
using (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'))
with check (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

create policy "music releases public published read"
on public.zune_music_releases for select to anon,authenticated
using (status = 'published' and (release_date is null or release_date <= now()) and public.zune_music_release_globally_licensed(id));
create policy "music releases contributor read"
on public.zune_music_releases for select to authenticated
using (exists(select 1 from public.zune_music_contributors c where c.id = contributor_id and c.user_id = (select auth.uid())));
create policy "music releases approved contributor draft insert"
on public.zune_music_releases for insert to authenticated
with check (
  status = 'draft' and exists(
    select 1 from public.zune_music_contributors c
    where c.id = contributor_id and c.user_id = (select auth.uid()) and c.status = 'approved'
  )
);
create policy "music releases approved contributor draft update"
on public.zune_music_releases for update to authenticated
using (status = 'draft' and exists(
  select 1 from public.zune_music_contributors c
  where c.id = contributor_id and c.user_id = (select auth.uid()) and c.status = 'approved'
))
with check (status in ('draft','pending_review') and exists(
  select 1 from public.zune_music_contributors c
  where c.id = contributor_id and c.user_id = (select auth.uid()) and c.status = 'approved'
));
create policy "music releases admin manage"
on public.zune_music_releases for all to authenticated
using (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'))
with check (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

create policy "music tracks public published read"
on public.zune_music_tracks for select to anon,authenticated
using (status = 'published' and exists(
  select 1 from public.zune_music_releases r
  where r.id = release_id and r.status = 'published'
  and (r.release_date is null or r.release_date <= now())
  and public.zune_music_release_globally_licensed(r.id)
));
create policy "music tracks contributor read"
on public.zune_music_tracks for select to authenticated
using (exists(select 1 from public.zune_music_contributors c where c.id = contributor_id and c.user_id = (select auth.uid())));
create policy "music tracks approved contributor draft insert"
on public.zune_music_tracks for insert to authenticated
with check (
  status = 'draft' and exists(
    select 1 from public.zune_music_contributors c
    join public.zune_music_releases r on r.contributor_id = c.id
    where c.id = contributor_id and c.user_id = (select auth.uid())
      and c.status = 'approved' and r.id = release_id and r.status = 'draft'
  )
);
create policy "music tracks approved contributor draft update"
on public.zune_music_tracks for update to authenticated
using (status = 'draft' and exists(
  select 1 from public.zune_music_contributors c
  where c.id = contributor_id and c.user_id = (select auth.uid()) and c.status = 'approved'
))
with check (status in ('draft','pending_review') and exists(
  select 1 from public.zune_music_contributors c
  where c.id = contributor_id and c.user_id = (select auth.uid()) and c.status = 'approved'
));
create policy "music tracks admin manage"
on public.zune_music_tracks for all to authenticated
using (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'))
with check (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

create policy "music track assets admin read"
on public.zune_music_track_assets for select to authenticated
using (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));
create policy "music rights admin manage"
on public.zune_music_release_rights for all to authenticated
using (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'))
with check (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));
grant insert,update,delete on public.zune_music_release_rights to authenticated;

comment on table public.zune_music_contributors is 'Separate Artist and Record Label applications; does not alter the shared ZUNE user_role enum.';
comment on table public.zune_music_releases is 'Music release catalogue; only Admin can change moderation/publication status.';
comment on table public.zune_music_tracks is 'Track metadata; only Admin can change moderation/publication status.';
comment on table public.zune_music_track_assets is 'Private audio object manifest; object access is server-side only.';
comment on table public.zune_music_release_rights is 'Territory and time-window licensing evidence reviewed by Admin.';
