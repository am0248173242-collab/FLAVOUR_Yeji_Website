import json
import os
import threading
from datetime import datetime
from pathlib import Path
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)
app.config["JSON_SORT_KEYS"] = False
DATA_FILE = Path(__file__).with_name("orders.json")
_lock = threading.Lock()

STATUSES = ("NEW", "PREPARING", "READY", "DELIVERED", "CANCELLED")
PAYMENTS = ("Pay on Delivery", "MoMo")
MINIMUM_PRICE = 30


def read_orders():
    if not DATA_FILE.exists():
        return []
    try:
        with DATA_FILE.open("r", encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, list) else []
    except (json.JSONDecodeError, OSError):
        return []


def write_orders(orders):
    temp = DATA_FILE.with_suffix(".tmp")
    with temp.open("w", encoding="utf-8") as f:
        json.dump(orders, f, indent=2, ensure_ascii=False)
    temp.replace(DATA_FILE)


def next_order_number(orders):
    return max([int(o.get("id", 0)) for o in orders] or [0]) + 1


@app.get("/")
def home():
    return render_template("index.html")


@app.get("/checkout")
def checkout():
    return render_template("checkout.html")


@app.get("/track")
def track():
    return render_template("track.html")


@app.get("/staff")
def staff():
    return render_template("staff.html")


@app.get("/api/orders")
def api_orders():
    with _lock:
        orders = read_orders()
    # Newest first for the staff dashboard.
    return jsonify(sorted(orders, key=lambda o: int(o.get("id", 0)), reverse=True))


@app.post("/api/create-order")
def create_order():
    data = request.get_json(silent=True) or {}
    try:
        food = str(data.get("food", "")).strip()
        quantity = int(data.get("quantity", 1))
        price = float(data.get("price", 0))
        name = str(data.get("name", "")).strip()
        phone = str(data.get("phone", "")).strip()
        area = str(data.get("area", "")).strip()
        delivery = str(data.get("delivery", "Delivery")).strip()
        payment = str(data.get("payment", "")).strip()
        transaction_id = str(data.get("transaction_id", "")).strip()
        note = str(data.get("note", "")).strip()

        if not food or len(food) > 100:
            raise ValueError("Please select a food item.")
        if quantity < 1 or quantity > 30:
            raise ValueError("Quantity must be between 1 and 30.")
        if price < MINIMUM_PRICE:
            raise ValueError("Minimum price is GH₵30")
        if price > 100000:
            raise ValueError("Please enter a valid price.")
        if not name or len(name) > 100:
            raise ValueError("Please enter your name.")
        if len(phone) < 9 or len(phone) > 20:
            raise ValueError("Please enter a valid phone number.")
        if not area or len(area) > 120:
            raise ValueError("Please enter your area in Yeji.")
        if delivery not in ("Delivery", "Pickup"):
            raise ValueError("Please choose Delivery or Pickup.")
        if payment not in PAYMENTS:
            raise ValueError("Please choose a payment method.")
        if payment == "MoMo" and not transaction_id:
            raise ValueError("Please enter your MoMo Transaction ID.")
    except (TypeError, ValueError) as exc:
        return jsonify(ok=False, error=str(exc)), 400

    now = datetime.now()
    with _lock:
        orders = read_orders()
        order = {
            "id": next_order_number(orders),
            "created_at": now.isoformat(timespec="seconds"),
            "time": now.strftime("%I:%M %p"),
            "date": now.strftime("%Y-%m-%d"),
            "food": food,
            "quantity": quantity,
            "price": round(price, 2),
            "total": round(price * quantity, 2),
            "delivery_fee": 0,
            "name": name,
            "phone": phone,
            "area": area,
            "delivery": delivery,
            "payment": payment,
            "transaction_id": transaction_id if payment == "MoMo" else "",
            "payment_status": "WAITING FOR CONFIRMATION" if payment == "MoMo" else "PAY ON DELIVERY",
            "status": "NEW",
            "note": note,
        }
        orders.append(order)
        write_orders(orders)

    return jsonify(ok=True, order=order), 201


@app.patch("/api/update-order")
def update_order():
    data = request.get_json(silent=True) or {}
    try:
        order_id = int(data.get("id"))
        action = str(data.get("action", "")).upper()
    except (TypeError, ValueError):
        return jsonify(ok=False, error="A valid order number is required."), 400

    allowed = {
        "CONFIRM_PAYMENT": ("PREPARING", "CONFIRMED"),
        "ACCEPT_PRICE": ("PREPARING", "ACCEPTED"),
        "PREPARING": ("PREPARING", None),
        "READY": ("READY", None),
        "DELIVERED": ("DELIVERED", None),
        "CANCEL": ("CANCELLED", None),
        "REJECT": ("CANCELLED", "REJECTED"),
    }
    if action not in allowed:
        return jsonify(ok=False, error="Unknown order action."), 400

    with _lock:
        orders = read_orders()
        order = next((o for o in orders if int(o.get("id", -1)) == order_id), None)
        if order is None:
            return jsonify(ok=False, error="Order not found."), 404
        new_status, payment_status = allowed[action]
        order["status"] = new_status
        if payment_status:
            order["payment_status"] = payment_status
        order["updated_at"] = datetime.now().isoformat(timespec="seconds")
        write_orders(orders)
    return jsonify(ok=True, order=order)


@app.get("/api/track")
def api_track():
    order_number = request.args.get("order", "").strip()
    phone = request.args.get("phone", "").strip()
    with _lock:
        orders = read_orders()
    order = next((o for o in orders
                  if str(o.get("id")) == order_number
                  and str(o.get("phone", "")).replace(" ", "") == phone.replace(" ", "")), None)
    if not order:
        return jsonify(ok=False, error="We couldn't find an order with those details. Check the order number and phone number."), 404
    return jsonify(ok=True, order=order)


@app.get("/api/health")
def health():
    return jsonify(ok=True, app="FLAVOUR Yeji", storage="orders.json")


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    app.run(host="0.0.0.0", port=port, debug=os.environ.get("FLASK_ENV") == "development")
