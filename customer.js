const money = value => `GH₵${Number(value || 0).toFixed(2)}`;
const safe = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function selectedFood() {
  const params = new URLSearchParams(location.search);
  return params.get("food") || sessionStorage.getItem("flavourFood") || "Waakye";
}
function goCheckout(food) {
  sessionStorage.setItem("flavourFood", food);
  location.href = `/checkout?food=${encodeURIComponent(food)}`;
}
function setupHome() {
  document.getElementById("year").textContent = new Date().getFullYear();
  document.querySelectorAll(".order-food").forEach(btn => btn.addEventListener("click", () => goCheckout(btn.dataset.food)));
  document.querySelectorAll(".filter").forEach(btn => btn.addEventListener("click", () => {
    document.querySelectorAll(".filter").forEach(b => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".menu-card").forEach(card => card.hidden = btn.dataset.category !== "All" && card.dataset.category !== btn.dataset.category);
  }));
  const toggle = document.getElementById("menuToggle");
  toggle?.addEventListener("click", () => document.getElementById("mainNav").classList.toggle("nav-open"));
}
function setupCheckout() {
  const food = selectedFood();
  document.getElementById("summaryFood").innerHTML = `<strong>${safe(food)}</strong><span>From GH₵30</span>`;
  const qty = document.getElementById("quantity"), price = document.getElementById("price");
  const total = () => {
    const q = Math.max(1, Number(qty.value) || 1), p = Math.max(0, Number(price.value) || 30);
    const amount = q * p;
    document.getElementById("totalAmount").textContent = money(amount);
    document.getElementById("momoAmount").textContent = money(amount);
    document.getElementById("placeOrder").textContent = `PLACE ORDER — ${money(amount)}`;
  };
  [qty, price].forEach(el => el.addEventListener("input", total)); total();
  document.querySelectorAll('input[name="payment"]').forEach(el => el.addEventListener("change", () => {
    const momo = document.querySelector('input[name="payment"]:checked').value === "MoMo";
    document.getElementById("momoInstructions").classList.toggle("hidden", !momo);
  }));
  document.getElementById("orderForm").addEventListener("submit", async event => {
    event.preventDefault();
    const error = document.getElementById("checkoutError"); error.classList.add("hidden");
    const amount = Number(price.value), quantity = Number(qty.value);
    if (!Number.isFinite(amount) || amount < 30) { error.textContent = "Minimum price is GH₵30"; error.classList.remove("hidden"); price.focus(); return; }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 30) { error.textContent = "Quantity must be between 1 and 30."; error.classList.remove("hidden"); return; }
    const payment = document.querySelector('input[name="payment"]:checked').value;
    const payload = {
      food, quantity, price: amount,
      name: document.getElementById("customerName").value.trim(),
      phone: document.getElementById("customerPhone").value.trim(),
      area: document.getElementById("area").value.trim(),
      delivery: document.querySelector('input[name="delivery"]:checked').value,
      payment, transaction_id: document.getElementById("transactionId").value.trim(),
      note: document.getElementById("note").value.trim()
    };
    const button = document.getElementById("placeOrder"); button.disabled = true; button.textContent = "PLACING ORDER…";
    try {
      const response = await fetch("/api/create-order", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload)});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to place order.");
      document.getElementById("checkoutForm").classList.add("hidden");
      document.getElementById("successOrderNumber").textContent = `Order #${result.order.id}`;
      document.getElementById("trackOrderLink").href = `/track?order=${result.order.id}`;
      document.getElementById("successPanel").classList.remove("hidden");
      sessionStorage.removeItem("flavourFood");
    } catch (err) {
      error.textContent = err.message; error.classList.remove("hidden");
    } finally { button.disabled = false; total(); }
  });
}
function setupTrack() {
  const params = new URLSearchParams(location.search);
  if (params.has("order")) document.getElementById("trackOrderNumber").value = params.get("order");
  document.getElementById("trackForm").addEventListener("submit", async event => {
    event.preventDefault();
    const error = document.getElementById("trackError"), resultBox = document.getElementById("trackingResult");
    error.classList.add("hidden"); resultBox.classList.add("hidden");
    const query = new URLSearchParams({order:document.getElementById("trackOrderNumber").value, phone:document.getElementById("trackPhone").value.trim()});
    try {
      const response = await fetch(`/api/track?${query}`), result = await response.json();
      if (!response.ok) throw new Error(result.error);
      const o = result.order, steps = ["NEW","PREPARING","READY","DELIVERED"], current = steps.indexOf(o.status);
      const progress = o.status === "CANCELLED" ? -1 : current;
      resultBox.innerHTML = `<div class="tracking-top"><div><p class="eyebrow">ORDER TRACKING</p><h2>Order #${o.id}</h2></div><span class="status-chip status-${o.status.toLowerCase()}">${safe(o.status)}</span></div>
      <div class="progress">${steps.map((s,i)=>`<div class="progress-step ${progress >= i ? "done" : ""}"><i></i><span>${s === "NEW" ? "New Orders" : s[0]+s.slice(1).toLowerCase()}</span></div>`).join("")}</div>
      ${o.status === "CANCELLED" ? '<p class="alert">This order has been cancelled. Please contact us for help.</p>' : ""}
      <div class="tracking-details"><div><small>FOOD ORDERED</small><strong>${safe(o.food)} × ${o.quantity}</strong></div><div><small>TOTAL</small><strong>${money(o.total)}</strong></div><div><small>PAYMENT</small><strong>${safe(o.payment)}</strong></div><div><small>DELIVERY</small><strong>${safe(o.delivery)} — ${safe(o.area)}</strong></div><div><small>PAYMENT STATUS</small><strong>${safe(o.payment_status)}</strong></div><div><small>EXTRA NOTE</small><strong>${safe(o.note || "None")}</strong></div></div>
      <p class="eta">Estimated preparation time: <strong>15–20 minutes</strong>. Status updates appear here when staff updates your order.</p>`;
      resultBox.classList.remove("hidden");
    } catch(err) { error.textContent = err.message; error.classList.remove("hidden"); }
  });
}
document.addEventListener("DOMContentLoaded", () => {
  const page = document.body.dataset.page;
  if (page === "home") setupHome();
  if (page === "checkout") setupCheckout();
  if (page === "track") setupTrack();
});
