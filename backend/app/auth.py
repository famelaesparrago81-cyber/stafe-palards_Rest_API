from datetime import datetime, timedelta, timezone
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session
import os

from .database import get_db
from .models import Admin, Customer

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer = HTTPBearer(auto_error=False)
SECRET_KEY = os.getenv("JWT_SECRET", "change-this-development-secret")
ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", "480"))


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return pwd_context.verify(password, password_hash)


def create_token(account_id: int, role: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=EXPIRE_MINUTES)
    return jwt.encode({"sub": str(account_id), "role": role, "exp": expire}, SECRET_KEY, algorithm=ALGORITHM)


def current_account(
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
):
    if credentials is None:
        raise HTTPException(status_code=401, detail="Please log in again.")
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        account_id = int(payload["sub"])
        role = payload["role"]
    except (JWTError, KeyError, ValueError, TypeError):
        raise HTTPException(status_code=401, detail="Invalid or expired token.")
    if role == "admin":
        account = db.query(Admin).filter(Admin.id == account_id).first()
    else:
        account = db.query(Customer).filter(Customer.id == account_id).first()
    if account is None:
        raise HTTPException(status_code=401, detail="Account no longer exists.")
    return account, role


def require_admin(account=Depends(current_account)):
    if account[1] != "admin":
        raise HTTPException(status_code=403, detail="Administrator access required.")
    return account[0]
