# schemas/users.py

from pydantic import BaseModel, EmailStr
from typing import Literal

class CreateUserRequestBody(BaseModel):
    role: Literal["admin", "general"]
    userName: str
    email: EmailStr

class CreateUserResponse(BaseModel):
    status: str
    userName: str

class CurrentUserResponse(BaseModel):
    id: int
    role: Literal["admin", "general"]
    userName: str