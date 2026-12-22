(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const cfg = window.ZUNE_NEXT_CONFIG || {};
  let client = null, currentUser = null;
  const status = (message,error=false) => { $("home-status").textContent=message; $("home-status").style.color=error?"#ed8c83":"var(--muted)"; };
  function setTheme(theme){document.documentElement.dataset.theme=theme;localStorage.setItem("zune-next-theme",theme);$("theme-toggle").textContent=theme==="dark"?"☼":"◐";$("theme-toggle").setAttribute("aria-label",theme==="dark"?"Switch to light theme":"Switch to dark theme");}
  function greeting(){const h=new Date().getHours();return h<12?"Good morning.":h<18?"Good afternoon.":"Good evening.";}
  async function init(){
    $("year").textContent=new Date().getFullYear();$("greeting").textContent=greeting();
    setTheme(localStorage.getItem("zune-next-theme")||"dark");
    $("theme-toggle").addEventListener("click",()=>setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark"));
    $("profile-button").addEventListener("click",openAccount);
    $("close-account").addEventListener("click",()=>$("account-dialog").close());
    $("account-submit").addEventListener("click",signIn);
    $("account-signout").addEventListener("click",signOut);
    $("notifications-button").addEventListener("click",()=>status("You are all caught up. Music notifications will appear here when enabled."));
    $("music-search").addEventListener("keydown",e=>{if(e.key==="Enter"){const q=e.currentTarget.value.trim();if(q)status("Music search will be available when the approved catalogue is connected: "+q);}});
    if(!cfg.supabaseUrl||!cfg.supabasePublishableKey||!window.supabase?.createClient){status("Music catalogue is being prepared. Your Downloads & Offline system remains available.",true);return;}
    client=window.supabase.createClient(cfg.supabaseUrl,cfg.supabasePublishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
    const {data,error}=await client.auth.getSession();if(error){status("Account connection unavailable: "+error.message,true);return;}
    currentUser=data.session?.user||null;updateAccountUI();
    client.auth.onAuthStateChange((_event,session)=>{currentUser=session?.user||null;updateAccountUI();});
    status("Connected to your ZUNE account. The music catalogue is awaiting its approved release data.");
  }
  function updateAccountUI(){const signed=!!currentUser;$("profile-button").textContent=signed?(currentUser.email||"Z").slice(0,1).toUpperCase():"N";$("account-title").textContent=signed?"Your account":"Sign in to ZUNE Next";$("account-copy").textContent=signed?(currentUser.email||"You are signed in."):"Use your existing ZUNE account. Registration is handled by the ZUNE account system.";$("account-email").hidden=signed;$("account-password").hidden=signed;$("account-submit").hidden=signed;$("account-signout").hidden=!signed;}
  function openAccount(){updateAccountUI();$("account-dialog").showModal();}
  async function signIn(){if(!client){$("account-error").textContent="Account service is unavailable.";return;}const b=$("account-submit");b.disabled=true;b.textContent="Signing in…";$("account-error").textContent="";const {data,error}=await client.auth.signInWithPassword({email:$("account-email").value.trim(),password:$("account-password").value});b.disabled=false;b.textContent="Sign in";if(error){$("account-error").textContent=error.message;return;}currentUser=data.user;updateAccountUI();$("account-dialog").close();status("You are signed in to ZUNE Next.");}
  async function signOut(){if(!client)return;const {error}=await client.auth.signOut();if(error){$("account-error").textContent=error.message;return;}currentUser=null;updateAccountUI();$("account-dialog").close();status("You have signed out.");}
  document.addEventListener("DOMContentLoaded",init);
})();