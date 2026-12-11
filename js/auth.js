const panels=document.querySelector(".auth-panels");
const switchButtons=[...document.querySelectorAll(".switch-btn")];
function showPanel(which){panels.classList.toggle("show-signup",which==="signup");switchButtons.forEach(b=>b.classList.toggle("active",b.dataset.show===which));}
switchButtons.forEach(b=>b.addEventListener("click",()=>showPanel(b.dataset.show)));
document.querySelectorAll("[data-focus]").forEach(b=>b.addEventListener("click",()=>showPanel(b.dataset.focus)));
document.querySelectorAll(".reveal").forEach(b=>b.addEventListener("click",()=>{const input=document.getElementById(b.dataset.target);input.type=input.type==="password"?"text":"password";}));
document.getElementById("loginForm").addEventListener("submit",e=>{e.preventDefault();document.getElementById("loginMessage").textContent="Muonekano wa kuingia umeandaliwa. Uunganishaji wa akaunti utafuata.";});
document.getElementById("signupForm").addEventListener("submit",e=>{e.preventDefault();const p=document.getElementById("signupPassword").value;const c=document.getElementById("confirmPassword").value;const msg=document.getElementById("signupMessage");if(p!==c){msg.textContent="Nenosiri halifanani. Tafadhali hakiki tena.";return;}msg.textContent="Fomu iko tayari. Usajili halisi utahitaji kuunganishwa na mfumo wa akaunti.";});
document.getElementById("forgotBtn").addEventListener("click",()=>{document.getElementById("loginMessage").textContent="Huduma ya kurejesha nenosiri itaunganishwa kwenye mfumo wa akaunti.";});