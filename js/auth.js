const supabase = window.zuneSupabase;
const panels = document.querySelector(".auth-panels");
const switchButtons = [...document.querySelectorAll(".switch-btn")];
function showPanel(which) {
  panels?.classList.toggle("show-signup", which === "signup");
  switchButtons.forEach(b => b.classList.toggle("active", b.dataset.show === which));
}
switchButtons.forEach(b => b.addEventListener("click", () => showPanel(b.dataset.show)));
document.querySelectorAll("[data-focus]").forEach(b => b.addEventListener("click", () => showPanel(b.dataset.focus)));
document.querySelectorAll(".reveal").forEach(b => b.addEventListener("click", () => {
  const input = document.getElementById(b.dataset.target);
  input.type = input.type === "password" ? "text" : "password";
}));
const loginMessage = document.getElementById("loginMessage");
const signupMessage = document.getElementById("signupMessage");
const say = (node, message, error = false) => {
  if (!node) return;
  node.textContent = message;
  node.style.color = error ? "#c0394b" : "#087f5b";
};
document.getElementById("loginForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  if (!supabase) return say(loginMessage, "Huduma ya akaunti haijapatikana. Jaribu tena baadaye.", true);
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;
  const button = e.currentTarget.querySelector('[type="submit"]');
  button.disabled = true;
  say(loginMessage, "Inaingia...");
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  button.disabled = false;
  if (error) return say(loginMessage, error.message, true);
  say(loginMessage, "Umeingia kikamilifu. Tunakuelekeza...");
  window.location.href = "index.html";
});
document.getElementById("signupForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  if (!supabase) return say(signupMessage, "Huduma ya akaunti haijapatikana. Jaribu tena baadaye.", true);
  const fullName = document.getElementById("fullName").value.trim();
  const email = document.getElementById("signupEmail").value.trim();
  const password = document.getElementById("signupPassword").value;
  const confirm = document.getElementById("confirmPassword").value;
  if (password !== confirm) return say(signupMessage, "Nenosiri halifanani. Tafadhali hakiki tena.", true);
  const button = e.currentTarget.querySelector('[type="submit"]');
  button.disabled = true;
  say(signupMessage, "Tunatengeneza akaunti yako...");
  const { data, error } = await supabase.auth.signUp({
    email, password, options: { data: { full_name: fullName, display_name: fullName } }
  });
  button.disabled = false;
  if (error) return say(signupMessage, error.message, true);
  if (data.session) {
    say(signupMessage, "Akaunti imetengenezwa. Karibu ZUNE Next!");
    window.location.href = "index.html";
  } else {
    say(signupMessage, "Usajili umepokelewa. Fungua barua pepe yako kuthibitisha akaunti kabla ya kuingia.");
  }
});
document.getElementById("forgotBtn")?.addEventListener("click", async () => {
  if (!supabase) return say(loginMessage, "Huduma ya akaunti haijapatikana.", true);
  const email = document.getElementById("loginEmail").value.trim();
  if (!email) return say(loginMessage, "Andika barua pepe yako kwanza ili tutume kiungo cha kurejesha nenosiri.", true);
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: new URL("auth.html", window.location.href).href
  });
  say(loginMessage, error ? error.message : "Tumetuma kiungo cha kurejesha nenosiri kwenye barua pepe yako.", !!error);
});
