begin;

select plan(20);

select has_table('public','zune_music_contributors','music contributor applications table exists');
select has_table('public','zune_music_releases','music releases table exists');
select has_table('public','zune_music_tracks','music tracks table exists');
select has_table('public','zune_music_track_assets','private audio asset manifest table exists');
select has_table('public','zune_music_release_rights','release rights table exists');
select has_view('public','zune_music_public_contributors','safe public contributor view exists');
select is((select string_agg(enumlabel,',' order by enumsortorder) from pg_type t join pg_enum e on e.enumtypid=t.oid where t.typname='user_role'),'buyer,vendor,admin,driver','shared ZUNE user role enum remains unchanged');

select ok((select relrowsecurity from pg_class where oid='public.zune_music_contributors'::regclass),'RLS enabled on contributors');
select ok((select relrowsecurity from pg_class where oid='public.zune_music_releases'::regclass),'RLS enabled on releases');
select ok((select relrowsecurity from pg_class where oid='public.zune_music_tracks'::regclass),'RLS enabled on tracks');
select ok((select relrowsecurity from pg_class where oid='public.zune_music_track_assets'::regclass),'RLS enabled on track assets');
select ok((select relrowsecurity from pg_class where oid='public.zune_music_release_rights'::regclass),'RLS enabled on release rights');

select ok(exists(select 1 from storage.buckets where id='zune-music-private' and public=false),'dedicated music bucket exists and is private');
select is((select count(*)::integer from pg_policies where schemaname='storage' and tablename='objects' and (coalesce(qual,'') ilike '%zune-music-private%' or coalesce(with_check,'') ilike '%zune-music-private%')),0,'no direct client Storage object policies for music bucket');
select ok(not has_table_privilege('anon','public.zune_music_track_assets','select'),'anonymous users cannot read private asset manifest');
select ok(has_table_privilege('anon','public.zune_music_releases','select'),'anonymous catalogue readers can select releases subject to RLS');
select ok(has_table_privilege('anon','public.zune_music_tracks','select'),'anonymous catalogue readers can select tracks subject to RLS');
select ok(not exists(select 1 from pg_policies where schemaname='public' and tablename='zune_music_release_rights' and 'anon'=any(roles)),'anonymous users have no rights-table policy');
select ok(not exists(select 1 from information_schema.columns where table_schema='public' and table_name='zune_music_public_contributors' and column_name in ('user_id','review_note','reviewed_by')),'public contributor view omits account and review fields');
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='zune_music_releases' and policyname='music releases public published read'),'public catalogue policy is scoped to published releases');

select * from finish();
rollback;
