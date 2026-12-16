import logging
import os

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import ValidationError
import psycopg

from dependencies.auth import require_admin
from schemas.imports import ImportResponse, LatestImportRunResponse
from services.imports import ImportInProgressError, run_import
from repositories.imports import get_latest_import_run

router = APIRouter()
logger = logging.getLogger(__name__)

MAX_FILE_BYTES = 1024 * 1024


def read_import_file(upload: UploadFile) -> bytes:
    # ファイルサイズがオーバーしているか確認するために上限+1バイトまで読む
    content = upload.file.read(MAX_FILE_BYTES + 1)

    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(
            status_code=413,
            detail="各ファイルは1MiB以内にしてください。",
        )

    return content


@router.post("/api/v1/imports", response_model=ImportResponse)
def import_data(
    companies_file: UploadFile = File(...),
    financials_file: UploadFile = File(...),
    market_data_file: UploadFile = File(...),
    admin_user_id: int = Depends(require_admin),
):
    companies_content = read_import_file(companies_file)
    financials_content = read_import_file(financials_file)
    market_content = read_import_file(market_data_file)

    try:
        run_id = run_import(
            database_url=os.environ["DATABASE_URL"],
            imported_by=admin_user_id,
            companies_content=companies_content,
            financials_content=financials_content,
            market_content=market_content,
        )
    except ImportInProgressError as error:
        raise HTTPException(
            status_code=409,
            detail=str(error),
        ) from error
    except ValidationError as error:
        logger.exception("インポート処理内部のデータ検証に失敗しました。")
        raise HTTPException(
            status_code=500,
            detail="インポート処理に失敗しました。",
        ) from error
    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        ) from error
    except Exception as error:
        logger.exception("インポート処理に失敗しました。")
        raise HTTPException(
            status_code=500,
            detail="インポート処理に失敗しました。",
        ) from error

    return {
        "status": "succeeded",
        "runId": run_id,
    }


@router.get(
    "/api/v1/imports/latest",
    response_model=LatestImportRunResponse,
    dependencies=[Depends(require_admin)],
)
def get_latest_import_result():
    try:
        with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
            latest = get_latest_import_run(conn)
    except psycopg.Error as error:
        logger.exception("インポート履歴の取得に失敗しました。")
        raise HTTPException(
            status_code=500,
            detail="インポート履歴を取得できませんでした。",
        ) from error
    except ValidationError as error:
        logger.exception("インポート履歴のデータ検証に失敗しました。")
        raise HTTPException(
            status_code=500,
            detail="インポート履歴を取得できませんでした。",
        ) from error

    return {"import": latest}