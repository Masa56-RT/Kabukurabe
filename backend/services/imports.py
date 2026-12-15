from datetime import date, timedelta, timezone, datetime
import psycopg
from pydantic import ValidationError
import json
import logging

from schemas.imports import (
    ImportCompany,
    ImportFinancial,
    ImportMarketData,
    FileValidationResult,
    ImportParseResult,
)
from schemas.scores import ScoreInput
from repositories import imports as import_repository
from services.scores import (
    calculate_company_scores,
    prepare_scores_for_storage,
)
from adapters import imports as import_adapter


class ImportInProgressError(Exception):
    pass


JST = timezone(timedelta(hours=9))


logger = logging.getLogger(__name__)


def validate_company_references(
    companies: list[ImportCompany],
    financials: list[ImportFinancial],
    market_data: list[ImportMarketData],
    existing_company_codes: set[str],
) -> None:
    available_codes = existing_company_codes | {
        company.code for company in companies
    }

    for financial in financials:
        if financial.code not in available_codes:
            raise ValueError(
                f"財務データに未登録の証券コードがあります: {financial.code}"
            )

    for market in market_data:
        if market.code not in available_codes:
            raise ValueError(
                f"市場データに未登録の証券コードがあります: {market.code}"
            )


def select_latest_financials(
    financials: list[ImportFinancial],
    as_of_date: date,
) -> list[ImportFinancial]:
    latest_by_code: dict[str, ImportFinancial] = {}

    for financial in financials:
        disclosed_date = financial.disclosed_at.astimezone(JST).date()

        if disclosed_date > as_of_date:
            continue

        current = latest_by_code.get(financial.code)

        if current is None or financial.fiscal_year > current.fiscal_year:
            latest_by_code[financial.code] = financial

    return list(latest_by_code.values())


def build_score_inputs(
    financials: list[ImportFinancial],
    market_data: list[ImportMarketData],
) -> list[ScoreInput]:
    if not market_data:
        raise ValueError("市場データがありません。")

    as_of_date = market_data[0].as_of_date
    latest_financials = select_latest_financials(financials, as_of_date)

    financials_by_code = {
        financial.code: financial
        for financial in latest_financials
    }

    results: list[ScoreInput] = []

    for market in market_data:
        financial = financials_by_code.get(market.code)

        if financial is None:
            continue

        results.append(
            ScoreInput(
                code=market.code,
                roe=financial.roe,
                operating_margin=financial.operating_margin,
                revenue_growth_rate=financial.revenue_growth_rate,
                operating_profit_growth_rate=financial.operating_profit_growth_rate,
                equity_ratio=financial.equity_ratio,
                per=market.per,
                pbr=market.pbr,
            )
        )

    return results


def save_import_data(
    database_url: str,
    run_id: int,
    companies: list[ImportCompany],
    financials: list[ImportFinancial],
    market_data: list[ImportMarketData],
    file_results: dict[str, object],
) -> int:
    if not market_data:
        raise ValueError("市場データがありません。")

    as_of_date = market_data[0].as_of_date

    with psycopg.connect(database_url) as conn:
        # 同時更新を防ぐ
        if not import_repository.try_acquire_import_lock(conn):
            raise ImportInProgressError(
                "別のインポートを実行中です。完了後に再実行してください。"
            )

        # 保存済みより古い基準日は拒否する
        saved_date = import_repository.get_market_as_of_date(conn)

        if saved_date is not None and as_of_date < saved_date:
            raise ValueError(
                "保存済み市場データより古い基準日は取り込めません。"
            )

        # 更新前に、参照する企業が存在するか確認する
        company_ids = import_repository.get_company_ids(conn)

        validate_company_references(
            companies,
            financials,
            market_data,
            set(company_ids),
        )

        # 企業を更新し、新規企業も含むID一覧を取得する
        import_repository.upsert_companies(conn, companies)
        company_ids = import_repository.get_company_ids(conn)

        import_repository.upsert_financials(
            conn, financials, company_ids
        )
        import_repository.replace_market_data(
            conn, market_data, company_ids
        )

        # 更新後のDBから計算対象を組み立てる
        saved_financials = import_repository.get_financials_for_scoring(conn)
        saved_market_data = import_repository.get_market_data_for_scoring(conn)

        score_inputs = build_score_inputs(
            saved_financials, saved_market_data
        )

        if not score_inputs:
            raise ValueError(
                "評価対象企業がありません。企業の対応とデータの基準日を確認してください。"
            )

        calculated_at = datetime.now(timezone.utc)
        scores = calculate_company_scores(score_inputs)
        storage_scores = prepare_scores_for_storage(scores)

        import_repository.replace_scores(
            conn, storage_scores, company_ids, calculated_at
        )

        import_repository.succeed_import_run(
            conn, run_id, file_results, as_of_date
        )

    return len(storage_scores)


def format_validation_errors(
    error: ValidationError,
) -> list[str]:
    messages: list[str] = []

    for detail in error.errors(
        include_url=False,
        include_context=False,
        include_input=False,
    ):
        location = ".".join(
            str(part) for part in detail["loc"]
        )

        if not location:
            location = "file"

        messages.append(
            f"{location}: {detail['msg']}"
        )

    return messages


def build_file_error_result(
    error: ValueError,
) -> FileValidationResult:
    if isinstance(error, ValidationError):
        messages = format_validation_errors(error)
    else:
        messages = ["JSON形式または文字コードを確認してください。"]

    return FileValidationResult(
        status="invalid",
        errors=messages,
    )


def parse_import_files(
    companies_content: bytes,
    financials_content: bytes,
    market_content: bytes,
) -> ImportParseResult:
    companies: list[ImportCompany] | None = None
    financials: list[ImportFinancial] | None = None
    market_data: list[ImportMarketData] | None = None
    file_results: dict[str, FileValidationResult] = {}

    try:
        companies = import_adapter.parse_companies(companies_content)
        file_results["companies"] = FileValidationResult(
            status="valid",
            count=len(companies),
        )
    except (
        ValidationError,
        json.JSONDecodeError,
        UnicodeDecodeError,
    ) as error:
        file_results["companies"] = build_file_error_result(error)

    try:
        financials = import_adapter.parse_financials(financials_content)
        file_results["financials"] = FileValidationResult(
            status="valid",
            count=len(financials),
        )
    except (
        ValidationError,
        json.JSONDecodeError,
        UnicodeDecodeError,
    ) as error:
        file_results["financials"] = build_file_error_result(error)

    try:
        market_data = import_adapter.parse_market_data(market_content)
        file_results["market_data"] = FileValidationResult(
            status="valid",
            count=len(market_data),
        )
    except (
        ValidationError,
        json.JSONDecodeError,
        UnicodeDecodeError,
    ) as error:
        file_results["market_data"] = build_file_error_result(error)

    return ImportParseResult(
        companies=companies,
        financials=financials,
        market_data=market_data,
        file_results=file_results,
    )


def run_import(
    database_url: str,
    imported_by: int,
    companies_content: bytes,
    financials_content: bytes,
    market_content: bytes,
) -> int:
    run_id = import_repository.create_import_run(
        database_url, imported_by
    )

    file_results: dict[str, object] = {}
    as_of_date: date | None = None

    try:
        parsed = parse_import_files(
            companies_content,
            financials_content,
            market_content,
        )

        file_results = {
            name: result.model_dump(mode="json")
            for name, result in parsed.file_results.items()
        }

        if parsed.market_data is not None:
            as_of_date = parsed.market_data[0].as_of_date

        if (
            parsed.companies is None
            or parsed.financials is None
            or parsed.market_data is None
        ):
            raise ValueError(
                "ファイルの検証に失敗しました。ファイル別の結果を確認してください。"
            )

        save_import_data(
            database_url=database_url,
            run_id=run_id,
            companies=parsed.companies,
            financials=parsed.financials,
            market_data=parsed.market_data,
            file_results=file_results,
        )

    except Exception as error:
        if isinstance(error, (ImportInProgressError, ValueError)):
            error_message = str(error)
        else:
            error_message = "データインポート処理に失敗しました。"

        try:
            import_repository.fail_import_run(
                database_url=database_url,
                run_id=run_id,
                file_results=file_results,
                error_message=error_message,
                as_of_date=as_of_date,
            )
        except Exception as history_error:
            logger.error(
                "失敗履歴を保存できませんでした。run_id=%s error_type=%s",
                run_id,
                type(history_error).__name__,
            )

        raise

    return run_id