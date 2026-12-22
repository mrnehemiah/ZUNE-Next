(() => {
"use strict";
const $=id=>document.getElementById(id);let db=null,user=null;
const cfg=window.ZUNE_NEXT_CONFIG||{};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const msg=s=>{$("admin-status").textContent=s;};
const date=s=>s?new Date(s).toLocaleString():"—";
const isoFromInput=s=>s?new Date(s).toISOString():null;
async function init(){
 if(!cfg.supabaseUrl||!cfg.supabasePublishableKey||!window.supabase?.createClient){msg("Supabase configuration unavailable.");return;}
 db=window.supabase.createClient(cfg.supabaseUrl,cfg.supabasePublishableKey,{auth:{persistSession:true,autoRefreshToken:true}});
 $("admin-signin").addEventListener("submit",signIn);$("admin-signout").addEventListener("click",signOut);
 $("refresh-admin").addEventListener("click",loadAll);$("refresh-audit").addEventListener("click",loadAudit);
 $("rights-form").addEventListener("submit",createRights);
 const {data}=await db.auth.getSession();if(data.session)await verifyAdmin(data.session.user);
}
async function signIn(e){e.preventDefault();const b=e.submitter;b.disabled=true;const {data,error}=await db.auth.signInWithPassword({email:$("admin-email").value.trim(),password:$("admin-password").value});b.disabled=false;if(error){$("admin-auth-message").textContent=error.message;return;}await verifyAdmin(data.user);}
async function verifyAdmin(u){
 user=u;const {data,error}=await db.from("profiles").select("role").eq("id",u.id).maybeSingle();
 if(error||data?.role!=="admin"){await db.auth.signOut();$("admin-auth-message").textContent="Access denied. An active ZUNE Admin profile is required.";msg("Admin role verification failed.");return;}
 $("admin-auth-panel").hidden=true;$("admin-workspace").hidden=false;msg("Admin access verified through the existing ZUNE profile role.");await loadAll();
}
async function loadAll(){
 const [c,r,t,rights]=await Promise.all([
  db.from("zune_music_contributors").select("id,user_id,contributor_type,display_name,country_code,bio,status,submitted_at").eq("status","pending").order("submitted_at",{ascending:true}),
  db.from("zune_music_releases").select("id,contributor_id,title,release_type,status,release_date").order("created_at",{ascending:false}),
  db.from("zune_music_tracks").select("id,release_id,contributor_id,title,track_number,is_explicit,status").eq("status","pending_review").order("created_at",{ascending:true}),
  db.from("zune_music_release_rights").select("id,release_id,rights_holder_name,territory_code,valid_from,valid_until,agreement_reference,status,review_note").order("created_at",{ascending:false})
 ]);
 if(c.error||r.error||t.error||rights.error){msg("Governance schema is not installed or Admin RLS denied access. Catalogue and governance migrations must be reviewed and applied before this workspace can operate.");return;}
 const contributors=c.data||[],releases=r.data||[],tracks=t.data||[],rightRows=rights.data||[];
 const pendingReleases=releases.filter(x=>x.status==="pending_review");
 $("pending-contributors").textContent=contributors.length;$("pending-releases").textContent=pendingReleases.length;$("pending-tracks").textContent=tracks.length;
 $("rights-release").innerHTML='<option value="">Choose release</option>'+releases.filter(x=>!["published","takedown"].includes(x.status)).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.title)+' · '+esc(x.status)+'</option>').join("");
 $("contributor-queue").innerHTML=contributors.length?contributors.map(x=>'<article class="review-item"><div><b>'+esc(x.display_name)+' · '+esc(x.contributor_type)+'</b><small>Country: '+esc(x.country_code||"Not supplied")+' · Submitted: '+date(x.submitted_at)+'</small><small>'+esc(x.bio||"No bio supplied")+'</small></div><div class="item-actions"><button class="soft-button approve" data-contributor="'+esc(x.id)+'" data-status="approved">Approve</button><button class="soft-button reject" data-contributor="'+esc(x.id)+'" data-status="rejected">Reject</button></div></article>').join():'<p class="muted">No pending contributor applications.</p>';
 $("release-queue").innerHTML=pendingReleases.length?pendingReleases.map(x=>'<article class="review-item"><div><b>'+esc(x.title)+'</b><small>'+esc(x.release_type)+' · '+esc(x.release_date||"No release date")+'</small><small>Contributor ID: '+esc(x.contributor_id)+'</small></div><div class="item-actions"><button class="soft-button approve" data-release="'+esc(x.id)+'" data-status="approved">Approve metadata</button><button class="soft-button reject" data-release="'+esc(x.id)+'" data-status="rejected">Reject</button></div></article>').join():'<p class="muted">No releases awaiting review.</p>';
 $("track-queue").innerHTML=tracks.length?tracks.map(x=>'<article class="review-item"><div><b>'+esc(x.title)+'</b><small>Track '+esc(x.track_number)+' · Explicit: '+(x.is_explicit?"Yes":"No")+'</small><small>Release ID: '+esc(x.release_id)+'</small></div><div class="item-actions"><button class="soft-button approve" data-track="'+esc(x.id)+'" data-status="approved">Approve metadata</button><button class="soft-button reject" data-track="'+esc(x.id)+'" data-status="rejected">Reject</button></div></article>').join():'<p class="muted">No tracks awaiting review.</p>';
 $("rights-list").innerHTML=rightRows.length?rightRows.map(x=>'<article class="review-item"><div><b>'+esc(x.rights_holder_name)+' · '+esc(x.territory_code)+'</b><small>Release: '+esc(releases.find(r=>r.id===x.release_id)?.title||x.release_id)+'</small><small>'+date(x.valid_from)+' → '+date(x.valid_until)+' · '+esc(x.status)+'</small><small>Evidence reference: '+esc(x.agreement_reference||"Not supplied")+(x.review_note?" · Note: "+esc(x.review_note):"")+'</small></div><div class="item-actions">'+(x.status==="pending"?'<button class="soft-button approve" data-rights="'+esc(x.id)+'" data-status="active">Verify & activate</button>':'')+(x.status==="active"?'<button class="soft-button reject" data-rights="'+esc(x.id)+'" data-status="revoked">Revoke</button>':'')+'</div></article>').join():'<p class="muted">No rights records have been added.</p>';
 document.querySelectorAll("[data-contributor]").forEach(b=>b.addEventListener("click",()=>reviewContributor(b.dataset.contributor,b.dataset.status,b)));
 document.querySelectorAll("[data-release]").forEach(b=>b.addEventListener("click",()=>reviewEntity("zune_music_releases",b.dataset.release,b.dataset.status,b)));
 document.querySelectorAll("[data-track]").forEach(b=>b.addEventListener("click",()=>reviewEntity("zune_music_tracks",b.dataset.track,b.dataset.status,b)));
 document.querySelectorAll("[data-rights]").forEach(b=>b.addEventListener("click",()=>reviewRights(b.dataset.rights,b.dataset.status,b)));
 await loadAudit();
}
async function reviewContributor(id,status,b){const note=prompt(status==="approved"?"Optional approval note:":"Reason for rejection (required):");if(status==="rejected"&&!note?.trim())return;b.disabled=true;const {error}=await db.from("zune_music_contributors").update({status,reviewed_by:user.id,reviewed_at:new Date().toISOString(),review_note:note?.trim()||null}).eq("id",id);b.disabled=false;if(error){msg(error.message);return;}msg("Contributor application "+status+".");await loadAll();}
async function reviewEntity(table,id,status,b){const note=status==="rejected"?prompt("Reason for rejection (required):"):prompt("Optional Admin review note:");if(status==="rejected"&&!note?.trim())return;b.disabled=true;const {error}=await db.from(table).update({status,reviewed_by:user.id,reviewed_at:new Date().toISOString(),review_note:note?.trim()||null,updated_at:new Date().toISOString()}).eq("id",id);b.disabled=false;if(error){msg(error.message);return;}msg("Metadata "+status+". This does not publish audio.");await loadAll();}
async function createRights(e){
 e.preventDefault();const b=e.submitter;b.disabled=true;
 const territory=$("rights-territory").value.trim().toUpperCase();
 if(territory!=="*"&&!/^[A-Z]{2}$/.test(territory)){b.disabled=false;$("rights-message").textContent="Territory must be * or a two-letter ISO country code.";return;}
 const from=isoFromInput($("rights-from").value),until=isoFromInput($("rights-until").value);
 if(until&&new Date(until)<=new Date(from)){b.disabled=false;$("rights-message").textContent="Valid-until must be later than valid-from.";return;}
 const payload={release_id:$("rights-release").value,rights_holder_name:$("rights-holder").value.trim(),territory_code:territory,valid_from:from,valid_until:until,agreement_reference:$("rights-reference").value.trim()||null,status:"pending"};
 const {error}=await db.from("zune_music_release_rights").insert(payload);b.disabled=false;
 if(error){$("rights-message").textContent=error.message;return;}
 e.target.reset();$("rights-territory").value="*";$("rights-message").textContent="Pending rights record created. Admin must verify the underlying agreement before activation.";await loadAll();
}
async function reviewRights(id,status,b){const note=prompt(status==="revoked"?"Reason for revocation (required):":"Evidence verification note (required):");if(!note?.trim())return;b.disabled=true;const {error}=await db.from("zune_music_release_rights").update({status,reviewed_by:user.id,reviewed_at:new Date().toISOString(),review_note:note.trim()}).eq("id",id);b.disabled=false;if(error){msg(error.message);return;}msg("Rights record "+status+".");await loadAll();}
async function loadAudit(){const {data,error}=await db.from("zune_music_review_events").select("id,entity_type,entity_id,event_type,previous_status,current_status,note,actor_id,created_at").order("created_at",{ascending:false}).limit(60);if(error){$("audit-list").innerHTML='<p class="muted">Audit log is unavailable until governance migration is installed. '+esc(error.message)+'</p>';return;}const rows=data||[];$("audit-list").innerHTML=rows.length?rows.map(x=>'<article class="review-item"><div><b>'+esc(x.entity_type)+' · '+esc(x.event_type)+'</b><small>'+esc(x.previous_status||"—")+' → '+esc(x.current_status||"—")+' · '+date(x.created_at)+'</small><small>Record: '+esc(x.entity_id)+' · Actor: '+esc(x.actor_id||"system")+'</small>'+(x.note?'<small>Note: '+esc(x.note)+'</small>':'')+'</div></article>').join():'<p class="muted">No governance events recorded yet.</p>';}
async function signOut(){await db.auth.signOut();$("admin-workspace").hidden=true;$("admin-auth-panel").hidden=false;msg("Signed out.");}
document.addEventListener("DOMContentLoaded",init);
})();