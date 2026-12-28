from sqlalchemy import Column, Integer, String, Numeric, Date, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from .database import Base


class Admin(Base):
    __tablename__ = "admins"
    id = Column(Integer, primary_key=True)
    username = Column(String(50), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(100), nullable=False)
    created_at = Column(DateTime, server_default=func.now())


class Customer(Base):
    __tablename__ = "customers"
    id = Column(Integer, primary_key=True)
    first_name = Column(String(60), nullable=False)
    last_name = Column(String(60), nullable=False)
    username = Column(String(80), unique=True, nullable=False)
    email = Column(String(120), unique=True, nullable=False)
    phone = Column(String(30), nullable=False)
    address = Column(String(255), nullable=False)
    password_hash = Column(String(255), nullable=False)
    pref_payment = Column(String(20), nullable=False, default="cod")
    notif_order = Column(Integer, nullable=False, default=1)
    notif_promo = Column(Integer, nullable=False, default=1)
    notif_sms = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime, server_default=func.now())


class Category(Base):
    __tablename__ = "categories"
    id = Column(Integer, primary_key=True)
    name = Column(String(30), unique=True, nullable=False)
    image = Column(String(255), nullable=False, default="")
    sort_order = Column(Integer, nullable=False, default=0)


class Product(Base):
    __tablename__ = "products"
    id = Column(String(80), primary_key=True)
    name = Column(String(60), nullable=False)
    description = Column(String(120), nullable=False, default="")
    price = Column(Numeric(10, 2), nullable=False, default=0)
    stock = Column(Integer, nullable=False, default=0)
    category_id = Column(Integer, ForeignKey("categories.id", ondelete="SET NULL"), nullable=True)
    image = Column(String(255), nullable=False, default="")
    cover = Column(Integer, nullable=False, default=0)
    popular = Column(Integer, nullable=False, default=0)
    active = Column(Integer, nullable=False, default=1)
    sort_order = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime, server_default=func.now())
    category = relationship("Category")


class PaymentMethod(Base):
    __tablename__ = "payment_methods"
    id = Column(String(20), primary_key=True)
    name = Column(String(60), nullable=False)
    description = Column(String(120), nullable=False, default="")
    image = Column(String(255), nullable=False, default="")
    enabled = Column(Integer, nullable=False, default=1)
    sort_order = Column(Integer, nullable=False, default=0)


class Setting(Base):
    __tablename__ = "settings"
    name = Column(String(50), primary_key=True)
    value = Column(Text, nullable=False)


class CartItem(Base):
    __tablename__ = "cart_items"
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="CASCADE"), primary_key=True)
    product_id = Column(String(80), ForeignKey("products.id", ondelete="CASCADE"), primary_key=True)
    qty = Column(Integer, nullable=False, default=1)


class Order(Base):
    __tablename__ = "orders"
    id = Column(String(30), primary_key=True)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="SET NULL"), nullable=True)
    customer_email = Column(String(120), nullable=False)
    customer_name = Column(String(130), nullable=False)
    phone = Column(String(30), nullable=False, default="")
    address = Column(String(255), nullable=False, default="")
    order_date = Column(Date, nullable=False)
    status = Column(String(20), nullable=False, default="Pending")
    payment_id = Column(String(20), nullable=False)
    delivery_fee = Column(Numeric(10, 2), nullable=False, default=0)
    created_at = Column(DateTime, server_default=func.now())


class OrderItem(Base):
    __tablename__ = "order_items"
    id = Column(Integer, primary_key=True)
    order_id = Column(String(30), ForeignKey("orders.id", ondelete="CASCADE"), nullable=False)
    product_id = Column(String(80), nullable=False)
    product_name = Column(String(60), nullable=False)
    price = Column(Numeric(10, 2), nullable=False)
    qty = Column(Integer, nullable=False)


class Receipt(Base):
    __tablename__ = "receipts"
    id = Column(String(30), primary_key=True)
    order_no = Column(String(30), nullable=False)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="SET NULL"), nullable=True)
    customer_email = Column(String(120), nullable=False)
    receipt_date = Column(Date, nullable=False)
    total = Column(Numeric(10, 2), nullable=False)
    method = Column(String(60), nullable=False)
    status = Column(String(10), nullable=False, default="Unpaid")
    created_at = Column(DateTime, server_default=func.now())


class ReceiptItem(Base):
    __tablename__ = "receipt_items"
    id = Column(Integer, primary_key=True)
    receipt_id = Column(String(30), ForeignKey("receipts.id", ondelete="CASCADE"), nullable=False)
    product_id = Column(String(80), nullable=False)
    product_name = Column(String(60), nullable=False)
    price = Column(Numeric(10, 2), nullable=False)
    qty = Column(Integer, nullable=False)


class LoginLog(Base):
    __tablename__ = "login_logs"
    id = Column(Integer, primary_key=True)
    user_type = Column(String(10), nullable=False)
    account_id = Column(Integer, nullable=True)
    login_name = Column(String(120), nullable=False)
    full_name = Column(String(130), nullable=True)
    status = Column(String(10), nullable=False)
    ip_address = Column(String(45), nullable=True)
    user_agent = Column(String(255), nullable=True)
    created_at = Column(DateTime, server_default=func.now())
