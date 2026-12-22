begin;

select plan(20);

select has_table('public','zune_music_download_policies','download policies table exists');
select has_table('public','zune_music_download_entitlements','download entitlements table exists');
select has_table('public','zune_music_download_devices','download devices table exists');
select has_table('public','zune_music_downloads','download records table exists');
select has_table('public','zune_music_offline_licenses','offline licenses table exists');
select has_table('public','zune_music_download_notification_preferences','notification preferences table exists');
select has_table('public','zune_music_download_events','download events table exists');

select ok((select relrowsecurity from pg_class where oid='public.zune_music_download_policies'::regclass),'RLS enabled on download policies');
select ok((select relrowsecurity from pg_class where oid='public.zune_music_download_entitlements'::regclass),'RLS enabled on entitlements');
select ok((select relrowsecurity from pg_class where oid='public.zune_music_download_devices'::regclass),'RLS enabled on devices');
select ok((select relrowsecurity from pg_class where oid='public.zune_music_downloads'::regclass),'RLS enabled on downloads');
select ok((select relrowsecurity from pg_class where oid='public.zune_music_offline_licenses'::regclass),'RLS enabled on offline licenses');
select ok((select relrowsecurity from pg_class where oid='public.zune_music_download_notification_preferences'::regclass),'RLS enabled on notification preferences');
select ok((select relrowsecurity from pg_class where oid='public.zune_music_download_events'::regclass),'RLS enabled on download events');

select is((select monthly_download_limit from public.zune_music_download_policies where plan_code='free'),20,'Free quota is 20');
select is((select monthly_download_limit from public.zune_music_download_policies where plan_code='individual'),500,'Individual quota is 500');
select is((select monthly_download_limit from public.zune_music_download_policies where plan_code='student'),500,'Student quota is 500');
select is((select monthly_download_limit from public.zune_music_download_policies where plan_code='family'),500,'Family quota is 500 per entitled member');

select ok(exists(select 1 from pg_trigger where tgname='zune_music_device_limit_guard' and not tgisinternal),'five-device guard trigger exists');
select ok(exists(select 1 from pg_trigger where tgname='zune_music_monthly_quota_guard' and not tgisinternal),'monthly quota guard trigger exists');

select * from finish();
rollback;
