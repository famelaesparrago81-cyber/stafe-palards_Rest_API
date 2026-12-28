from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List


class CustomerRegister(BaseModel):
    first: str = Field(min_length=1, max_length=60)
    last: str = Field(min_length=1, max_length=60)
    email: EmailStr
    phone: str = Field(min_length=1, max_length=30)
    address: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    id: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=1, max_length=128)


class AdminLoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=1, max_length=128)


class ProfileUpdate(BaseModel):
    first: str = Field(min_length=1, max_length=60)
    last: str = Field(min_length=1, max_length=60)
    email: EmailStr
    phone: str = Field(min_length=1, max_length=30)
    address: str = Field(min_length=1, max_length=255)


class PasswordChange(BaseModel):
    current: str = Field(min_length=1)
    new: str = Field(min_length=8, max_length=128)
