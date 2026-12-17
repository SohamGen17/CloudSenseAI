from typing import Optional
from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    company_name: str = Field(min_length=2, max_length=150)
    industry: str = Field(min_length=2, max_length=100)
    name: str = Field(min_length=2, max_length=150)
    email: str = Field(min_length=5, max_length=150)
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    organization_id: int
    user_id: int
    name: str
    company_name: str
    role: str = "admin"
    email: Optional[str] = None


class UpdateCredentialsRequest(BaseModel):
    current_password: str = Field(min_length=1)
    new_email: Optional[str] = Field(default=None, min_length=5, max_length=150)
    new_password: Optional[str] = Field(default=None, min_length=8, max_length=128)
    name: Optional[str] = Field(default=None, min_length=2, max_length=150)
