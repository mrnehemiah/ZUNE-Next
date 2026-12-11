const supabase = window.zuneSupabase;
const productGrid = document.getElementById("productGrid");
const nav = document.querySelector(".zune-bottom-nav");
const money = value => "TSh " + Number(value || 0).toLocaleString("en-TZ");
const setCartBadge = count => {
  const badge = document.querySelector("[data-cart-count]");
  if (badge) { badge.textContent = count > 99 ? "99+" : String(count); badge.hidden = count < 1; }
};
const message = (text, bad = false) => {
  let el = document.getElementById("zune-live-message");
  if (!el) {
    el = document.createElement("div"); el.id = "zune-live-message";
    el.style.cssText = "position:fixed;z-index:2000;left:50%;bottom:105px;transform:translateX(-50%);padding:12px 18px;border-radius:12px;background:#102b2c;color:white;box-shadow:0 8px 25px #0002;font:600 13px DM Sans,sans-serif;max-width:90%;text-align:center";
    document.body.appendChild(el);
  }
  el.textContent = text; el.style.background = bad ? "#9f293c" : "#102b2c";
  clearTimeout(window.zuneMessageTimer);
  window.zuneMessageTimer = setTimeout(() => el.remove(), 2600);
};
function makeProductCard(product, storeName) {
  const card = document.createElement("article"); card.className = "product-card";
  const image = document.createElement("div"); image.className = "product-image";
  if (product.image_url || product.image_urls?.[0]) {
    const img = document.createElement("img"); img.src = product.image_url || product.image_urls[0];
    img.alt = product.title || "Bidhaa ya ZUNE"; img.loading = "lazy";
    img.style.cssText = "width:100%;height:100%;object-fit:cover"; image.appendChild(img);
  } else {
    image.style.background = "linear-gradient(135deg,#e8f3ed,#dcebe2)";
    const visual = document.createElement("div"); visual.className = "product-visual"; visual.textContent = "Z"; image.appendChild(visual);
  }
  const discount = Number(product.discount_percent || 0);
  if (discount > 0) { const badge = document.createElement("span"); badge.className = "product-badge"; badge.textContent = "-" + discount + "%"; image.appendChild(badge); }
  const fav = document.createElement("button"); fav.className = "favorite"; fav.type = "button"; fav.setAttribute("aria-label","Weka kwenye vipendwa"); fav.textContent = "♡"; image.appendChild(fav);
  const info = document.createElement("div"); info.className = "product-info";
  const store = document.createElement("small"); store.className = "store-name"; store.textContent = storeName || "ZUNE Store";
  const title = document.createElement("h3"); title.textContent = product.title;
  const prices = document.createElement("div"); prices.className = "price-row";
  const price = document.createElement("strong"); price.textContent = money(Number(product.price) * (1 - discount / 100));
  prices.appendChild(price);
  if (discount > 0) { const old = document.createElement("del"); old.textContent = money(product.price); prices.appendChild(old); }
  const add = document.createElement("button"); add.className = "add-cart"; add.type = "button"; add.textContent = "+ Ongeza kikapuni";
  info.append(store,title,prices,add); card.append(image,info);
  card.addEventListener("click", () => { window.location.href = "product.html?id=" + encodeURIComponent(product.id); });
  fav.addEventListener("click", async e => {
    e.stopPropagation();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return message("Ingia kwanza ili kuhifadhi bidhaa zako.", true);
    const { error } = await supabase.from("wishlists").insert({ user_id:user.id, product_id:product.id });
    if (error && error.code !== "23505") return message(error.message, true);
    fav.textContent = "♥"; fav.classList.add("is-favorite"); message("Bidhaa imehifadhiwa kwenye vipendwa.");
  });
  add.addEventListener("click", async e => {
    e.stopPropagation();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { message("Ingia kwanza ili kuongeza bidhaa kikapuni.", true); return; }
    const { data: existing, error: readError } = await supabase.from("cart_items").select("id,quantity").eq("user_id",user.id).eq("product_id",product.id).maybeSingle();
    if (readError) return message(readError.message,true);
    const result = existing
      ? await supabase.from("cart_items").update({ quantity:Number(existing.quantity || 1)+1 }).eq("id",existing.id)
      : await supabase.from("cart_items").insert({ user_id:user.id, product_id:product.id, quantity:1 });
    if (result.error) return message(result.error.message,true);
    const { count } = await supabase.from("cart_items").select("id",{count:"exact",head:true}).eq("user_id",user.id);
    setCartBadge(count || 0); message("Bidhaa imeongezwa kwenye kikapu.");
  });
  return card;
}
async function loadMarketplace() {
  if (!supabase || !productGrid) return;
  productGrid.innerHTML = '<p class="section-subtitle">Inapakia bidhaa kutoka ZUNE Marketplace...</p>';
  const { data: products, error } = await supabase.from("products")
    .select("id,title,price,discount_percent,image_url,image_urls,category,is_featured,is_deal,vendor_id,stock_quantity")
    .eq("moderation_status","approved").not("published_at","is",null).is("removed_at",null).is("seller_archived_at",null)
    .gt("stock_quantity",0).order("created_at",{ascending:false}).limit(18);
  if (error) { productGrid.innerHTML = ""; message("Bidhaa hazijapakiwa: " + error.message,true); return; }
  if (!products?.length) { productGrid.innerHTML = '<p class="section-subtitle">Hakuna bidhaa zilizochapishwa kwa sasa.</p>'; return; }
  const ownerIds = [...new Set(products.map(p=>p.vendor_id).filter(Boolean))];
  const { data: stores } = await supabase.from("stores").select("owner_id,store_name").in("owner_id",ownerIds);
  const storeNames = new Map((stores || []).map(s=>[s.owner_id,s.store_name]));
  productGrid.replaceChildren(...products.map(p=>makeProductCard(p,storeNames.get(p.vendor_id))));
}
async function syncSession() {
  if (!supabase) return;
  const { data:{user} } = await supabase.auth.getUser();
  const profileLink = document.querySelector('.header-actions a');
  if (profileLink && user) {
    profileLink.href = "account.html";
    const label = profileLink.querySelector("small"); if (label) label.textContent = "Akaunti";
  }
  if (user) {
    const { count } = await supabase.from("cart_items").select("id",{count:"exact",head:true}).eq("user_id",user.id);
    setCartBadge(count || 0);
  } else setCartBadge(0);
}
if (supabase) {
  loadMarketplace();
  syncSession();
  supabase.auth.onAuthStateChange(() => syncSession());
}
document.getElementById("searchForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  const q = document.getElementById("searchInput").value.trim().toLowerCase();
  document.querySelectorAll(".product-card").forEach(card => { card.hidden = !!q && !card.textContent.toLowerCase().includes(q); });
  document.getElementById("featured")?.scrollIntoView({behavior:"smooth"});
});
document.querySelectorAll(".hero-dots .dot").forEach(dot => dot.addEventListener("click",()=>{
  document.querySelectorAll(".hero-dots .dot").forEach(item=>item.classList.remove("selected")); dot.classList.add("selected");
}));
