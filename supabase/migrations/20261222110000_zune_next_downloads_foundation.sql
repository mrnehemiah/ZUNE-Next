-- ZUNE Next Downloads & Offline System foundation.
-- Review and apply only after explicit production approval.
-- Isolated music tables; does not modify Marketplace, seller allocations or driver payouts.

create table if not exists public.zune_music_download_policies (
  plan_code text primary key check (plan_code in ('free','individual','student','family')),
  monthly_download_limit integer not null check (monthly_download_limit >= 0),
  offline_storage_limit integer null check (offline_storage_limit is null or offline_storage_limit >= 0),
  default_quality text not null default 'adaptive' check (default_quality in ('adaptive','aac_128','aac_256','flac_lossless','hi_res')),
  network_mode text not null default 'user_choice' check (network_mode in ('wifi_only','wifi_and_mobile','user_choice')),
  quota_reset_mode text not null check (quota_reset_mode in ('calendar_month','billing_cycle')),
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.zune_music_download_policies
  (plan_code, monthly_download_limit, offline_storage_limit, default_quality, network_mode, quota_reset_mode)
values
  ('free',20,null,'adaptive','user_choice','calendar_month'),
  ('individual',500,null,'adaptive','user_choice','billing_cycle'),
  ('student',500,null,'adaptive','user_choice','billing_cycle'),
  ('family',500,null,'adaptive','user_choice','billing_cycle')
on conflict (plan_code) do nothing;

create table if not exists public.zune_music_download_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_code text not null check (plan_code in ('individual','student','family')),
  billing_period_start timestamptz not null,
  billing_period_end timestamptz not null,
  status text not null default 'active' check (status in ('active','paused','expired','cancelled')),
  source_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (billing_period_end > billing_period_start)
);
create index if not exists zune_music_entitlements_user_status_idx
  on public.zune_music_download_entitlements(user_id,status,billing_period_end desc);

create table if not exists public.zune_music_download_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_name text not null,
  platform text not null default 'web',
  device_fingerprint_hash text not null,
  is_primary boolean not null default false,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique(user_id,device_fingerprint_hash)
);
create unique index if not exists zune_music_one_primary_device_idx
  on public.zune_music_download_devices(user_id) where is_primary and revoked_at is null;
create index if not exists zune_music_devices_user_active_idx
  on public.zune_music_download_devices(user_id,last_seen_at desc) where revoked_at is null;

create table if not exists public.zune_music_downloads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id uuid references public.zune_music_download_devices(id) on delete set null,
  track_id text not null,
  track_title text not null,
  artist_name text,
  album_title text,
  artwork_url text,
  quality text not null default 'adaptive' check (quality in ('adaptive','aac_128','aac_256','flac_lossless','hi_res')),
  status text not null default 'queued' check (status in ('queued','downloading','paused','completed','failed','cancelled','removed')),
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes >= 0),
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  removed_at timestamptz
);
create index if not exists zune_music_downloads_user_created_idx
  on public.zune_music_downloads(user_id,created_at desc);
create index if not exists zune_music_downloads_queue_idx
  on public.zune_music_downloads(user_id,status,created_at) where status in ('queued','downloading','paused','failed');

create table if not exists public.zune_music_offline_licenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  download_id uuid not null references public.zune_music_downloads(id) on delete cascade,
  device_id uuid not null references public.zune_music_download_devices(id) on delete cascade,
  license_token_hash text not null,
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  status text not null default 'active' check (status in ('active','expired','revoked')),
  created_at timestamptz not null default now(),
  check (expires_at > issued_at)
);
create index if not exists zune_music_licenses_user_expiry_idx
  on public.zune_music_offline_licenses(user_id,expires_at desc);

create table if not exists public.zune_music_download_notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferred_network_mode text not null default 'wifi_only' check (preferred_network_mode in ('wifi_only','wifi_and_mobile')),
  preferred_quality text not null default 'adaptive' check (preferred_quality in ('adaptive','aac_128','aac_256','flac_lossless','hi_res')),
  smart_downloads_enabled boolean not null default true,
  download_started boolean not null default true,
  download_completed boolean not null default true,
  download_failed boolean not null default true,
  queue_updates boolean not null default true,
  storage_alerts boolean not null default true,
  quota_warnings boolean not null default true,
  license_expiry_reminders boolean not null default true,
  new_device_alerts boolean not null default true,
  smart_download_updates boolean not null default true,
  app_notifications boolean not null default true,
  push_notifications boolean not null default true,
  smart_chat_notifications boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.zune_music_download_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  download_id uuid references public.zune_music_downloads(id) on delete set null,
  event_type text not null check (event_type in ('started','completed','failed','paused','resumed','cancelled','removed','quota_blocked','license_expiring','device_added','device_revoked')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists zune_music_download_events_user_created_idx
  on public.zune_music_download_events(user_id,created_at desc);

-- Internal trigger guard: enforce device cap and monthly quota server-side.
create or replace function public.zune_music_guard_device_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  active_count integer;
begin
  if auth.uid() is not null and auth.uid() <> new.user_id then
    raise exception 'Cannot register a device for another account' using errcode = '42501';
  end if;
  select count(*) into active_count
  from public.zune_music_download_devices
  where user_id = new.user_id and revoked_at is null
    and (tg_op = 'INSERT' or id <> new.id);
  if active_count >= 5 then
    raise exception 'Maximum of five active devices reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.zune_music_guard_device_limit() from public, anon, authenticated;
drop trigger if exists zune_music_device_limit_guard on public.zune_music_download_devices;
create trigger zune_music_device_limit_guard
before insert or update of revoked_at on public.zune_music_download_devices
for each row when (new.revoked_at is null)
execute function public.zune_music_guard_device_limit();

create or replace function public.zune_music_revoke_device_licenses()
returns trigger
language plpgsql
security definer
set search_path = ''
as $zune$
begin
  if new.revoked_at is not null and old.revoked_at is null then
    update public.zune_music_offline_licenses
      set status = 'revoked'
      where device_id = new.id and user_id = new.user_id and status = 'active';
  end if;
  return new;
end;
$zune$;
revoke all on function public.zune_music_revoke_device_licenses() from public, anon, authenticated;
drop trigger if exists zune_music_revoke_device_licenses_trigger on public.zune_music_download_devices;
create trigger zune_music_revoke_device_licenses_trigger
after update of revoked_at on public.zune_music_download_devices
for each row execute function public.zune_music_revoke_device_licenses();

create or replace function public.zune_music_guard_monthly_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text := 'free';
  v_start timestamptz;
  v_end timestamptz;
  v_limit integer;
  v_used integer;
begin
  if auth.uid() is not null and auth.uid() <> new.user_id then
    raise exception 'Cannot create a download for another account' using errcode = '42501';
  end if;
  -- Inserts are always new quota reservations; clients cannot backdate or pre-mark them failed.
  if tg_op = 'INSERT' then
    new.created_at := pg_catalog.now();
    new.status := 'queued';
    if new.device_id is not null and not exists (
      select 1 from public.zune_music_download_devices d
      where d.id = new.device_id and d.user_id = new.user_id and d.revoked_at is null
    ) then
      raise exception 'Download device is not authorized for this account' using errcode = '42501';
    end if;
  elsif not (old.status = 'failed' and new.status = 'queued') then
    return new;
  end if;

  select e.plan_code, e.billing_period_start, e.billing_period_end
    into v_plan, v_start, v_end
  from public.zune_music_download_entitlements e
  where e.user_id = new.user_id and e.status = 'active'
    and e.billing_period_start <= pg_catalog.now() and e.billing_period_end > pg_catalog.now()
  order by e.billing_period_end desc limit 1;

  if not found then
    v_plan := 'free';
    v_start := pg_catalog.date_trunc('month', pg_catalog.now());
    v_end := v_start + interval '1 month';
  end if;

  select p.monthly_download_limit into v_limit
  from public.zune_music_download_policies p
  where p.plan_code = v_plan and p.enabled = true;

  if v_limit is null then
    raise exception 'Download policy is not configured for this plan' using errcode = 'P0001';
  end if;

  -- Serialize quota checks per account so concurrent requests cannot exceed the fixed limit.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text, 0));

  select count(*) into v_used
  from public.zune_music_downloads d
  where d.user_id = new.user_id
    and d.created_at >= v_start and d.created_at < v_end
    and d.status not in ('failed','cancelled');

  if v_used >= v_limit then
    raise exception 'Monthly download quota reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.zune_music_guard_monthly_quota() from public, anon, authenticated;
drop trigger if exists zune_music_monthly_quota_guard on public.zune_music_downloads;
create trigger zune_music_monthly_quota_guard
before insert or update of status on public.zune_music_downloads
for each row execute function public.zune_music_guard_monthly_quota();

create or replace function public.zune_music_guard_download_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $zune$
begin
  if auth.uid() is not null then
    if new.user_id <> old.user_id or new.created_at <> old.created_at then
      raise exception 'Download ownership and creation time are immutable' using errcode = '42501';
    end if;
    if not (
      (old.status = 'queued' and new.status in ('paused','cancelled')) or
      (old.status = 'paused' and new.status in ('queued','cancelled')) or
      (old.status = 'failed' and new.status = 'queued') or
      (old.status = 'completed' and new.status = 'removed')
    ) then
      raise exception 'Invalid download status transition' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$zune$;
revoke all on function public.zune_music_guard_download_update() from public, anon, authenticated;
drop trigger if exists zune_music_download_update_guard on public.zune_music_downloads;
create trigger zune_music_download_update_guard
before update on public.zune_music_downloads
for each row execute function public.zune_music_guard_download_update();

revoke all on table public.zune_music_download_policies from anon, authenticated;
revoke all on table public.zune_music_download_entitlements from anon, authenticated;
revoke all on table public.zune_music_download_devices from anon, authenticated;
revoke all on table public.zune_music_downloads from anon, authenticated;
revoke all on table public.zune_music_offline_licenses from anon, authenticated;
revoke all on table public.zune_music_download_notification_preferences from anon, authenticated;
revoke all on table public.zune_music_download_events from anon, authenticated;

alter table public.zune_music_download_policies enable row level security;
alter table public.zune_music_download_entitlements enable row level security;
alter table public.zune_music_download_devices enable row level security;
alter table public.zune_music_downloads enable row level security;
alter table public.zune_music_offline_licenses enable row level security;
alter table public.zune_music_download_notification_preferences enable row level security;
alter table public.zune_music_download_events enable row level security;

create policy "music download policies readable by signed-in users"
on public.zune_music_download_policies for select to authenticated using (enabled = true);
create policy "music download policies manageable by ZUNE admins"
on public.zune_music_download_policies for all to authenticated
using (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'))
with check (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

create policy "music entitlements readable by owner or admin"
on public.zune_music_download_entitlements for select to authenticated
using (user_id = (select auth.uid()) or exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));
create policy "music entitlements manageable by ZUNE admins"
on public.zune_music_download_entitlements for all to authenticated
using (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'))
with check (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

create policy "music devices owner access"
on public.zune_music_download_devices for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));
create policy "music devices admin read"
on public.zune_music_download_devices for select to authenticated
using (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

create policy "music downloads owner access"
on public.zune_music_downloads for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));
create policy "music downloads admin read"
on public.zune_music_downloads for select to authenticated
using (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

create policy "music offline licenses owner read"
on public.zune_music_offline_licenses for select to authenticated
using (user_id = (select auth.uid()));
create policy "music offline licenses admin manage"
on public.zune_music_offline_licenses for all to authenticated
using (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'))
with check (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

create policy "music notification preferences owner access"
on public.zune_music_download_notification_preferences for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "music download events owner read"
on public.zune_music_download_events for select to authenticated
using (user_id = (select auth.uid()));
create policy "music download events admin read"
on public.zune_music_download_events for select to authenticated
using (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

grant select, insert, update, delete on public.zune_music_download_policies to authenticated;
grant select, insert, update, delete on public.zune_music_download_devices to authenticated;
grant select, insert on public.zune_music_downloads to authenticated;
grant update (status, removed_at) on public.zune_music_downloads to authenticated;
grant select, insert, update, delete on public.zune_music_download_entitlements to authenticated;
grant select, insert, update, delete on public.zune_music_offline_licenses to authenticated;
grant select, insert, update on public.zune_music_download_notification_preferences to authenticated;
grant select on public.zune_music_download_events to authenticated;

comment on table public.zune_music_download_policies is 'ZUNE Next plan-level download quotas and offline storage settings.';
comment on table public.zune_music_download_entitlements is 'Trusted billing entitlement periods; populated only by approved billing/admin workflows.';
comment on table public.zune_music_download_devices is 'Per-account authorized devices, capped at five active devices.';
comment on table public.zune_music_downloads is 'Per-account music download queue and offline library.';
comment on table public.zune_music_offline_licenses is '30-day offline playback license records; token hashes only, never raw license secrets.';
