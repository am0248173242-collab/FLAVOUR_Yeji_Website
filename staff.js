const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const cash = value => `GH₵${Number(value || 0).toFixed(2)}`;
const columns = {NEW:"newOrders", PREPARING:"preparingOrders", READY:"readyOrders", DELIVERED:"deliveredOrders"};
function actionButton(label, action, id, kind="") {
  return `<button class="small-action ${kind}" data-action="${action}" data-id="${id}">${label}</button>`;
}
function card(order) {
  const momo = order.payment === "MoMo";
  let actions = "";
  if (order.status === "NEW") {
    actions = momo
      ? actionButton("Confirm Payment","CONFIRM_PAYMENT",order.id,"success") + actionButton("Reject","REJECT",order.id,"danger")
      : actionButton("Mark as Preparing","PREPARING",order.id,"success") + actionButton("Cancel","CANCEL",order.id,"danger");
  } else if (order.status === "PREPARING") {
    actions = actionButton("Mark as Ready","READY",order.id,"dark") + actionButton("Cancel","CANCEL",order.id,"danger");
  } else if (order.status === "READY") {
    actions = actionButton("Mark as Delivered","DELIVERED",order.id,"dark") + actionButton("Cancel","CANCEL",order.id,"danger");
  }
  return `<article class="order-card"><div class="order-card-head"><strong>ORDER #${order.id}</strong><time>${esc(order.time || "")}</time></div>
    <h3>${esc(order.name)}</h3><p class="customer-line"><a href="tel:${esc(order.phone)}">${esc(order.phone)}</a> · ${esc(order.area)}</p>
    <div class="order-food-line"><strong>${esc(order.food)} × ${order.quantity}</strong><b>${cash(order.total)}</b></div>
    <p class="order-meta">${esc(order.delivery)} · ${esc(order.payment)}</p>
    ${momo ? `<div class="payment-alert"><b>MoMo Transaction ID:</b> ${esc(order.transaction_id)}<br><b>Status:</b> ${esc(order.payment_status)}</div>` : `<div class="payment-alert cash-alert">Pay on Delivery</div>`}
    ${order.note ? `<p class="order-note">NOTE: ${esc(order.note)}</p>` : ""}
    <div class="order-actions">${actions}</div></article>`;
}
async function loadOrders() {
  const error = document.getElementById("staffError");
  try {
    const response = await fetch("/api/orders", {cache:"no-store"});
    if (!response.ok) throw new Error("Could not load orders.");
    const orders = await response.json();
    Object.values(columns).forEach(id => document.getElementById(id).innerHTML = "");
    const counts = {NEW:0, PREPARING:0, READY:0, DELIVERED:0};
    orders.forEach(order => {
      if (columns[order.status]) {
        counts[order.status]++;
        document.getElementById(columns[order.status]).insertAdjacentHTML("beforeend", card(order));
      }
    });
    Object.entries(counts).forEach(([status,count]) => document.getElementById(status.toLowerCase()+"Count").textContent = count);
    document.getElementById("activeCount").textContent = counts.NEW + counts.PREPARING + counts.READY;
    const today = new Date().toISOString().slice(0,10);
    const sales = orders.filter(o => o.date === today && o.status !== "CANCELLED").reduce((sum,o)=>sum+Number(o.total || 0),0);
    document.getElementById("todaySales").textContent = cash(sales);
    document.getElementById("lastUpdated").textContent = `Updated ${new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}`;
    error.classList.add("hidden");
  } catch (err) { error.textContent = err.message; error.classList.remove("hidden"); }
}
document.addEventListener("click", async event => {
  const btn = event.target.closest("[data-action]");
  if (!btn) return;
  btn.disabled = true;
  try {
    const response = await fetch("/api/update-order", {method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:btn.dataset.id,action:btn.dataset.action})});
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Update failed.");
    await loadOrders();
  } catch(err) { const e=document.getElementById("staffError"); e.textContent=err.message; e.classList.remove("hidden"); btn.disabled=false; }
});
document.getElementById("refreshOrders").addEventListener("click", loadOrders);
loadOrders();
setInterval(loadOrders, 5000);
