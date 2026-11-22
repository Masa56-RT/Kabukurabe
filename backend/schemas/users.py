# schemas/users.py

from pydantic import BaseModel, EmailStr, Field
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

class ChangeUserNameRequestBody(BaseModel):
    userName: str = Field(min_length=1, max_length=30)

class ChangeUserNameResponse(BaseModel):
    id: int
    userName: str
    role: Literal["admin", "general"]