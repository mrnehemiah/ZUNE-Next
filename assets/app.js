(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const cfg = window.ZUNE_NEXT_CONFIG || {};
  const state = { client: null, user: null, downloads: [], devices: [], licenses: [], policy: null, preferences: null, filter: "all" };
  const notice = (message, error = false) => { $("notice").textContent = message; $("notice").style.background = error ? "#fff0ef" : "#f0efff"; $("notice").style.color = error ? "#bd514c" : "#6652d8"; };
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const date = (value) => value ? new Intl.DateTimeFormat(undefined,{dateStyle:"medium"}).format(new Date(value)) : "—";
  const statusClass = (s) => ["completed","active","downloading","queued","failed","expired"].includes(s) ? s : "";
  const supabaseReady = () => cfg.supabaseUrl && cfg.supabasePublishableKey && !cfg.supabasePublishableKey.startsWith("YOUR_");

  async function init() {
    $("year").textContent = new Date().getFullYear();
    $("refresh-button").addEventListener("click", refresh);
    $("signout-button").addEventListener("click", signOut);
    $("login-button").addEventListener("click", () => $("login-button").setAttribute("aria-busy","true"));
    $("auth-form").addEventListener("submit", signIn);
    $("close-auth").addEventListener("click", () => $("auth-dialog").close());
    $("close-storage").addEventListener("click", () => $("storage-dialog").close());
    $("close-storage-action").addEventListener("click", () => $("storage-dialog").close());
    $("review-storage").addEventListener("click", showStorageSuggestions);
    $("download-filter").addEventListener("click", cycleFilter);
    $("retry-failed").addEventListener("click", () => updateByStatus("failed","queued"));
    $("clear-completed").addEventListener("click", clearCompleted);
    $("authorize-device").addEventListener("click", authorizeThisDevice);
    $("save-preferences").addEventListener("click", savePreferences);
    if (!supabaseReady()) {
      setConnection(false,"Setup required");
      notice("Add the ZUNE Supabase publishable key in config.js, then reload. No secret key is needed in the browser.",true);
      $("auth-dialog").showModal();
      $("auth-error").textContent = "Supabase publishable key is not configured yet.";
      return;
    }
    if (!window.supabase?.createClient) {
      setConnection(false,"Client unavailable");
      notice("Supabase client could not load. Check your connection and reload.",true);
      return;
    }
    state.client = window.supabase.createClient(cfg.supabaseUrl,cfg.supabasePublishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
    const {data,error} = await state.client.auth.getSession();
    if (error) { notice(error.message,true); return; }
    state.user = data.session?.user || null;
    if (state.user) await refresh(); else openAuth();
    state.client.auth.onAuthStateChange((_event,session) => {
      state.user = session?.user || null;
      if (state.user) refresh(); else renderSignedOut();
    });
  }
  function setConnection(online,label) {
    $("connection-dot").parentElement.classList.toggle("online",online);
    $("connection-label").textContent = label;
  }
  function openAuth() { $("auth-dialog").showModal(); }
  function renderSignedOut() {
    setConnection(false,"Signed out");
    $("user-label").textContent = "Not signed in";
    $("signout-button").hidden = true;
    ["quota-value","device-value","license-value","download-value","storage-count"].forEach(id => $(id).textContent = "—");
    $("downloads-body").innerHTML = '<tr><td colspan="5" class="empty">Sign in to load your downloads.</td></tr>';
    $("devices-list").innerHTML = '<div class="empty">Sign in to see your devices.</div>';
    $("licenses-list").innerHTML = '<div class="empty">Sign in to see offline licenses.</div>';
    $("queue-list").innerHTML = '<div class="empty">No queued downloads.</div>';
  }
  async function signIn(event) {
    event.preventDefault();
    if (!state.client) return;
    const button = $("login-button"); button.disabled = true; button.textContent = "Signing in…"; $("auth-error").textContent = "";
    const {data,error} = await state.client.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});
    button.disabled = false; button.textContent = "Sign in";
    if (error) { $("auth-error").textContent = error.message; return; }
    state.user = data.user; $("auth-dialog").close(); await refresh();
  }
  async function signOut() {
    if (!state.client) return;
    const {error} = await state.client.auth.signOut();
    if (error) notice(error.message,true); else { state.user = null; renderSignedOut(); notice("You have signed out."); }
  }
  async function query(table, columns="*") {
    const {data,error} = await state.client.from(table).select(columns);
    if (error) throw error;
    return data || [];
  }
  async function refresh() {
    if (!state.client || !state.user) return;
    setConnection(navigator.onLine,"Connected");
    $("user-label").textContent = state.user.email || "ZUNE member";
    $("signout-button").hidden = false;
    notice("Loading your download account…");
    try {
      const [downloads,devices,licenses,policies,entitlements,preferences] = await Promise.all([
        query("zune_music_downloads","id,user_id,track_title,artist_name,album_title,quality,status,created_at,completed_at,device_id,file_size_bytes"),
        query("zune_music_download_devices","id,user_id,device_name,platform,is_primary,last_seen_at,revoked_at,created_at"),
        query("zune_music_offline_licenses","id,user_id,download_id,device_id,issued_at,expires_at,status"),
        query("zune_music_download_policies","plan_code,monthly_download_limit,offline_storage_limit,default_quality,enabled"),
        query("zune_music_download_entitlements","plan_code,billing_period_start,billing_period_end,status"),
        query("zune_music_download_notification_preferences","*")
      ]);
      state.downloads = downloads; state.devices = devices.filter(d=>!d.revoked_at); state.licenses = licenses; state.policy = policies; state.preferences = preferences[0] || null;
      const activeEntitlement = entitlements.find(e=>e.status==="active");
      const plan = activeEntitlement?.plan_code || "free";
      const policy = policies.find(p=>p.plan_code===plan) || policies.find(p=>p.plan_code==="free");
      $("plan-label").textContent = "Plan: " + plan.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());
      const start = activeEntitlement?.billing_period_start ? new Date(activeEntitlement.billing_period_start) : new Date(new Date().getFullYear(),new Date().getMonth(),1);
      const end = activeEntitlement?.billing_period_end ? new Date(activeEntitlement.billing_period_end) : new Date(new Date().getFullYear(),new Date().getMonth()+1,1);
      const used = downloads.filter(d=>new Date(d.created_at)>=start && new Date(d.created_at)<end && !["failed","cancelled"].includes(d.status)).length;
      const limit = policy?.monthly_download_limit ?? (plan==="free"?20:500);
      $("quota-value").textContent = used + " / " + limit;
      $("quota-caption").textContent = Math.max(0,limit-used) + " remaining this period";
      $("quota-progress").style.width = Math.min(100,used/Math.max(1,limit)*100) + "%";
      $("device-value").textContent = state.devices.length + " / 5"; $("device-count").textContent = state.devices.length + "/5";
      $("license-value").textContent = licenses.filter(l=>l.status==="active" && new Date(l.expires_at)>new Date()).length;
      $("download-value").textContent = downloads.length; $("storage-count").textContent = downloads.filter(d=>d.status==="completed").length;
      renderDownloads(); renderQueue(); renderDevices(); renderLicenses(); renderPreferences();
      notice("Your ZUNE Next download data is up to date.");
    } catch (error) {
      notice("Could not load Downloads data: " + error.message + ". The database migration must be reviewed and applied before this module can connect.",true);
      setConnection(false,"Database setup pending");
    }
  }
  function renderDownloads() {
    const list = state.downloads.filter(d=>state.filter==="all" || d.status===state.filter);
    $("downloads-body").innerHTML = list.length ? list.map(d=>'<tr><td><div class="track-cell"><span class="cover">♫</span><span>'+escapeHtml(d.track_title||"Untitled track")+'<small style="display:block;color:#9aa3b5;font-weight:400">'+escapeHtml(d.artist_name||d.album_title||"ZUNE music")+'</small></span></div></td><td>'+escapeHtml((d.quality||"adaptive").toUpperCase())+'</td><td><span class="status '+statusClass(d.status)+'">'+escapeHtml(d.status)+'</span></td><td>'+date(d.created_at)+'</td><td><button class="mini-action" data-remove="'+escapeHtml(d.id)+'">Remove</button></td></tr>').join("") : '<tr><td colspan="5" class="empty">No downloads found.</td></tr>';
    $("downloads-body").querySelectorAll("[data-remove]").forEach(b=>b.addEventListener("click",()=>removeDownload(b.dataset.remove)));
  }
  function renderQueue() {
    const queue = state.downloads.filter(d=>["queued","downloading","paused","failed"].includes(d.status));
    $("queue-count").textContent = queue.length;
    $("queue-list").innerHTML = queue.length ? queue.map(d=>'<div class="list-item"><span class="cover">⇩</span><div class="list-main"><strong>'+escapeHtml(d.track_title||"Untitled track")+'</strong><small>'+escapeHtml(d.status)+' · '+escapeHtml(d.quality||"adaptive")+'</small></div><button class="mini-action" data-queue-id="'+escapeHtml(d.id)+'" data-next="'+(d.status==="paused"?"queued":"paused")+'">'+(d.status==="paused"?"Resume":"Pause")+'</button></div>').join("") : '<div class="empty">No queued downloads.</div>';
    $("queue-list").querySelectorAll("[data-queue-id]").forEach(b=>b.addEventListener("click",()=>setDownloadStatus(b.dataset.queueId,b.dataset.next)));
  }
  function renderDevices() {
    $("devices-list").innerHTML = state.devices.length ? state.devices.map(d=>'<div class="list-item"><span class="cover">▣</span><div class="list-main"><strong>'+escapeHtml(d.device_name||"Authorized device")+(d.is_primary?' · Primary':'')+'</strong><small>'+escapeHtml(d.platform||"Device")+' · Last active '+date(d.last_seen_at)+'</small></div>'+(d.is_primary?'':'<button class="mini-action" data-primary="'+escapeHtml(d.id)+'">Make primary</button>')+'<button class="mini-action" data-revoke="'+escapeHtml(d.id)+'">Remove</button></div>').join("") : '<div class="empty">No authorized devices registered.</div>';
    $("devices-list").querySelectorAll("[data-revoke]").forEach(b=>b.addEventListener("click",()=>revokeDevice(b.dataset.revoke)));
    $("devices-list").querySelectorAll("[data-primary]").forEach(b=>b.addEventListener("click",()=>makePrimaryDevice(b.dataset.primary)));
  }
  function renderPreferences() {
    const p = state.preferences || {};
    $("network-preference").value = p.preferred_network_mode || "wifi_only";
    $("quality-preference").value = p.preferred_quality || "adaptive";
    $("smart-downloads").checked = p.smart_downloads_enabled !== false;
    $("push-notifications").checked = p.push_notifications !== false;
    $("smart-chat-notifications").checked = p.smart_chat_notifications === true;
  }
  async function savePreferences() {
    const payload = {
      user_id: state.user.id,
      preferred_network_mode: $("network-preference").value,
      preferred_quality: $("quality-preference").value,
      smart_downloads_enabled: $("smart-downloads").checked,
      push_notifications: $("push-notifications").checked,
      smart_chat_notifications: $("smart-chat-notifications").checked,
      updated_at: new Date().toISOString()
    };
    const {error} = await state.client.from("zune_music_download_notification_preferences").upsert(payload,{onConflict:"user_id"});
    if (error) notice(error.message,true); else { state.preferences = payload; notice("Download preferences saved."); }
  }
  async function authorizeThisDevice() {
    if (!state.user) return;
    if (state.devices.length >= 5) { notice("You have reached the five-device limit. Remove a device before adding another.",true); return; }
    try {
      let localId = localStorage.getItem("zune-next-device-id");
      if (!localId) { localId = crypto.randomUUID(); localStorage.setItem("zune-next-device-id",localId); }
      const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(localId));
      const fingerprint = Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,"0")).join("");
      const ua = navigator.userAgent;
      const deviceName = /Android/i.test(ua) ? "Android device" : /iPhone|iPad/i.test(ua) ? "Apple mobile device" : /Windows/i.test(ua) ? "Windows device" : /Mac/i.test(ua) ? "Mac device" : "Web browser";
      const {error} = await state.client.from("zune_music_download_devices").upsert({
        user_id:state.user.id,device_name:deviceName,platform:navigator.platform||"web",
        device_fingerprint_hash:fingerprint,is_primary:state.devices.length===0,
        last_seen_at:new Date().toISOString(),revoked_at:null
      },{onConflict:"user_id,device_fingerprint_hash"});
      if(error) notice(error.message,true); else { notice("This device is now authorized."); await refresh(); }
    } catch(error) { notice("Device authorization needs a secure browser context: "+error.message,true); }
  }
  function renderLicenses() {
    $("licenses-list").innerHTML = state.licenses.length ? state.licenses.map(l=>'<div class="list-item"><span class="cover">◉</span><div class="list-main"><strong>Offline access</strong><small>'+escapeHtml(l.status)+' · Expires '+date(l.expires_at)+'</small></div><span class="status '+statusClass(new Date(l.expires_at)>new Date()?"active":"expired")+'">'+(new Date(l.expires_at)>new Date()?"Valid":"Expired")+'</span></div>').join("") : '<div class="empty">No offline licenses yet.</div>';
  }
  async function setDownloadStatus(id,status) {
    const {error} = await state.client.from("zune_music_downloads").update({status}).eq("id",id).eq("user_id",state.user.id);
    if(error) notice(error.message,true); else await refresh();
  }
  async function removeDownload(id) {
    if(!confirm("Remove this download from your ZUNE offline list?")) return;
    const {error} = await state.client.from("zune_music_downloads").update({status:"removed",removed_at:new Date().toISOString()}).eq("id",id).eq("user_id",state.user.id);
    if(error) notice(error.message,true); else { notice("Download removed from this account's offline list."); await refresh(); }
  }
  async function makePrimaryDevice(id) {
    const clear = await state.client.from("zune_music_download_devices").update({is_primary:false}).eq("user_id",state.user.id).eq("is_primary",true).is("revoked_at",null);
    if (clear.error) { notice(clear.error.message,true); return; }
    const set = await state.client.from("zune_music_download_devices").update({is_primary:true,last_seen_at:new Date().toISOString()}).eq("id",id).eq("user_id",state.user.id);
    if (set.error) notice(set.error.message,true); else { notice("Primary device updated."); await refresh(); }
  }
  async function revokeDevice(id) {
    if(!confirm("Remove this device's offline authorization?")) return;
    const {error} = await state.client.from("zune_music_download_devices").update({revoked_at:new Date().toISOString()}).eq("id",id).eq("user_id",state.user.id);
    if(error) notice(error.message,true); else { notice("Device authorization removed."); await refresh(); }
  }
  async function updateByStatus(from,to) {
    const ids = state.downloads.filter(d=>d.status===from).map(d=>d.id);
    if(!ids.length) { notice("There are no "+from+" downloads."); return; }
    const {error} = await state.client.from("zune_music_downloads").update({status:to}).in("id",ids).eq("user_id",state.user.id);
    if(error) notice(error.message,true); else await refresh();
  }
  async function clearCompleted() {
    const ids = state.downloads.filter(d=>d.status==="completed").map(d=>d.id);
    if(!ids.length) { notice("There are no completed queue items."); return; }
    if(!confirm("Remove completed items from this download queue?")) return;
    const {error} = await state.client.from("zune_music_downloads").update({status:"removed",removed_at:new Date().toISOString()}).in("id",ids).eq("user_id",state.user.id);
    if(error) notice(error.message,true); else await refresh();
  }
  function cycleFilter() {
    const filters = ["all","completed","queued","failed"];
    state.filter = filters[(filters.indexOf(state.filter)+1)%filters.length];
    $("download-filter").textContent = state.filter[0].toUpperCase()+state.filter.slice(1)+" downloads⌄";
    renderDownloads();
  }
  function showStorageSuggestions() {
    const old = state.downloads.filter(d=>d.status==="completed").sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)).slice(0,5);
    $("suggestions-list").innerHTML = old.length ? old.map(d=>'<div class="list-item"><span class="cover">♫</span><div class="list-main"><strong>'+escapeHtml(d.track_title||"Untitled track")+'</strong><small>Saved '+date(d.created_at)+' · '+(d.file_size_bytes?Math.round(d.file_size_bytes/1048576)+" MB":"Size unavailable")+'</small></div><button class="mini-action" data-suggest-remove="'+escapeHtml(d.id)+'">Remove</button></div>').join("") : '<div class="empty">No cleanup suggestions. Your offline list is clear.</div>';
    $("suggestions-list").querySelectorAll("[data-suggest-remove]").forEach(b=>b.addEventListener("click",async()=>{await removeDownload(b.dataset.suggestRemove);showStorageSuggestions();}));
    $("storage-dialog").showModal();
  }
  window.addEventListener("online",()=>setConnection(true,"Connected"));
  window.addEventListener("offline",()=>setConnection(false,"Offline"));
  document.addEventListener("DOMContentLoaded",init);
})();