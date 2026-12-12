from typing import Literal
from pydantic import BaseModel, Field, model_validator


class DemoUserOut(BaseModel):
    id: str
    name: str
    email: str
    role: Literal["guest", "host", "both"]
    avatarUrl: str
    bio: str
    isSuperhost: bool
    joinedYear: int


class DemoUsersResponse(BaseModel):
    demoOnly: bool = True
    notice: str
    users: list[DemoUserOut]


class DemoLoginRequest(BaseModel):
    userId: str | None = Field(default=None, min_length=1)
    email: str | None = Field(default=None, min_length=3)

    @model_validator(mode="after")
    def validate_identifier(self) -> "DemoLoginRequest":
        if not self.userId and not self.email:
            raise ValueError("Either userId or email is required.")
        return self


class DemoLoginResponse(BaseModel):
    demoOnly: bool = True
    user: DemoUserOut
    token: str


class AuthMeResponse(BaseModel):
    demoOnly: bool = True
    user: DemoUserOut | None = None
