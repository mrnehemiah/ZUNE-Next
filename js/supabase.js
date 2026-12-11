/* ZUNE Next -> shared ZUNE Marketplace Supabase project.
   Publishable key is intended for browser use. Never put service_role/secret keys here. */
(() => {
  const SUPABASE_URL = "https://rpkogiieegqgxqbzwxwo.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_2TEqZv-NBM9n5knU46ngqA_wqO3V1uf";
  if (!window.supabase?.createClient) {
    console.error("Supabase JS SDK haijapakiwa.");
    return;
  }
  window.zuneSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
})();
