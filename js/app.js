const cartCount = document.getElementById("cartCount");
let cartItems = Number(localStorage.getItem("zuneCartCount") || 0);
if (cartCount) cartCount.textContent = String(cartItems);
    window.dispatchEvent(new Event("zune:cart-updated"));

document.querySelectorAll(".add-cart").forEach((button) => {
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    cartItems += 1;
    localStorage.setItem("zuneCartCount", String(cartItems));
    cartCount.textContent = String(cartItems);
    const original = button.textContent;
    button.textContent = "✓ Imeongezwa";
    button.classList.add("added");
    window.setTimeout(() => {
      button.textContent = original;
      button.classList.remove("added");
    }, 1100);
  });
});

document.querySelectorAll(".favorite").forEach((button) => {
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    const active = button.classList.toggle("is-favorite");
    button.textContent = active ? "♥" : "♡";
    button.setAttribute("aria-pressed", String(active));
  });
});

document.querySelectorAll(".product-card").forEach((card) => {
  card.setAttribute("tabindex", "0");
  card.setAttribute("role", "link");
  card.setAttribute("aria-label", "Fungua maelezo ya bidhaa");
  card.addEventListener("click", () => { window.location.href = "product.html"; });
  card.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      window.location.href = "product.html";
    }
  });
});

document.getElementById("searchForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const query = document.getElementById("searchInput").value.trim().toLowerCase();
  const cards = [...document.querySelectorAll(".product-card")];
  cards.forEach((card) => {
    card.hidden = Boolean(query) && !card.textContent.toLowerCase().includes(query);
  });
  document.getElementById("featured").scrollIntoView({ behavior: "smooth" });
});

document.querySelectorAll(".hero-dots .dot").forEach((dot) => {
  dot.addEventListener("click", () => {
    document.querySelectorAll(".hero-dots .dot").forEach((item) => item.classList.remove("selected"));
    dot.classList.add("selected");
  });
});