/* script.js — Cart system + Flutterwave Inline Payment + Success Modal */

(function() {
  const qs = s => document.querySelector(s);
  const qsa = s => Array.from(document.querySelectorAll(s));
  const formatNaira = n => "₦" + Number(n).toLocaleString();
  const parsePrice = p => Number(String(p).replace(/[^0-9]/g, "")) || 0;

  // Local storage cart
  let cart = JSON.parse(localStorage.getItem("gh_cart") || "[]");
  const saveCart = () => localStorage.setItem("gh_cart", JSON.stringify(cart));
  const getCartTotal = () => cart.reduce((s, it) => s + parsePrice(it.price) * it.qty, 0);
  const getCartCount = () => cart.reduce((s, it) => s + it.qty, 0);

  // Render cart contents
  function renderCart() {
    const cartItemsEl = qs("#cartItems");
    const cartCountEls = qsa("#cartCount");
    const cartTotalEl = qs("#cartTotal");

    if (!cartItemsEl) return;

    if (cart.length === 0) {
      cartItemsEl.innerHTML = `<p style="color:rgba(255,255,255,0.85);text-align:center;">Your cart is empty.</p>`;
    } else {
      cartItemsEl.innerHTML = cart.map((it, i) => `
        <div class="cart-item" data-idx="${i}">
          <div>
            <div class="title">${it.name}</div>
            <div class="sub">${it.desc || ""}</div>
          </div>
          <div style="text-align:right">
            <div style="margin-bottom:6px">${formatNaira(parsePrice(it.price) * it.qty)}</div>
            <div class="qty-controls">
              <button class="qty-decrease" data-idx="${i}">−</button>
              <div style="min-width:28px; text-align:center">${it.qty}</div>
              <button class="qty-increase" data-idx="${i}">+</button>
              <button class="remove-item" style="margin-left:8px; background:transparent; border:none; color:var(--danger); cursor:pointer" data-idx="${i}">✕</button>
            </div>
          </div>
        </div>
      `).join("");
    }

    cartCountEls.forEach(el => (el.textContent = String(getCartCount())));
    if (cartTotalEl) cartTotalEl.textContent = formatNaira(getCartTotal());

    qsa(".qty-increase").forEach(btn => {
      btn.onclick = () => { cart[btn.dataset.idx].qty++; saveCart(); renderCart(); };
    });

    qsa(".qty-decrease").forEach(btn => {
      btn.onclick = () => {
        const i = btn.dataset.idx;
        if (cart[i].qty > 1) cart[i].qty--;
        else cart.splice(i, 1);
        saveCart();
        renderCart();
      };
    });

    qsa(".remove-item").forEach(btn => {
      btn.onclick = () => { cart.splice(btn.dataset.idx, 1); saveCart(); renderCart(); };
    });
  }

  function addToCart(item) {
    const idx = cart.findIndex(p => p.name === item.name);
    if (idx > -1) cart[idx].qty++;
    else cart.push({ ...item, qty: 1 });
    saveCart();
    renderCart();
  }

  function openCartPanel() {
    qs("#cartPanel")?.classList.add("open");
  }

  function closeCartPanel() {
    qs("#cartPanel")?.classList.remove("open");
  }

  // Success Modal
  function showSuccessModal(ref) {
    const modal = document.createElement("div");
    modal.className = "success-modal";
    modal.innerHTML = `
      <div class="modal-content">
        <h2>✅ Payment Successful!</h2>
        <p>Thank you for your purchase.</p>
        <p class="small">Transaction Ref: <b>${ref}</b></p>
      </div>
    `;
    document.body.appendChild(modal);
    setTimeout(() => modal.classList.add("show"), 100);

    setTimeout(() => {
      modal.classList.remove("show");
      setTimeout(() => modal.remove(), 600);
    }, 5000);
  }

  document.addEventListener("DOMContentLoaded", () => {
    const grid = qs("#productGrid");

    // Load products from JSON
    if (grid) {
      fetch("products.json")
        .then(r => r.ok ? r.json() : Promise.reject(r.statusText))
        .then(products => {
          grid.innerHTML = products.map((p, i) => `
            <article class="card">
              <img src="${p.img}" alt="${p.name}" />
              <h3>${p.name}</h3>
              <p class="meta">${p.desc}</p>
              <p class="price">${p.price}</p>
              <button class="addBtn" data-index="${i}">Add to cart</button>
            </article>
          `).join("");

          qsa(".addBtn").forEach(btn => {
            btn.addEventListener("click", () => {
              const prod = products[btn.dataset.index];
              addToCart(prod);
              openCartPanel();
            });
          });
        })
        .catch(err => {
          grid.innerHTML = `<p style="color:var(--muted)">Failed to load products.</p>`;
          console.error(err);
        });
    }

    renderCart();

    qsa(".cart-btn").forEach(icon => icon.addEventListener("click", openCartPanel));
    qs("#cartCloseTop")?.addEventListener("click", closeCartPanel);
    qs("#closeCart")?.addEventListener("click", closeCartPanel);

    // Flutterwave Payment
    const purchaseBtn = qs("#purchaseBtn");
    if (purchaseBtn) {
      purchaseBtn.addEventListener("click", () => {
        if (cart.length === 0) {
          alert("Your cart is empty.");
          return;
        }

        const amount = getCartTotal();
        const email = prompt("Enter your email for receipt:", "customer@example.com") || "customer@example.com";

        const startFW = (amount, email) => {
          const txref = "GHX" + Date.now();
          const config = {
            public_key: "FLWPUBK_TEST-edad1696f942e9fdcfca13a95b2fa712-X",
            tx_ref: txref,
            amount: amount,
            currency: "NGN",
            payment_options: "card, ussd, banktransfer",
            customer: { email, name: "Customer" },
            meta: { cart },
            callback: response => {
              showSuccessModal(response.transaction_id || response.flw_ref || "N/A");
              cart = [];
              saveCart();
              renderCart();
              closeCartPanel();
            },
            onclose: () => console.log("Payment closed.")
          };
          getpaidSetup(config);
        };

        if (!window.getpaidSetup) {
          const s = document.createElement("script");
          s.src = "https://checkout.flutterwave.com/v3.js";
          s.onload = () => startFW(amount, email);
          document.head.appendChild(s);
        } else {
          startFW(amount, email);
        }
      });
    }

    // Contact Form Handler
    window.sendForm = ev => {
      ev.preventDefault();
      const f = ev.target;
      const name = (f.name && f.name.value) ? f.name.value.trim() : "Customer";
      alert(`Thanks, ${name}! We’ve received your message.`);
      f.reset();
    };
  });
})();