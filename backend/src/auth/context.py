from dataclasses import dataclass


@dataclass(frozen=True)
class AuthContext:
    user_id: int
    member_id: int
    household_id: int
    household_name: str
    full_name: str
    email: str
    role: str
