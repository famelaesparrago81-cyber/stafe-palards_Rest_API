from fastapi import FastAPI, Depends, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from sqlalchemy.orm import Session
from sqlalchemy import Date, DateTime, Numeric, or_, select
from sqlalchemy.exc import SQLAlchemyError
from datetime import date, datetime, timedelta
from decimal import Decimal
import os, re, base64, uuid

from .database import get_db
from .models import *
from .auth import (
    current_account,
    require_admin,
    create_token,
    verify_password,
    hash_password,
)

app = FastAPI(
    title="Sta.fe Palards Store API",
    description="FastAPI and MySQL REST API for the Sta.fe Palards Store.",
    version="1.0.0",
)

BACKUP_TABLES = [
    "admins", "customers", "login_logs", "categories", "products", "payment_methods",
    "settings", "cart_items", "orders", "order_items", "receipts", "receipt_items",
]

origins = [v.strip() for v in os.getenv(
    "CORS_ORIGINS",
    "http://localhost,http://127.0.0.1,http://localhost:8000",
).split(",") if v.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={"ok": False, "error": exc.detail})


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    message = exc.errors()[0].get("msg", "Invalid information.") if exc.errors() else "Invalid information."
    return JSONResponse(status_code=422, content={"ok": False, "error": message.replace("Value error, ", "")})


@app.get("/api/health")
def health(db: Session = Depends(get_db)):
    db.execute(__import__("sqlalchemy").text("SELECT 1"))
    return {"ok": True, "data": {"status": "running", "database": "connected"}}


def setting(db: Session, name: str, default: str = "") -> str:
    row = db.query(Setting).filter(Setting.name == name).first()
    return row.value if row else default


def set_setting(db: Session, name: str, value: str):
    row = db.query(Setting).filter(Setting.name == name).first()
    if row:
        row.value = value
    else:
        db.add(Setting(name=name, value=value))


def as_float(value):
    return float(value or 0)


def public_customer(c: Customer):
    return {
        "id": c.id,
        "first": c.first_name,
        "last": c.last_name,
        "username": c.username,
        "email": c.email,
        "phone": c.phone,
        "address": c.address,
        "joined": str(c.created_at)[:10] if c.created_at else "",
    }


def reserved_stock(db: Session, product_id: str) -> int:
    return sum(
        i.qty for i in db.query(OrderItem).join(Order, Order.id == OrderItem.order_id)
        .filter(OrderItem.product_id == product_id, Order.status != "Delivered").all()
    )


def catalog(db: Session, include_hidden: bool = True):
    categories = db.query(Category).order_by(Category.sort_order, Category.id).all()
    products = db.query(Product).order_by(Product.sort_order, Product.created_at, Product.id).all()
    if not include_hidden:
        products = [p for p in products if p.active]
    product_rows = []
    for p in products:
        stock = p.stock
        if not include_hidden:
            stock = max(0, stock - reserved_stock(db, p.id))
        product_rows.append({
            "id": p.id, "name": p.name, "desc": p.description,
            "price": as_float(p.price), "stock": stock,
            "cat": p.category.name if p.category else "",
            "img": p.image, "cover": bool(p.cover), "popular": bool(p.popular),
            "active": bool(p.active),
        })
    payments = db.query(PaymentMethod).order_by(PaymentMethod.sort_order, PaymentMethod.id).all()
    return {
        "categories": [{"id": c.id, "name": c.name, "img": c.image} for c in categories],
        "products": product_rows,
        "payments": [
            {"id": p.id, "name": p.name, "desc": p.description, "img": p.image, "enabled": bool(p.enabled)}
            for p in payments
        ],
        "settings": {
            "deliveryFee": as_float(setting(db, "delivery_fee", "10")),
            "announcement": setting(db, "announcement"),
            "banner": setting(db, "banner", "images/banner.jpg") or "images/banner.jpg",
        },
    }


def order_items(db: Session, order_id: str):
    return [
        {"id": i.product_id, "name": i.product_name, "price": as_float(i.price), "qty": i.qty}
        for i in db.query(OrderItem).filter(OrderItem.order_id == order_id).order_by(OrderItem.id).all()
    ]


def orders_list(db: Session, customer_id: int = None):
    query = db.query(Order)
    if customer_id is not None:
        query = query.filter(Order.customer_id == customer_id)
    rows = query.order_by(Order.created_at.desc(), Order.id.desc()).all()
    return [
        {
            "id": o.id, "date": str(o.order_date), "status": o.status, "payment": o.payment_id,
            "fee": as_float(o.delivery_fee), "items": order_items(db, o.id),
            "customerId": o.customer_id, "customer": o.customer_email,
            "customerName": o.customer_name, "phone": o.phone, "address": o.address,
        }
        for o in rows
    ]


def receipt_items(db: Session, receipt_id: str):
    return [
        {"id": i.product_id, "name": i.product_name, "price": as_float(i.price), "qty": i.qty}
        for i in db.query(ReceiptItem).filter(ReceiptItem.receipt_id == receipt_id).order_by(ReceiptItem.id).all()
    ]


def receipts_list(db: Session, customer_id: int = None):
    query = db.query(Receipt)
    if customer_id is not None:
        query = query.filter(Receipt.customer_id == customer_id)
    rows = query.order_by(Receipt.created_at.desc(), Receipt.id.desc()).all()
    return [
        {
            "id": r.id, "order": r.order_no, "date": str(r.receipt_date),
            "total": as_float(r.total), "method": r.method, "status": r.status,
            "items": receipt_items(db, r.id), "customerId": r.customer_id, "customer": r.customer_email,
        }
        for r in rows
    ]


def log_login(db: Session, request: Request, kind: str, account_id, login_name: str, full_name, status_name: str):
    db.add(LoginLog(
        user_type=kind, account_id=account_id, login_name=login_name[:120],
        full_name=full_name[:130] if full_name else None,
        status=status_name, ip_address=request.client.host[:45] if request.client else None,
        user_agent=request.headers.get("user-agent", "")[:255],
    ))


def store_bootstrap(db: Session, customer: Customer = None, token: str = None):
    result = {"catalog": catalog(db, False), "user": None}
    if customer:
        cid = customer.id
        cart = db.query(CartItem).filter(CartItem.customer_id == cid).all()
        cart_lines = []
        for line in cart:
            p = db.query(Product).filter(Product.id == line.product_id, Product.active == 1).first()
            if p:
                cart_lines.append({"id": line.product_id, "qty": line.qty})
        result.update({
            "user": public_customer(customer),
            "cart": cart_lines,
            "payment": customer.pref_payment,
            "notifs": {
                "order": bool(customer.notif_order),
                "promo": bool(customer.notif_promo),
                "sms": bool(customer.notif_sms),
            },
            "orders": orders_list(db, cid),
            "receipts": receipts_list(db, cid),
        })
    if token:
        result["_token"] = token
    return result


def admin_bootstrap(db: Session, admin: Admin, token: str = None):
    customers = db.query(Customer).order_by(Customer.created_at.desc(), Customer.id.desc()).all()
    counts = {}
    for o in db.query(Order).filter(Order.customer_id.is_not(None)).all():
        counts[o.customer_id] = counts.get(o.customer_id, 0) + 1
    users = []
    for c in customers:
        row = public_customer(c)
        row["orders"] = counts.get(c.id, 0)
        users.append(row)
    logs = db.query(LoginLog).order_by(LoginLog.created_at.desc(), LoginLog.id.desc()).limit(500).all()
    result = {
        "admin": {"username": admin.username, "name": admin.full_name},
        "catalog": catalog(db, True),
        "users": users,
        "orders": orders_list(db),
        "receipts": receipts_list(db),
        "logs": [
            {"id": l.id, "type": l.user_type, "name": l.login_name,
             "fullName": l.full_name or "", "status": l.status,
             "ip": l.ip_address or "", "agent": l.user_agent or "",
             "time": str(l.created_at)}
            for l in logs
        ],
    }
    if token:
        result["_token"] = token
    return result


def ok(data):
    return {"ok": True, "data": data}


def backup_value(value):
    if isinstance(value, datetime):
        return value.isoformat(sep=" ")
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, Decimal):
        return str(value)
    return value


def restore_value(column, value):
    if value is None:
        return None
    if isinstance(column.type, DateTime):
        if not isinstance(value, str):
            raise ValueError("Invalid date-time value.")
        return datetime.fromisoformat(value)
    if isinstance(column.type, Date):
        if not isinstance(value, str):
            raise ValueError("Invalid date value.")
        return date.fromisoformat(value)
    if isinstance(column.type, Numeric):
        return Decimal(str(value))
    return value


@app.get("/api/auth/me")
def auth_me(account=Depends(current_account), db: Session = Depends(get_db)):
    obj, role = account
    return ok({"role": role, "account": public_customer(obj) if role == "customer" else {"username": obj.username, "name": obj.full_name}})


@app.get("/api/users/me")
def users_me(account=Depends(current_account), db: Session = Depends(get_db)):
    obj, role = account
    if role != "customer":
        raise HTTPException(403, "Customer profile required.")
    return ok(public_customer(obj))


@app.post("/api/store/{action}")
def store_action(action: str, payload: dict, request: Request, db: Session = Depends(get_db)):
    if action == "bootstrap":
        account = None
        auth = request.headers.get("authorization")
        if auth and auth.startswith("Bearer "):
            try:
                from jose import jwt, JWTError
                from .auth import SECRET_KEY, ALGORITHM
                data = jwt.decode(auth[7:], SECRET_KEY, algorithms=[ALGORITHM])
                if data.get("role") == "customer":
                    account = db.query(Customer).filter(Customer.id == int(data["sub"])).first()
            except (JWTError, KeyError, ValueError, TypeError):
                account = None
        return ok(store_bootstrap(db, account))

    if action == "login":
        identifier = str(payload.get("id", "")).strip().lower()
        password = str(payload.get("password", ""))
        customer = db.query(Customer).filter(or_(Customer.email.ilike(identifier), Customer.username.ilike(identifier))).first()
        if not customer or not verify_password(password, customer.password_hash):
            log_login(db, request, "customer", customer.id if customer else None, identifier, customer.first_name + " " + customer.last_name if customer else None, "failed")
            db.commit()
            raise HTTPException(401, "That email/username and password don't match. Check them and try again.")
        token = create_token(customer.id, "customer")
        log_login(db, request, "customer", customer.id, customer.email, customer.first_name + " " + customer.last_name, "success")
        db.commit()
        return ok(store_bootstrap(db, customer, token))

    if action == "register":
        fields = {k: str(payload.get(k, "")).strip() for k in ("first", "last", "email", "phone", "address")}
        password = str(payload.get("password", ""))
        if not all(fields.values()) or len(password) < 8:
            raise HTTPException(400, "Fill all required fields and use a password with at least 8 characters.")
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", fields["email"]):
            raise HTTPException(400, "Enter a valid email address.")
        email = fields["email"].lower()
        if db.query(Customer).filter(Customer.email.ilike(email)).first():
            raise HTTPException(409, "An account with this email already exists. Sign in instead.")
        base = re.sub(r"[^a-z0-9._-]", "", email.split("@")[0]) or "user"
        username = base
        n = 2
        while db.query(Customer).filter(Customer.username.ilike(username)).first():
            username = base + str(n); n += 1
        customer = Customer(
            first_name=fields["first"][:60], last_name=fields["last"][:60],
            username=username[:80], email=email[:120], phone=fields["phone"][:30],
            address=fields["address"][:255], password_hash=hash_password(password),
        )
        db.add(customer); db.commit(); db.refresh(customer)
        token = create_token(customer.id, "customer")
        log_login(db, request, "customer", customer.id, customer.email, fields["first"] + " " + fields["last"], "success")
        db.commit()
        return ok(store_bootstrap(db, customer, token))

    account = current_account_from_request(request, db)
    if account is None:
        raise HTTPException(401, "Please log in again.")
    customer = account
    if action == "logout":
        log_login(db, request, "customer", customer.id, customer.email, customer.first_name + " " + customer.last_name, "logout")
        db.commit()
        return ok(store_bootstrap(db))
    if action == "cart_save":
        db.query(CartItem).filter(CartItem.customer_id == customer.id).delete()
        clean = {}
        for line in payload.get("cart", []) if isinstance(payload.get("cart"), list) else []:
            pid = str(line.get("id", "")); qty = max(1, min(999, int(line.get("qty", 1))))
            product = db.query(Product).filter(Product.id == pid, Product.active == 1).first()
            if not product:
                continue
            available = max(0, product.stock - reserved_stock(db, pid))
            if qty > available:
                db.rollback()
                raise HTTPException(400, f"Only {available} unit{'s' if available != 1 else ''} of {product.name} available.")
            clean[pid] = qty
        for pid, qty in clean.items():
            db.add(CartItem(customer_id=customer.id, product_id=pid, qty=qty))
        db.commit()
        return ok({"cart": [{"id": k, "qty": v} for k, v in clean.items()]})
    if action == "prefs_save":
        if payload.get("payment"):
            pay = db.query(PaymentMethod).filter(PaymentMethod.id == str(payload["payment"]), PaymentMethod.enabled == 1).first()
            if pay:
                customer.pref_payment = pay.id
        if isinstance(payload.get("notifs"), dict):
            n = payload["notifs"]
            customer.notif_order = int(bool(n.get("order")))
            customer.notif_promo = int(bool(n.get("promo")))
            customer.notif_sms = int(bool(n.get("sms")))
        db.commit()
        return ok(store_bootstrap(db, customer))
    if action == "profile_save":
        fields = {k: str(payload.get(k, "")).strip() for k in ("first", "last", "email", "phone", "address")}
        if not all(fields.values()) or not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", fields["email"]):
            raise HTTPException(400, "All fields are required and email must be valid.")
        duplicate = db.query(Customer).filter(Customer.email.ilike(fields["email"].lower()), Customer.id != customer.id).first()
        if duplicate:
            raise HTTPException(409, "Another account already uses this email.")
        customer.first_name, customer.last_name = fields["first"][:60], fields["last"][:60]
        customer.email, customer.phone, customer.address = fields["email"].lower()[:120], fields["phone"][:30], fields["address"][:255]
        db.commit()
        return ok(store_bootstrap(db, customer))
    if action == "address_save":
        address = str(payload.get("address", "")).strip()
        if not address:
            raise HTTPException(400, "Please enter your address.")
        customer.address = address[:255]; db.commit()
        return ok(store_bootstrap(db, customer))
    if action == "password_change":
        current = str(payload.get("current", "")); new = str(payload.get("new", ""))
        if not verify_password(current, customer.password_hash):
            raise HTTPException(400, "Your current password is incorrect.")
        if len(new) < 8:
            raise HTTPException(400, "The new password needs at least 8 characters.")
        customer.password_hash = hash_password(new); db.commit()
        return ok(None)
    if action == "place_order":
        request_cart = payload.get("cart")
        if request_cart is not None:
            if not isinstance(request_cart, list):
                raise HTTPException(422, "Cart must be a list of products.")
            db.query(CartItem).filter(CartItem.customer_id == customer.id).delete()
            normalized = {}
            for line in request_cart:
                if not isinstance(line, dict):
                    raise HTTPException(422, "Cart contains an invalid product.")
                product_id = str(line.get("id", "")).strip()
                try:
                    quantity = int(line.get("qty", 0))
                except (TypeError, ValueError):
                    raise HTTPException(422, "Cart quantity must be a whole number.")
                if not product_id or quantity < 1 or quantity > 999:
                    raise HTTPException(422, "Cart contains an invalid product quantity.")
                normalized[product_id] = normalized.get(product_id, 0) + quantity
            for product_id, quantity in normalized.items():
                product = db.query(Product).filter(
                    Product.id == product_id, Product.active == 1
                ).first()
                if not product:
                    raise HTTPException(400, "A product in your cart is no longer available.")
                available = max(0, product.stock - reserved_stock(db, product_id))
                if quantity > available:
                    raise HTTPException(
                        400,
                        f"Only {available} unit{'s' if available != 1 else ''} of {product.name} available.",
                    )
                db.add(CartItem(customer_id=customer.id, product_id=product_id, qty=quantity))
            db.flush()
        cart = db.query(CartItem).filter(CartItem.customer_id == customer.id).all()
        if not cart:
            raise HTTPException(400, "Your cart is empty.")
        payment_id = str(payload.get("payment", ""))
        payment = db.query(PaymentMethod).filter(PaymentMethod.id == payment_id, PaymentMethod.enabled == 1).first()
        if not payment:
            raise HTTPException(400, "Please choose an available payment method.")
        subtotal = Decimal("0")
        lines = []
        for line in cart:
            product = db.query(Product).with_for_update().filter(Product.id == line.product_id, Product.active == 1).first()
            if not product:
                raise HTTPException(400, "A product in your cart is no longer available.")
            available = max(0, product.stock - reserved_stock(db, product.id))
            if line.qty > available:
                raise HTTPException(400, f"Only {available} unit{'s' if available != 1 else ''} of {product.name} available.")
            lines.append((product, line.qty))
            subtotal += product.price * line.qty
        fee = Decimal(str(setting(db, "delivery_fee", "10"))) if payment_id != "store" else Decimal("0")
        today = date.today()
        serial = str(uuid.uuid4().hex[:8]).upper()
        order_id = f"ORD-{today.strftime('%Y%m%d')}-{serial}"
        order = Order(
            id=order_id, customer_id=customer.id, customer_email=customer.email,
            customer_name=(customer.first_name + " " + customer.last_name).strip(),
            phone=customer.phone,
            address="Pick up at Sta.fe Palards Store" if payment_id == "store" else customer.address,
            order_date=today,
            status="Pending", payment_id=payment_id, delivery_fee=fee,
        )
        db.add(order)
        for product, qty in lines:
            db.add(OrderItem(order_id=order_id, product_id=product.id, product_name=product.name, price=product.price, qty=qty))
        receipt_id = "RCP-" + serial
        paid_now = payment_id in ("gcash", "bank")
        db.add(Receipt(
            id=receipt_id, order_no=order_id, customer_id=customer.id,
            customer_email=customer.email, receipt_date=today,
            total=subtotal + fee, method=payment.name,
            status="Paid" if paid_now else "Unpaid",
        ))
        for product, qty in lines:
            db.add(ReceiptItem(
                receipt_id=receipt_id, product_id=product.id,
                product_name=product.name, price=product.price, qty=qty,
            ))
        customer.pref_payment = payment_id
        db.query(CartItem).filter(CartItem.customer_id == customer.id).delete()
        db.commit()
        return ok({"orderId": order_id, "boot": store_bootstrap(db, customer)})
    raise HTTPException(404, "Unknown store action.")


def current_account_from_request(request: Request, db: Session):
    auth = request.headers.get("authorization")
    if not auth or not auth.startswith("Bearer "):
        return None
    try:
        from jose import jwt, JWTError
        from .auth import SECRET_KEY, ALGORITHM
        data = jwt.decode(auth[7:], SECRET_KEY, algorithms=[ALGORITHM])
        if data.get("role") != "customer":
            return None
        return db.query(Customer).filter(Customer.id == int(data["sub"])).first()
    except (JWTError, KeyError, ValueError, TypeError):
        return None


def save_image(payload, prefix: str) -> str:
    if not isinstance(payload, str) or not payload.startswith("data:image/"):
        return ""
    try:
        header, b64 = payload.split(",", 1)
        mime = header.split(";")[0].split(":")[1]
        ext = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}.get(mime)
        if not ext:
            return ""
        root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
        upload_dir = os.path.join(root, "uploads")
        os.makedirs(upload_dir, exist_ok=True)
        name = f"{prefix}-{datetime.now().strftime('%Y%m%d-%H%M%S')}-{uuid.uuid4().hex[:8]}.{ext}"
        with open(os.path.join(upload_dir, name), "wb") as f:
            f.write(base64.b64decode(b64))
        return f"uploads/{name}"
    except Exception:
        return ""


@app.post("/api/admin/{action}")
def admin_action(action: str, payload: dict, request: Request, db: Session = Depends(get_db)):
    auth = request.headers.get("authorization")
    admin = None
    if action == "login":
        username = str(payload.get("username", "")).strip()
        password = str(payload.get("password", ""))
        admin = db.query(Admin).filter(Admin.username.ilike(username)).first()
        if not admin or not verify_password(password, admin.password_hash):
            log_login(db, request, "admin", admin.id if admin else None, username, admin.full_name if admin else None, "failed")
            db.commit()
            raise HTTPException(401, "Wrong admin username or password.")
        token = create_token(admin.id, "admin")
        log_login(db, request, "admin", admin.id, admin.username, admin.full_name, "success")
        db.commit()
        return ok(admin_bootstrap(db, admin, token))
    if action == "bootstrap" and not auth:
        return ok({"admin": None})
    if not auth or not auth.startswith("Bearer "):
        raise HTTPException(401, "Please log in as admin.")
    try:
        from jose import jwt, JWTError
        from .auth import SECRET_KEY, ALGORITHM
        data = jwt.decode(auth[7:], SECRET_KEY, algorithms=[ALGORITHM])
        if data.get("role") != "admin":
            raise HTTPException(403, "Administrator access required.")
        admin = db.query(Admin).filter(Admin.id == int(data["sub"])).first()
    except HTTPException:
        raise
    except (JWTError, KeyError, ValueError, TypeError):
        raise HTTPException(401, "Invalid or expired token.")
    if not admin:
        raise HTTPException(401, "Please log in as admin.")
    if action == "bootstrap":
        return ok(admin_bootstrap(db, admin))
    if action == "logout":
        log_login(db, request, "admin", admin.id, admin.username, admin.full_name, "logout")
        db.commit()
        return ok(None)
    if action == "inventory_update":
        product = db.query(Product).filter(Product.id == str(payload.get("id", ""))).first()
        stock = int(payload.get("stock", -1))
        if not product:
            raise HTTPException(404, "This product was already deleted.")
        if stock < reserved_stock(db, product.id) or stock < 0:
            raise HTTPException(400, f"At least {reserved_stock(db, product.id)} units are reserved by un-delivered orders.")
        product.stock = stock
        db.commit()
        return ok(admin_bootstrap(db, admin))
    if action == "product_save":
        name = str(payload.get("name", "")).strip()
        price = Decimal(str(payload.get("price", 0)))
        stock = int(payload.get("stock", 0))
        category = db.query(Category).filter(Category.name == str(payload.get("cat", ""))).first()
        if not name or not category:
            raise HTTPException(400, "Please enter the product name and choose a category.")
        if price < 0 or stock < 0:
            raise HTTPException(400, "Please enter a valid price and inventory quantity.")
        pid = str(payload.get("id", "")).strip()
        duplicate = db.query(Product).filter(Product.name.ilike(name), Product.id != pid).first()
        if duplicate:
            raise HTTPException(409, "A product with this name already exists.")
        old = db.query(Product).filter(Product.id == pid).first() if pid else None
        image = save_image(payload.get("img"), "product") if payload.get("img") else (old.image if old else "")
        if old:
            if stock < reserved_stock(db, old.id):
                raise HTTPException(400, f"At least {reserved_stock(db, old.id)} units are reserved.")
            old.name, old.description = name[:60], str(payload.get("desc", ""))[:120]
            old.price, old.stock, old.category_id = price, stock, category.id
            if image:
                old.image = image
            old.cover, old.popular, old.active = int(bool(payload.get("cover"))), int(bool(payload.get("popular"))), int(bool(payload.get("active")))
        else:
            base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "product"
            pid = base
            n = 2
            while db.query(Product).filter(Product.id == pid).first():
                pid = base + "-" + str(n); n += 1
            db.add(Product(
                id=pid, name=name[:60], description=str(payload.get("desc", ""))[:120],
                price=price, stock=stock, category_id=category.id, image=image,
                cover=int(bool(payload.get("cover"))), popular=int(bool(payload.get("popular"))),
                active=int(bool(payload.get("active"))),
                sort_order=(db.query(Product).count() + 1),
            ))
        db.commit()
        return ok(admin_bootstrap(db, admin))
    if action == "product_toggle":
        product = db.query(Product).filter(Product.id == str(payload.get("id", ""))).first()
        if not product:
            raise HTTPException(404, "Product not found.")
        field = str(payload.get("field", ""))
        if field not in ("active", "popular"):
            raise HTTPException(400, "Unknown setting.")
        setattr(product, field, int(bool(payload.get("value")))); db.commit()
        return ok(admin_bootstrap(db, admin))
    if action == "product_delete":
        product = db.query(Product).filter(Product.id == str(payload.get("id", ""))).first()
        if not product:
            raise HTTPException(404, "This product was already deleted.")
        db.delete(product); db.commit()
        return ok(admin_bootstrap(db, admin))
    if action in ("category_save", "category_delete", "category_move"):
        if action == "category_save":
            original = str(payload.get("original", "")).strip()
            name = str(payload.get("name", "")).strip()
            if not name:
                raise HTTPException(400, "Please enter a category name.")
            cat = db.query(Category).filter(Category.name == original).first() if original else None
            duplicate = db.query(Category).filter(Category.name.ilike(name), Category.id != (cat.id if cat else -1)).first()
            if duplicate:
                raise HTTPException(409, "A category with this name already exists.")
            image = save_image(payload.get("img"), "category")
            if cat:
                cat.name, cat.image = name[:30], image or cat.image
            else:
                db.add(Category(name=name[:30], image=image, sort_order=db.query(Category).count() + 1))
        elif action == "category_delete":
            cat = db.query(Category).filter(Category.name == str(payload.get("name", ""))).first()
            if cat:
                db.delete(cat)
        else:
            cat = db.query(Category).filter(Category.name == str(payload.get("name", ""))).first()
            direction = 1 if int(payload.get("d", 0)) > 0 else -1
            if cat:
                cats = db.query(Category).order_by(Category.sort_order, Category.id).all()
                i = next((i for i, c in enumerate(cats) if c.id == cat.id), -1)
                j = i + direction
                if 0 <= j < len(cats):
                    cats[i].sort_order, cats[j].sort_order = cats[j].sort_order, cats[i].sort_order
        db.commit()
        return ok(admin_bootstrap(db, admin))
    if action in ("order_status", "order_delete"):
        order = db.query(Order).filter(Order.id == str(payload.get("id", ""))).first()
        if action == "order_delete":
            if order:
                db.query(Receipt).filter(Receipt.order_no == order.id).delete()
                db.delete(order)
            db.commit()
            return ok(admin_bootstrap(db, admin))
        status_name = str(payload.get("status", ""))
        if status_name not in ("Pending", "Processing", "Out for Delivery", "Delivered"):
            raise HTTPException(400, "Unknown status.")
        if not order:
            raise HTTPException(404, "This order no longer exists.")
        items = db.query(OrderItem).filter(OrderItem.order_id == order.id).all()
        if order.status != "Delivered" and status_name == "Delivered":
            for item in items:
                product = db.query(Product).filter(Product.id == item.product_id).first()
                if product:
                    if product.stock < item.qty:
                        db.rollback()
                        raise HTTPException(400, f"Not enough stock to deliver {item.product_name}.")
                    product.stock -= item.qty
        elif order.status == "Delivered" and status_name != "Delivered":
            for item in items:
                product = db.query(Product).filter(Product.id == item.product_id).first()
                if product:
                    product.stock += item.qty
        order.status = status_name
        if status_name == "Delivered":
            db.query(Receipt).filter(Receipt.order_no == order.id).update({"status": "Paid"})
        db.commit()
        return ok(admin_bootstrap(db, admin))
    if action in ("receipt_toggle", "receipt_delete"):
        receipt = db.query(Receipt).filter(Receipt.id == str(payload.get("id", ""))).first()
        if action == "receipt_toggle" and receipt:
            receipt.status = "Unpaid" if receipt.status == "Paid" else "Paid"
        elif action == "receipt_delete" and receipt:
            db.delete(receipt)
        db.commit()
        return ok(admin_bootstrap(db, admin))
    if action in ("customer_save", "customer_delete"):
        if action == "customer_delete":
            customer = db.query(Customer).filter(Customer.id == int(payload.get("id", 0))).first()
            if customer:
                db.delete(customer)
            db.commit()
            return ok(admin_bootstrap(db, admin))
        customer = db.query(Customer).filter(Customer.id == int(payload.get("id", 0))).first()
        if not customer:
            raise HTTPException(404, "This customer was already deleted.")
        fields = {k: str(payload.get(k, "")).strip() for k in ("first", "last", "email", "phone", "address")}
        if not all(fields.values()) or not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", fields["email"]):
            raise HTTPException(400, "All fields except password are required.")
        if db.query(Customer).filter(Customer.email.ilike(fields["email"].lower()), Customer.id != customer.id).first():
            raise HTTPException(409, "Another customer already uses this email.")
        password = str(payload.get("password", ""))
        if password and len(password) < 8:
            raise HTTPException(400, "The new password needs at least 8 characters.")
        customer.first_name, customer.last_name = fields["first"][:60], fields["last"][:60]
        customer.email, customer.phone, customer.address = fields["email"].lower()[:120], fields["phone"][:30], fields["address"][:255]
        if password:
            customer.password_hash = hash_password(password)
        db.commit()
        return ok(admin_bootstrap(db, admin))
    if action == "settings_save":
        fee = Decimal(str(payload.get("deliveryFee", 0)))
        if fee < 0:
            raise HTTPException(400, "Please enter a valid delivery fee.")
        banner = save_image(payload.get("banner"), "banner")
        set_setting(db, "delivery_fee", str(fee))
        set_setting(db, "announcement", str(payload.get("announcement", ""))[:160])
        if banner:
            set_setting(db, "banner", banner)
        db.commit()
        return ok(admin_bootstrap(db, admin))
    if action == "payment_toggle":
        payment = db.query(PaymentMethod).filter(PaymentMethod.id == str(payload.get("id", ""))).first()
        enabled = int(bool(payload.get("enabled")))
        if not payment:
            raise HTTPException(404, "Payment method not found.")
        if not enabled and db.query(PaymentMethod).filter(PaymentMethod.enabled == 1, PaymentMethod.id != payment.id).count() < 1:
            raise HTTPException(400, "At least one payment method must stay on.")
        payment.enabled = enabled; db.commit()
        return ok(admin_bootstrap(db, admin))
    if action == "account_save":
        username = str(payload.get("username", "")).strip()
        current = str(payload.get("current", "")); new = str(payload.get("new", ""))
        if not username:
            raise HTTPException(400, "Please enter a username.")
        if not verify_password(current, admin.password_hash):
            raise HTTPException(400, "Your current password is incorrect.")
        if new and len(new) < 8:
            raise HTTPException(400, "The new password needs at least 8 characters.")
        if db.query(Admin).filter(Admin.username.ilike(username), Admin.id != admin.id).first():
            raise HTTPException(409, "That username is already used by another admin.")
        admin.username = username[:50]
        if new:
            admin.password_hash = hash_password(new)
        db.commit()
        return ok(admin_bootstrap(db, admin))
    if action == "logs_clear":
        days = max(0, int(payload.get("olderThanDays", 30)))
        cutoff = datetime.now() - timedelta(days=days)
        db.query(LoginLog).filter(LoginLog.created_at < cutoff).delete()
        db.commit()
        return ok(admin_bootstrap(db, admin))
    if action == "backup_export":
        tables = {}
        for name in BACKUP_TABLES:
            table = Base.metadata.tables[name]
            tables[name] = [
                {key: backup_value(value) for key, value in row.items()}
                for row in db.execute(select(table)).mappings().all()
            ]
        return ok({
            "format": "stafe-palards-backup",
            "version": 1,
            "createdAt": datetime.now().isoformat(sep=" "),
            "tables": tables,
        })
    if action == "backup_restore":
        backup = payload.get("backup")
        if not isinstance(backup, dict) or backup.get("format") != "stafe-palards-backup" or backup.get("version") != 1:
            raise HTTPException(400, "This is not a supported Sta.fe Palards backup file.")
        tables = backup.get("tables")
        if not isinstance(tables, dict) or set(tables) != set(BACKUP_TABLES):
            raise HTTPException(400, "The backup does not contain the complete set of store records.")
        if not isinstance(tables["admins"], list) or not tables["admins"]:
            raise HTTPException(400, "The backup must contain at least one admin account.")

        columns_by_table = {}
        for name in BACKUP_TABLES:
            rows = tables[name]
            if not isinstance(rows, list):
                raise HTTPException(400, f"The backup contains invalid records for {name}.")
            columns = Base.metadata.tables[name].columns
            expected = set(columns.keys())
            for row in rows:
                if not isinstance(row, dict) or set(row) != expected:
                    raise HTTPException(400, f"The backup structure does not match the current {name} table.")
                if any(value is not None and not isinstance(value, (str, int, float, bool)) for value in row.values()):
                    raise HTTPException(400, "The backup contains invalid field values.")
            columns_by_table[name] = columns

        delete_order = [
            "cart_items", "order_items", "receipt_items", "receipts", "orders", "products",
            "categories", "payment_methods", "settings", "customers", "admins", "login_logs",
        ]
        insert_order = [
            "admins", "customers", "categories", "products", "payment_methods", "settings",
            "cart_items", "orders", "order_items", "receipts", "receipt_items", "login_logs",
        ]
        try:
            for name in delete_order:
                db.execute(Base.metadata.tables[name].delete())
            for name in insert_order:
                rows = tables[name]
                if rows:
                    columns = columns_by_table[name]
                    converted = [
                        {key: restore_value(columns[key], value) for key, value in row.items()}
                        for row in rows
                    ]
                    db.execute(Base.metadata.tables[name].insert(), converted)
            db.commit()
        except (TypeError, ValueError) as exc:
            db.rollback()
            raise HTTPException(400, "The backup contains invalid field values.") from exc
        except SQLAlchemyError as exc:
            db.rollback()
            raise HTTPException(400, "The backup records are not compatible with this database.") from exc
        return ok({"restored": True})
    raise HTTPException(404, "Unknown admin action.")
