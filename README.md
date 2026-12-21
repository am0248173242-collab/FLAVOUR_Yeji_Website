# FLAVOUR — Yeji, Ghana

A mobile-friendly restaurant ordering website built with vanilla HTML, CSS and JavaScript, plus Python/Flask. Orders are stored in `orders.json`; there is no React, Firebase, or database service.

## Run locally

1. Install Python 3.10 or newer.
2. Open a terminal in this project folder.
3. (Optional) Create and activate a virtual environment.
4. Install dependencies:

   ```bash
   pip install -r requirements.txt
   ```

5. Start the website:

   ```bash
   python app.py
   ```

6. Open:
   - Customer website: http://127.0.0.1:5000/
   - Staff dashboard: http://127.0.0.1:5000/staff
   - Order tracking: http://127.0.0.1:5000/track

## Deploy

Deploy this folder to a Python-compatible host such as Railway. The included `Procfile` runs `gunicorn app:app`. Set `PORT` only if your host requires it. Add `MOMO_NUMBER=0248173242` as an environment variable if you later connect the number to custom UI text. Point the DNS records for `flavouryeji.com` to the hosting provider using the exact records supplied by that provider.

## How orders work

- Customers choose a menu item and quantity, then type the amount they are offering.
- The server validates a minimum of GH₵30 per item and calculates `price × quantity`. Delivery is free.
- Orders are written to `orders.json` and appear when the staff dashboard refreshes its live poll (every 5 seconds).
- MoMo orders are marked `WAITING FOR CONFIRMATION` until staff confirms the payment. Pay-on-delivery orders can be moved to preparation.
- Customers track an order using the order number and the same phone number used at checkout.

## Important operational notes

- The MoMo transaction ID is collected for staff verification. This project does **not** connect to MTN or automatically verify a transfer. Staff must check the payment independently before confirming it.
- The staff page and order-management API are not password-protected in this starter build. Before using this for real public orders, add staff authentication and HTTPS, restrict API updates to authenticated staff, and configure backups for `orders.json`.
- `orders.json` is file-based storage. It is suitable for a small single-instance starter deployment, but it is not safe for multiple application instances or ephemeral hosting disks. Use a persistent disk and a single web instance, or migrate to a database before scaling.
- The menu displays “From GH₵30”; customers enter their own price at checkout. The entered price is treated as the amount per item.
- Update the public contact details, food photography, and any business policies before launch.
