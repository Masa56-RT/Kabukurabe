import os
import hashlib
from datetime import datetime, timedelta, timezone
import logging
import secrets
from functools import lru_cache
from typing import Literal

import psycopg
import boto3
from fastapi import APIRouter, HTTPException, Response, Cookie, Depends
from schemas.auth import (
    LoginRequestBody, 
    LoginResponse, 
    ChangeInitialPasswordRequestBody,
    ChangeInitialPasswordResponse,
    LogoutResponse,
    ChangePasswordResponse,
    ChangePasswordRequestBody,
)
from botocore.exceptions import (
    ConnectTimeoutError,
    ReadTimeoutError,
    EndpointConnectionError,
    ClientError,
)
import jwt
from jwt import PyJWKClient
from utils.token_crypto import encrypt_token
from utils.cognito import calculate_secret_hash
from utils.cognito_tokens import verify_cognito_token
from dependencies.auth import get_current_user, get_valid_access_token



router = APIRouter()
logger = logging.getLogger(__name__)


cookie_secure_value = os.environ["COOKIE_SECURE_ATTRIBUTE"].strip().lower()

if cookie_secure_value not in {"true", "false"}:
    raise ValueError("COOKIE_SECURE_ATTRIBUTE は True または False を指定してください。")

COOKIE_SECURE = cookie_secure_value == "true"


@router.post("/api/v1/auth/login", response_model=LoginResponse)
def login(body: LoginRequestBody, res: Response):
    client = boto3.client("cognito-idp")

    client_id = os.environ["COGNITO_CLIENT_ID"]
    client_secret = os.environ["COGNITO_CLIENT_SECRET"]

    secret_hash = calculate_secret_hash(
        body.email,
        client_id,
        client_secret,
    )

    try:
        response = client.admin_initiate_auth(
            UserPoolId=os.environ["COGNITO_USER_POOL_ID"],
            ClientId=client_id,
            AuthFlow="ADMIN_USER_PASSWORD_AUTH",
            AuthParameters={
                "USERNAME": body.email,
                "PASSWORD": body.password,
                "SECRET_HASH": secret_hash,
            },
        )
    except (
        client.exceptions.NotAuthorizedException,
        client.exceptions.UserNotFoundException,
    ):
        raise HTTPException(
            status_code=401,
            detail="メールアドレスまたはパスワードが正しくありません。"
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

    database_url = os.environ["DATABASE_URL"]

    if response.get("ChallengeName") == "NEW_PASSWORD_REQUIRED":
        cognito_session = response["Session"]

        try:
            cognito_user = client.admin_get_user(
                UserPoolId = os.environ["COGNITO_USER_POOL_ID"],
                Username=body.email,
            )
        except client.exceptions.TooManyRequestsException:
            raise HTTPException(
                status_code=429,
                detail="リクエストが集中しています。時間をおいて再度お試しください。"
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
        except ClientError:
            logger.exception("Cognitoのユーザー情報取得に失敗しました。")
            raise HTTPException(
                status_code=502,
                detail="Cognitoのユーザー情報を取得できませんでした。",
            )

        cognito_username = cognito_user["Username"]

        cognito_sub = None
        for attribute in cognito_user["UserAttributes"]:
            if attribute["Name"] == "sub":
                cognito_sub = attribute["Value"]
                break

        if cognito_sub is None:
            raise HTTPException(
                status_code=502,
                detail="CognitoのユーザーIDを取得できませんでした。"
            )

        try:    
            with psycopg.connect(database_url) as conn:
                with conn.cursor() as cur:
                    cur.execute("""
                        SELECT id FROM users WHERE cognito_sub = %s;
                    """, (cognito_sub,))

                    row = cur.fetchone()

                    
        except psycopg.Error:
            logger.exception("DBユーザー情報取得に失敗しました。")
            raise HTTPException(
                status_code=500,
                detail="初回パスワード変更の準備に失敗しました。"
            )
        
        if row is None:
            raise HTTPException(
                status_code=500,
                detail="アプリのユーザー情報が登録されていません"
            )
        
        user_id = row[0]

        expires_at = datetime.now(timezone.utc) + timedelta(minutes=3)
        auth_challenge_id = secrets.token_urlsafe(32)

        try:
            with psycopg.connect(database_url) as conn:
                with conn.cursor() as cur:
                    cur.execute("""
                        INSERT INTO auth_challenges (id, user_id, cognito_session, cognito_username, expires_at) 
                        VALUES (%s, %s, %s, %s, %s);
                    """, (auth_challenge_id, user_id, cognito_session, cognito_username, expires_at,))

        except psycopg.Error as error:
            logger.error(
                "認証チャレンジの保存に失敗しました。sqlstate=%s",
                error.sqlstate,
            )
            raise HTTPException(
                status_code=500,
                detail="初回パスワード変更の準備に失敗しました。",
            )

        res.set_cookie(
            key="auth_challenge_id",
            value=auth_challenge_id,
            httponly=True,
            # secure=COOKIE_SECURE,
            samesite="lax",
            max_age=180,
        )

        return {
            "status": "new_password_required"
        }


    elif "AuthenticationResult" in response:
        auth_result = response["AuthenticationResult"]

        access_token = auth_result["AccessToken"]
        refresh_token = auth_result["RefreshToken"]
        id_token = auth_result["IdToken"]

        try:
            id_claims = verify_cognito_token(id_token, "id")
            access_claims = verify_cognito_token(access_token, "access")
        except jwt.PyJWTError:
            raise HTTPException(
                status_code=502,
                detail="認証結果を検証できませんでした。",
            )

        if id_claims["sub"] != access_claims["sub"]:
            raise HTTPException(
                status_code=502,
                detail="認証結果のユーザーが一致しません。",
            )
        
        cognito_sub = id_claims["sub"]

        try:
            with psycopg.connect(database_url) as conn:
                with conn.cursor() as cur:
                    cur.execute("""
                        SELECT id
                        FROM public.users
                        WHERE cognito_sub = %s;
                    """, (cognito_sub,))

                    row = cur.fetchone()

        except psycopg.Error:
            logger.exception("ログイン時のユーザー取得に失敗しました。")
            raise HTTPException(
                status_code=500,
                detail="ユーザー情報を取得できませんでした。",
            )

        if row is None:
            raise HTTPException(
                status_code=500,
                detail="アプリのユーザー情報が登録されていません。",
            )

        user_id = row[0]

        session_id = secrets.token_urlsafe(32)
        session_id_hash = hashlib.sha256(
            session_id.encode("utf-8")
        ).hexdigest()

        encrypted_access_token = encrypt_token(access_token)
        encrypted_refresh_token = encrypt_token(refresh_token)

        access_token_expires_at = datetime.fromtimestamp(
            access_claims["exp"],
            tz=timezone.utc,
        )

        session_expires_at = datetime.now(timezone.utc) + timedelta(hours=8)

        try:
            with psycopg.connect(database_url) as conn:
                with conn.cursor() as cur:
                    cur.execute("""
                        INSERT INTO public.user_sessions (
                            session_id_hash,
                            user_id,
                            encrypted_access_token,
                            encrypted_refresh_token,
                            access_token_expires_at,
                            expires_at
                        )
                        VALUES (%s, %s, %s, %s, %s, %s);
                    """, (
                        session_id_hash,
                        user_id,
                        encrypted_access_token,
                        encrypted_refresh_token,
                        access_token_expires_at,
                        session_expires_at,
                    ))

        except psycopg.Error as error:
            logger.error(
                "セッションの保存に失敗しました。sqlstate=%s",
                error.sqlstate,
            )
            raise HTTPException(
                status_code=500,
                detail="ログイン状態を保存できませんでした。再度ログインしてください。",
            )

        res.set_cookie(
            key="session_id",
            value=session_id,
            httponly=True,
            secure=COOKIE_SECURE,  # ローカルのHTTP開発用。本番ではTrueにする
            samesite="lax",
            expires=session_expires_at,
        )

        res.delete_cookie(key="auth_challenge_id")

        return {
            "status": "authenticated",
        }

    else:
        raise HTTPException(
            status_code=502,
            detail="想定した認証結果を取得できませんでした。",
        )


@router.post("/api/v1/auth/password/initial", response_model=ChangeInitialPasswordResponse)
def change_password_initial(
    body: ChangeInitialPasswordRequestBody,
    res: Response,
    auth_challenge_id: str | None = Cookie(default=None),
    ):
    if auth_challenge_id is None:
        raise HTTPException(
            status_code=401,
            detail="再度ログインしてください。",
        )

    client = boto3.client("cognito-idp")
    database_url = os.environ["DATABASE_URL"]

    try:
        with psycopg.connect(database_url) as conn:
            with conn.cursor() as cur:
                cur.execute("""
                    SELECT a.cognito_session, a.cognito_username, a.expires_at, 
                    a.user_id, u.cognito_sub FROM public.auth_challenges AS a
                    INNER JOIN public.users AS u ON u.id = a.user_id
                    WHERE a.id = %s;
                    """, (auth_challenge_id,)
                )
                
                row = cur.fetchone()

    except psycopg.Error:
        logger.exception("cognito_sessionの取得に失敗しました。")
        raise HTTPException(
            status_code=500,
            detail="cognito_sessionの取得に失敗しました。"
        )

    if row is None:
        raise HTTPException(
            status_code=401,
            detail="cognito_session情報が見つかりませんでした。"
        )

    expires_at = row[2]

    if expires_at <= datetime.now(timezone.utc):
        try:
            with psycopg.connect(database_url) as conn:
                with conn.cursor() as cur:
                    cur.execute("""
                        DELETE FROM auth_challenges WHERE id = %s;
                        """, (auth_challenge_id,)
                    )
        
        except psycopg.Error:
            logger.exception("auth_challengeの削除に失敗しました。")

        raise HTTPException(
            status_code=401,
            detail="初期パスワード変更の許容時間をオーバーしました。"
        )

    cognito_session = row[0]
    cognito_username = row[1]
    user_id = row[3]
    expected_sub = row[4]

    client_id = os.environ["COGNITO_CLIENT_ID"]
    client_secret = os.environ["COGNITO_CLIENT_SECRET"]

    try:
        response = client.admin_respond_to_auth_challenge(
            UserPoolId=os.environ["COGNITO_USER_POOL_ID"],
            ClientId=client_id,
            ChallengeName="NEW_PASSWORD_REQUIRED",
            ChallengeResponses={
                    "USERNAME": cognito_username, 
                    "NEW_PASSWORD": body.password,
                    "SECRET_HASH": calculate_secret_hash(
                        cognito_username,
                        client_id,
                        client_secret,
                    ),
            },
            Session=cognito_session,
        )

        if "AuthenticationResult" in response:
            session_id = secrets.token_urlsafe(32)
            session_id_hash = hashlib.sha256(
                session_id.encode("utf-8")
            ).hexdigest()
            access_token = response["AuthenticationResult"]["AccessToken"]
            refresh_token = response["AuthenticationResult"]["RefreshToken"]
            id_token = response["AuthenticationResult"]["IdToken"]

            try:
                id_claims = verify_cognito_token(id_token, "id")
                access_claims = verify_cognito_token(access_token, "access")
            except jwt.PyJWTError:
                raise HTTPException(
                    status_code=502,
                    detail="認証結果を検証できませんでした。",
                )

            if (
                id_claims["sub"] != expected_sub
                or access_claims["sub"] != expected_sub
            ):
                raise HTTPException(
                    status_code=502,
                    detail="認証結果のユーザーが一致しません。",
                )

            encrypted_access_token = encrypt_token(access_token)
            encrypted_refresh_token = encrypt_token(refresh_token)

            access_token_expires_at = datetime.fromtimestamp(
                access_claims["exp"],
                tz=timezone.utc,
            )

            session_expires_at = datetime.now(timezone.utc) + timedelta(hours=8)

            # user_sessionsに登録
            try:
                with psycopg.connect(database_url) as conn:
                    with conn.cursor() as cur:
                        cur.execute("""
                            INSERT INTO public.user_sessions (
                                session_id_hash,
                                user_id,
                                encrypted_access_token,
                                encrypted_refresh_token,
                                access_token_expires_at,
                                expires_at
                            )
                            VALUES (%s, %s, %s, %s, %s, %s);
                        """, (
                            session_id_hash,
                            user_id,
                            encrypted_access_token,
                            encrypted_refresh_token,
                            access_token_expires_at,
                            session_expires_at,
                        ))

                        cur.execute("""
                            DELETE FROM public.auth_challenges
                            WHERE id = %s;
                        """, (auth_challenge_id,))

            except psycopg.Error as error:
                logger.error(
                    "セッションの保存に失敗しました。sqlstate=%s",
                    error.sqlstate,
                )
                raise HTTPException(
                    status_code=500,
                    detail="ログイン状態を保存できませんでした。再度ログインしてください。",
                )

            res.set_cookie(
                key="session_id",
                value=session_id,
                httponly=True,
                secure=COOKIE_SECURE,  # ローカルのHTTP開発用。本番ではTrueにする
                samesite="lax",
                expires=session_expires_at,
            )

            res.delete_cookie(key="auth_challenge_id")

            return {
                "status": "authenticated",
            }

        else:
            raise HTTPException(
                status_code=502,
                detail="想定した認証結果を取得できませんでした。",
            )
        
    except client.exceptions.InvalidPasswordException:
        raise HTTPException(
            status_code=400,
            detail="パスワードが設定条件を満たしていません。",
        )

    except (
        client.exceptions.NotAuthorizedException,
        client.exceptions.UserNotFoundException,
    ):
        raise HTTPException(
            status_code=401,
            detail="認証情報が無効です。再度ログインしてください。",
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
            "初回パスワード変更でCognitoエラーが発生しました。code=%s",
            error.response["Error"]["Code"],
        )
        raise HTTPException(
            status_code=502,
            detail="認証処理に失敗しました。",
        )


@router.post("/api/v1/auth/logout", response_model=LogoutResponse)
def logout(
    res: Response,
    session_id: str | None = Cookie(default=None),
):
    if session_id is not None:
        session_id_hash = hashlib.sha256(
            session_id.encode("utf-8")
        ).hexdigest()

        database_url = os.environ["DATABASE_URL"]

        try:
            with psycopg.connect(database_url) as conn:
                with conn.cursor() as cur:
                    cur.execute("""
                        DELETE FROM user_sessions WHERE session_id_hash = %s;
                    """, (session_id_hash,))

        except psycopg.Error:
            logger.exception("user_sessionsからのセッション削除に失敗しました。")
            raise HTTPException(
                status_code=500,
                detail="セッションの削除に失敗しました。"
            )
    
    res.delete_cookie(key="auth_challenge_id")
    res.delete_cookie(key="session_id")

    return {
        "status": "logged_out"
    }

@router.post("/api/v1/auth/password/normal", response_model=ChangePasswordResponse)
def change_password_normal(
    body: ChangePasswordRequestBody,
    access_token: dict = Depends(get_valid_access_token)
):
    
    client = boto3.client("cognito-idp")

    try:
        client.change_password(
            PreviousPassword=body.currentPassword,
            ProposedPassword=body.newPassword,
            AccessToken=access_token["access_token"]
        )

        return {
            "status": "succeeded"
        }

    except client.exceptions.InvalidPasswordException:
        raise HTTPException(
            status_code=400,
            detail="パスワードが設定条件を満たしていません。"
        )

    except (
        client.exceptions.NotAuthorizedException,
        client.exceptions.UserNotFoundException,
    ):
        raise HTTPException(
            status_code=401,
            detail="現在のパスワードが正しくないか、認証情報が無効です。",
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
            "パスワード変更でCognitoエラーが発生しました。code=%s",
            error.response["Error"]["Code"],
        )
        raise HTTPException(
            status_code=502,
            detail="認証処理に失敗しました。",
        )
            