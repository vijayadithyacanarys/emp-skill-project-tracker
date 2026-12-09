from datetime import datetime, timedelta, timezone
import os
import uuid

import jwt
from dotenv import load_dotenv
from pwdlib import PasswordHash
load_dotenv()


password_hash = PasswordHash.recommended()


class JWTConfigurationError(RuntimeError):
    pass



def hashed_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, stored_hash: str) -> bool:
    return password_hash.verify(password, stored_hash)


def create_access_token(
    user_id: uuid.UUID,
    credential_version: uuid.UUID,
) -> str:
    secret = os.getenv("SECRET_KEY")
    algorithm = os.getenv("ALGORITHM")
    expiry = datetime.now(timezone.utc) + timedelta(minutes=1000)

    claims = {
        "exp": expiry,
        "sub": str(user_id),
        "credential_version": str(credential_version),
    }
    return jwt.encode(claims, secret, algorithm=algorithm)


def verify_access_token(token: str) -> dict:
    secret = os.getenv("SECRET_KEY")
    algorithm = os.getenv("ALGORITHM")
    return jwt.decode(
        token,
        secret,
        algorithms=[algorithm]
    )
