import os
from functools import lru_cache
from typing import Literal

import jwt
from jwt import PyJWKClient


@lru_cache(maxsize=1)
def get_jwks_client() -> PyJWKClient:
    region = os.environ["AWS_DEFAULT_REGION"]
    pool_id = os.environ["COGNITO_USER_POOL_ID"]
    issuer = f"https://cognito-idp.{region}.amazonaws.com/{pool_id}"

    return PyJWKClient(
        f"{issuer}/.well-known/jwks.json",
        timeout=5,
    )

def verify_cognito_token(
    token: str,
    token_use: Literal["id", "access"]
) -> dict:
    region = os.environ["AWS_DEFAULT_REGION"]
    pool_id = os.environ["COGNITO_USER_POOL_ID"]
    client_id = os.environ["COGNITO_CLIENT_ID"]
    issuer = f"https://cognito-idp.{region}.amazonaws.com/{pool_id}"

    signing_key = get_jwks_client().get_signing_key_from_jwt(token)

    client_claim = "aud" if token_use == "id" else "client_id"

    claims = jwt.decode(
        token,
        signing_key.key,
        algorithms=["RS256"],
        issuer=issuer,
        audience=client_id if token_use == "id" else None,
        options={
            "verify_aud": token_use == "id",
            "require": [
                "exp",
                "iss",
                "sub",
                "token_use",
                client_claim,
            ],
        },
    )

    if claims["token_use"] != token_use:
        raise jwt.InvalidTokenError("トークンの用途が一致しません。")

    if token_use == "access" and claims["client_id"] != client_id:
        raise jwt.InvalidTokenError("クライアントIDが一致しません。")

    return claims