const cartCount = document.getElementById("cartCount");
let cartItems = 0;

document.querySelectorAll(".add-cart").forEach((button) => {
  button.addEventListener("click", () => {
    cartItems += 1;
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
  button.addEventListener("click", () => {
    const active = button.classList.toggle("is-favorite");
    button.textContent = active ? "♥" : "♡";
    button.setAttribute("aria-pressed", String(active));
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