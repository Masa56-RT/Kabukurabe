from typing import Literal
from pydantic import BaseModel, EmailStr, Field


class LoginRequestBody(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class LoginResponse(BaseModel):
    status: Literal["authenticated", "new_password_required"]


class ChangeInitialPasswordRequestBody(BaseModel):
    password: str = Field(min_length=1)


class ChangeInitialPasswordResponse(BaseModel):
    status: Literal["authenticated"]


class LogoutResponse(BaseModel):
    status: Literal["logged_out"]


class ChangePasswordResponse(BaseModel):
    status: Literal["succeeded"]


class ChangePasswordRequestBody(BaseModel):
    currentPassword: str = Field(min_length=1)
    newPassword: str = Field(min_length=1)