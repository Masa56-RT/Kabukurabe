import hashlib
import logging
import os

from fastapi import Cookie, HTTPException, Depends
import psycopg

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