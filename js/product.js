const supabase = window.zuneSupabase;
let qty = 1, currentProduct = null;
const qtyOut = document.getElementById("quantity");
const toast = document.getElementById("toast");
const showToast = text => { toast.textContent=text; toast.classList.add("show"); setTimeout(()=>toast.classList.remove("show"),2200); };
const money = value => "TSh " + Number(value || 0).toLocaleString("en-TZ");
document.getElementById("minus")?.addEventListener("click",()=>{qty=Math.max(1,qty-1);qtyOut.value=qty;qtyOut.textContent=qty;});
document.getElementById("plus")?.addEventListener("click",()=>{qty=Math.min(99,qty+1);qtyOut.value=qty;qtyOut.textContent=qty;});
async function loadProduct(){
 if(!supabase)return;
 const id=new URLSearchParams(location.search).get("id");
 if(!id){showToast("Chagua bidhaa kutoka sokoni kwanza.");return;}
 const {data:p,error}=await supabase.from("products").select("id,title,description,price,discount_percent,image_url,image_urls,category,vendor_id,stock_quantity,moderation_status,published_at,removed_at,seller_archived_at").eq("id",id).maybeSingle();
 if(error||!p||p.moderation_status!=="approved"||!p.published_at||p.removed_at||p.seller_archived_at){showToast("Bidhaa haipatikani kwa sasa.");return;}
 currentProduct=p;
 const {data:store}=await supabase.from("stores").select("store_name,logo_url,verification_status").eq("owner_id",p.vendor_id).maybeSingle();
 const set=(selector,value)=>{const el=document.querySelector(selector);if(el)el.textContent=value;};
 set(".store-line span:nth-child(2)",store?.store_name||"ZUNE Store");
 set(".detail-kicker",(p.category||"BIDHAA")+" · ZUNE MARKETPLACE");
 set(".detail-info h1",p.title);
 set(".detail-description",p.description||"Bidhaa kutoka ZUNE Marketplace.");
 const discount=Number(p.discount_percent||0);
 set(".price-block strong",money(Number(p.price)*(1-discount/100)));
 set(".price-block del",discount>0?money(p.price):"");
 set(".save-badge",discount>0?"Okoa "+discount+"%":"");
 const visual=document.querySelector(".visual-panel");
 const art=visual?.querySelector(".shoe-art");
 if(art && (p.image_url||p.image_urls?.[0])){
   art.replaceChildren(); const img=document.createElement("img");img.src=p.image_url||p.image_urls[0];img.alt=p.title;img.style.cssText="width:100%;height:100%;max-height:440px;object-fit:contain;border-radius:18px";art.appendChild(img);
 }
 set(".below-detail div:first-child p",p.description||"Maelezo ya bidhaa hayajaongezwa.");
}
document.getElementById("favorite")?.addEventListener("click",async e=>{
 if(!currentProduct)return;
 const {data:{user}}=await supabase.auth.getUser();if(!user)return showToast("Ingia kwanza kuhifadhi bidhaa.");
 const {error}=await supabase.from("wishlists").insert({user_id:user.id,product_id:currentProduct.id});
 if(error&&error.code!=="23505")return showToast(error.message);
 e.currentTarget.textContent="♥";showToast("Bidhaa imehifadhiwa.");
});
document.getElementById("addCart")?.addEventListener("click",async()=>{
 if(!currentProduct)return;
 const {data:{user}}=await supabase.auth.getUser();if(!user)return showToast("Ingia kwanza ili kuongeza bidhaa kikapuni.");
 const {data:existing,error}=await supabase.from("cart_items").select("id,quantity").eq("user_id",user.id).eq("product_id",currentProduct.id).maybeSingle();
 if(error)return showToast(error.message);
 const result=existing?await supabase.from("cart_items").update({quantity:Number(existing.quantity||1)+qty}).eq("id",existing.id):await supabase.from("cart_items").insert({user_id:user.id,product_id:currentProduct.id,quantity:qty});
 if(result.error)return showToast(result.error.message);
 window.dispatchEvent(new Event("zune:cart-updated"));showToast("Bidhaa imeongezwa kwenye kikapu.");
});
loadProduct();
