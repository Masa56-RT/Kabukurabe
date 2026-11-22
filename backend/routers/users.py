import os
import logging
from fastapi import APIRouter, HTTPException, Depends
from schemas.users import (
    CreateUserResponse, 
    CreateUserRequestBody, 
    CurrentUserResponse,
    ChangeUserNameRequestBody,
    ChangeUserNameResponse
)
import psycopg
import boto3
from botocore.exceptions import (
    ConnectTimeoutError,
    ReadTimeoutError,
    EndpointConnectionError,
    BotoCoreError,
    ClientError
)
from dependencies.auth import require_admin, get_current_user

router = APIRouter()
logger = logging.getLogger(__name__)
client = boto3.client("cognito-idp")

@router.post("/api/v1/users", response_model=CreateUserResponse)
def create_users(
    body: CreateUserRequestBody,
    admin_user_id: int = Depends(require_admin)
    ):

    try:
        response = client.admin_create_user(
            UserPoolId=os.environ["COGNITO_USER_POOL_ID"],
            Username=body.email,
            UserAttributes=[
                {"Name": "email", "Value": body.email},
                {"Name": "name", "Value": body.userName}
            ],
            DesiredDeliveryMediums=["EMAIL"],
        )
    except client.exceptions.UsernameExistsException:
        raise HTTPException(
            status_code=409,
            detail="作成済みのユーザーです。"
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

    cognito_sub = None
    for attribute in response["User"]["Attributes"]:
        if attribute["Name"] == "sub":
            cognito_sub = attribute["Value"]
            break

    if cognito_sub is None:
        raise HTTPException(
            status_code=502,
            detail="CognitoのユーザーIDを取得できませんでした。"
        )

    user_name = body.userName
    role = body.role

    # データベースへの登録
    database_url = os.environ["DATABASE_URL"]

    try:
        with psycopg.connect(database_url) as conn:
            with conn.cursor() as cur:
                cur.execute("""
                    INSERT INTO users (cognito_sub, user_name, role, created_by)
                    VALUES (%s, %s, %s, %s)
                """, (cognito_sub, user_name, role, admin_user_id))

    except psycopg.IntegrityError:
        logger.exception("DBへのユーザー登録に失敗しました。")

        # 制約違反でDB登録に失敗した場合は、整合性を合わせるためCognitoも削除する
        try:
            client.admin_delete_user(
                UserPoolId=os.environ["COGNITO_USER_POOL_ID"],
                Username=response["User"]["Username"],
            )
        except (BotoCoreError, ClientError):
            logger.exception(
                "Cognitoユーザーの削除に失敗しました。sub=%s",
                cognito_sub,
            )

        raise HTTPException(
            status_code=500,
            detail="アプリへのユーザー登録に失敗しました。",
        )

    except psycopg.Error:
        # 制約違反以外ではコミット結果が不明な可能性があるため、自動削除しない
        logger.exception(
            "DB登録状況の確認が必要です。sub=%s",
            cognito_sub,
        )

        raise HTTPException(
            status_code=500,
            detail="ユーザー登録を完了できませんでした。管理者に確認してください。",
        )


    return {
        "status": "succeeded",
        "userName": user_name
    }

@router.get("/api/v1/me", response_model=CurrentUserResponse)
def get_me(
    current_user: dict = Depends(get_current_user)
):
    return current_user


@router.patch("/api/v1/me", response_model=ChangeUserNameResponse)
def change_user_name(
    body: ChangeUserNameRequestBody,
    current_user: dict = Depends(get_current_user)
):
    user_name = body.userName.strip()
    if user_name == "":
        raise HTTPException(
            status_code=400,
            detail="ユーザー名を入力してください。"
        )
    
    database_url = os.environ["DATABASE_URL"]

    try:
        with psycopg.connect(database_url) as conn:
            with conn.cursor() as cur:
                cur.execute("""
                    UPDATE public.users SET user_name = %s
                    WHERE id = %s RETURNING id, user_name, role;
                """, (user_name, current_user["id"]))
                row = cur.fetchone()

                if row is None:
                    raise HTTPException(
                        status_code=404,
                        detail="対象のユーザーが見つかりません。"
                    )

    except psycopg.Error:
        logger.exception("ユーザー名の更新に失敗しました。")
        raise HTTPException(
            status_code=500,
            detail="ユーザー名の変更に失敗しました。"
        )

    return {
        "id": row[0],
        "userName": row[1],
        "role": row[2]
    }