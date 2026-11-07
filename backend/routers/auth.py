import os
import base64
import hashlib
import hmac
from datetime import datetime, timedelta, timezone
import logging
import secrets

import psycopg
import boto3
from fastapi import APIRouter, HTTPException, Response
from schemas.auth import LoginRequestBody, LoginResponse
from botocore.exceptions import (
    ConnectTimeoutError,
    ReadTimeoutError,
    EndpointConnectionError,
    ClientError,
)

router = APIRouter()
logger = logging.getLogger(__name__)

def calculate_secret_hash(
    username: str,
    client_id: str,
    client_secret: str,
) -> str:
    message = (username + client_id).encode("utf-8")
    key = client_secret.encode("utf-8")

    digest = hmac.new(
        key,
        message,
        digestmod=hashlib.sha256,
    ).digest()

    return base64.b64encode(digest).decode("utf-8")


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
            # secure=True,
            samesite="lax",
            max_age=180,
        )

        return {
            "status": "new_password_required"
        }


    elif "AuthenticationResult" in response:
        pass
    else:
        pass