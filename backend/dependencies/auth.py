import hashlib
import logging
import os
from datetime import datetime, timezone, timedelta

from fastapi import Cookie, HTTPException, Depends
import psycopg
import boto3
from botocore.exceptions import(
    ConnectTimeoutError,
    ReadTimeoutError,
    EndpointConnectionError,
    ClientError,    
)
from utils.token_crypto import encrypt_token, decrypt_token
from utils.cognito import calculate_secret_hash
from utils.cognito_tokens import verify_cognito_token
import jwt

logger = logging.getLogger(__name__)

def get_current_user(
    session_id: str | None = Cookie(default=None),
):
    if session_id is None:
        raise HTTPException(
            status_code=401,
            detail="ログインしてください。"
        )

    session_id_hash = hashlib.sha256(
            session_id.encode("utf-8")
        ).hexdigest()

    database_url = os.environ["DATABASE_URL"]

    try:
        with psycopg.connect(database_url) as conn:
            with conn.cursor() as cur:
                cur.execute("""
                    SELECT u.id, u.role, u.user_name FROM public.user_sessions AS s 
                    INNER JOIN public.users AS u ON u.id = s.user_id
                    WHERE s.session_id_hash = %s 
                    AND s.expires_at > CURRENT_TIMESTAMP;
                """, (session_id_hash,))

                row = cur.fetchone()

    except psycopg.Error:
        logger.exception("user_sessionsからのユーザー取得に失敗しました")
        raise HTTPException(
            status_code=500,
            detail="cookieからのユーザー取得に失敗しました。"
        )

    if row is None:
        raise HTTPException(
            status_code=401,
            detail="再度ログインしてください。"
        )

    return {
        "id": row[0],
        "role": row[1],
        "userName": row[2]
    }


def require_admin(
    current_user: dict = Depends(get_current_user),
) -> int:
    if current_user["role"] != "admin":
        raise HTTPException(
            status_code=403,
            detail="管理者権限が必要です。"
        )

    return current_user["id"]


def get_current_session(
    session_id: str | None = Cookie(default=None),
):
    if session_id is None:
        raise HTTPException(
            status_code=401,
            detail="ログインしてください。"
        )

    session_id_hash = hashlib.sha256(
            session_id.encode("utf-8")
        ).hexdigest()

    database_url = os.environ["DATABASE_URL"]

    try:
        with psycopg.connect(database_url) as conn:
            with conn.cursor() as cur:
                cur.execute("""
                SELECT
                    s.id,
                    s.encrypted_access_token,
                    s.encrypted_refresh_token,
                    s.access_token_expires_at,
                    s.expires_at,
                    u.cognito_sub
                FROM public.user_sessions AS s
                INNER JOIN public.users AS u ON u.id = s.user_id
                WHERE s.session_id_hash = %s
                    AND s.expires_at > CURRENT_TIMESTAMP;
                """, (session_id_hash,))
                row = cur.fetchone()

    except psycopg.Error:
        logger.exception("user_sessionsからのアクセストークン取得に失敗しました")
        raise HTTPException(
            status_code=500,
            detail="cookieからのアクセストークン取得に失敗しました。"
        )

    if row is None:
        raise HTTPException(
            status_code=401,
            detail="再度ログインしてください。",
        )

    return {
        "id": row[0],
        "encrypted_access_token": row[1],
        "encrypted_refresh_token": row[2],
        "access_token_expires_at": row[3],
        "session_expires_at": row[4],
        "cognito_sub": row[5],
    }


def get_valid_access_token(
    session: dict = Depends(get_current_session)
):
    access_token_expires_at = session["access_token_expires_at"]
    needs_refresh = (
        access_token_expires_at
        <= datetime.now(timezone.utc) + timedelta(seconds=60)
    )

    decrypted_access_token = decrypt_token(session["encrypted_access_token"])
    database_url = os.environ["DATABASE_URL"]

    if needs_refresh:
        decrypted_refresh_token = decrypt_token(session["encrypted_refresh_token"])
        client = boto3.client("cognito-idp")
        client_id = os.environ["COGNITO_CLIENT_ID"]
        client_secret = os.environ["COGNITO_CLIENT_SECRET"]
        secret_hash = calculate_secret_hash(
            session["cognito_sub"],
            client_id,
            client_secret,
        )

        try:
            response = client.initiate_auth(
                AuthFlow="REFRESH_TOKEN_AUTH",
                ClientId=client_id,
                AuthParameters={
                    "REFRESH_TOKEN": decrypted_refresh_token,
                    "SECRET_HASH": secret_hash
                }
            )
        except (
            client.exceptions.NotAuthorizedException,
            client.exceptions.UserNotFoundException,
        ):
            raise HTTPException(
                status_code=401,
                detail="リフレッシュトークンが正しくありません。"
            )
        except client.exceptions.TooManyRequestsException:
            raise HTTPException(
                status_code=429,
                detail="リクエストが集中しています。時間をおいて再度お試しください。",
            )
        except (ConnectTimeoutError, ReadTimeoutError):
            raise HTTPException(
                status_code=504,
                detail="Cognitoへの接続がタイムアウトしました。",
            )
        except EndpointConnectionError:
            raise HTTPException(
                status_code=503,
                detail="Cognitoに接続できませんでした。",
            )
        except ClientError as error:
            logger.error(
                "ログイン処理でCognitoエラーが発生しました。code=%s",
                error.response["Error"]["Code"],
            )
            raise HTTPException(
                status_code=502,
                detail="認証処理に失敗しました。",
            )

        if "AuthenticationResult" in response:
            auth_result = response["AuthenticationResult"]

            access_token = auth_result["AccessToken"]
            id_token = auth_result["IdToken"]

            try:
                id_claims = verify_cognito_token(id_token, "id")
                access_claims = verify_cognito_token(access_token, "access")
            except jwt.PyJWTError:
                raise HTTPException(
                    status_code=502,
                    detail="認証結果を検証できませんでした。",
                )

            if (
                id_claims["sub"] != session["cognito_sub"]
                or access_claims["sub"] != session["cognito_sub"]
            ):
                raise HTTPException(
                    status_code=502,
                    detail="認証結果のユーザーが一致しません。",
                )

            encrypted_access_token = encrypt_token(access_token)

            access_token_expires_at = datetime.fromtimestamp(
                access_claims["exp"],
                tz=timezone.utc,
            )

            try:
                with psycopg.connect(database_url) as conn:
                    with conn.cursor() as cur:
                        cur.execute("""
                            UPDATE public.user_sessions 
                            SET encrypted_access_token=%s, access_token_expires_at=%s
                            WHERE id = %s;
                        """, (
                            encrypted_access_token, 
                            access_token_expires_at,
                            session["id"]))

            except psycopg.Error as error:
                logger.error(
                    "アクセストークンの更新に失敗しました。sqlstate=%s",
                    error.sqlstate
                )
                raise HTTPException(
                    status_code=500,
                    detail="アクセストークンの更新に失敗しました。再度ログインしてください。"
                )

            decrypted_access_token = access_token

        else:
            raise HTTPException(
                status_code=502,
                detail="想定した認証結果を取得できませんでした。",
            )

    return {
        "access_token": decrypted_access_token,
        "access_token_expires_at": access_token_expires_at,
    }

            


            