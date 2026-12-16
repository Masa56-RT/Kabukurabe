import psycopg
from datetime import date, datetime

from psycopg.types.json import Jsonb
from psycopg.rows import dict_row

from schemas.imports import (
    ImportCompany,
    ImportFinancial,
    ImportMarketData,
    ImportRunResult
)
from schemas.scores import CompanyScores

IMPORT_LOCK_KEY = 1001


def create_import_run(
    database_url: str,
    imported_by: int,
) -> int:
    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO public.import_runs (imported_by)
                VALUES (%s)
                RETURNING id;
                """,
                (imported_by,),
            )

            row = cur.fetchone()

            if row is None:
                raise RuntimeError("インポート履歴のIDを取得できませんでした。")

            run_id = row[0]

    return run_id


def fail_import_run(
    database_url: str,
    run_id: int,
    file_results: dict[str, object],
    error_message: str,
    as_of_date: date | None = None,
) -> None:
    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE public.import_runs
                SET status = 'failed',
                    completed_at = clock_timestamp(),
                    as_of_date = %s,
                    file_results = %s,
                    error_message = %s
                WHERE id = %s AND status = 'running';
                """,
                (
                    as_of_date,
                    Jsonb(file_results),
                    error_message,
                    run_id,
                ),
            )

            if cur.rowcount != 1:
                raise RuntimeError(
                    "更新可能な実行中のインポート履歴が見つかりません。"
                )


def succeed_import_run(
    conn: psycopg.Connection,
    run_id: int,
    file_results: dict[str, object],
    as_of_date: date,
) -> None:
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE public.import_runs
            SET status = 'succeeded',
                completed_at = clock_timestamp(),
                as_of_date = %s,
                file_results = %s,
                error_message = NULL
            WHERE id = %s AND status = 'running';
            """,
            (
                as_of_date,
                Jsonb(file_results),
                run_id,
            ),
        )

        if cur.rowcount != 1:
            raise RuntimeError(
                "更新可能な実行中のインポート履歴が見つかりません。"
            )


def try_acquire_import_lock(conn: psycopg.Connection) -> bool:
    with conn.cursor() as cur:
        cur.execute(
            "SELECT pg_try_advisory_xact_lock(%s);",
            (IMPORT_LOCK_KEY,),
        )

        row = cur.fetchone()

        if row is None:
            raise RuntimeError("インポート用ロックの取得結果がありません。")

        return row[0]


def get_market_as_of_date(
    conn: psycopg.Connection,
) -> date | None:
    with conn.cursor() as cur:
        cur.execute(
            "SELECT MAX(as_of_date) FROM public.market_data;"
        )

        row = cur.fetchone()

        if row is None:
            raise RuntimeError("市場データの基準日を取得できませんでした。")

        return row[0]


def upsert_companies(
    conn: psycopg.Connection,
    companies: list[ImportCompany],
) -> None:
    parameters = [
        (
            company.code,
            company.company_name,
            company.industry_type,
        )
        for company in companies
    ]

    with conn.cursor() as cur:
        cur.executemany(
            """
            INSERT INTO public.companies (
                code,
                company_name,
                industry_type
            )
            VALUES (%s, %s, %s)
            ON CONFLICT (code)
            DO UPDATE SET
                company_name = EXCLUDED.company_name,
                industry_type = EXCLUDED.industry_type;
            """,
            parameters,
        )


def get_company_ids(
    conn: psycopg.Connection,
) -> dict[str, int]:
    with conn.cursor() as cur:
        cur.execute(
            "SELECT code, id FROM public.companies;"
        )
        rows = cur.fetchall()

    return {
        code: company_id
        for code, company_id in rows
    }


def upsert_financials(
    conn: psycopg.Connection,
    financials: list[ImportFinancial],
    company_ids: dict[str, int],
) -> None:
    parameters = []

    for financial in financials:
        company_id = company_ids.get(financial.code)

        if company_id is None:
            raise ValueError(
                f"企業IDが見つかりません: {financial.code}"
            )

        parameters.append(
            (
                company_id,
                financial.revenue,
                financial.operating_profit,
                financial.revenue_growth_rate,
                financial.operating_profit_growth_rate,
                financial.roe,
                financial.operating_margin,
                financial.equity_ratio,
                financial.fiscal_year,
                financial.fiscal_year_end_date,
                financial.disclosed_at,
            )
        )

    with conn.cursor() as cur:
        cur.executemany(
            """
            INSERT INTO public.financial_data (
                company_id,
                revenue,
                operating_profit,
                revenue_growth_rate,
                operating_profit_growth_rate,
                roe,
                operating_margin,
                equity_ratio,
                fiscal_year,
                fiscal_year_end_date,
                disclosed_at
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (company_id, fiscal_year)
            DO UPDATE SET
                revenue = EXCLUDED.revenue,
                operating_profit = EXCLUDED.operating_profit,
                revenue_growth_rate = EXCLUDED.revenue_growth_rate,
                operating_profit_growth_rate = EXCLUDED.operating_profit_growth_rate,
                roe = EXCLUDED.roe,
                operating_margin = EXCLUDED.operating_margin,
                equity_ratio = EXCLUDED.equity_ratio,
                fiscal_year_end_date = EXCLUDED.fiscal_year_end_date,
                disclosed_at = EXCLUDED.disclosed_at;
            """,
            parameters,
        )


def replace_market_data(
    conn: psycopg.Connection,
    market_data: list[ImportMarketData],
    company_ids: dict[str, int],
) -> None:
    if not market_data:
        raise ValueError("市場データがありません。")

    parameters = []

    for market in market_data:
        company_id = company_ids.get(market.code)

        if company_id is None:
            raise ValueError(
                f"企業IDが見つかりません: {market.code}"
            )

        parameters.append(
            (
                company_id,
                market.as_of_date,
                market.close_price,
                market.market_cap,
                market.per,
                market.pbr,
            )
        )

    with conn.cursor() as cur:
        cur.execute("DELETE FROM public.market_data;")

        cur.executemany(
            """
            INSERT INTO public.market_data (
                company_id,
                as_of_date,
                close_price,
                market_cap,
                per,
                pbr
            )
            VALUES (%s, %s, %s, %s, %s, %s);
            """,
            parameters,
        )


def get_financials_for_scoring(
    conn: psycopg.Connection,
) -> list[ImportFinancial]:
    with conn.cursor(row_factory=dict_row) as cur:
        cur.execute(
            """
            SELECT
                c.code,
                f.fiscal_year,
                f.fiscal_year_end_date,
                f.disclosed_at,
                f.revenue,
                f.operating_profit,
                f.revenue_growth_rate,
                f.operating_profit_growth_rate,
                f.roe,
                f.operating_margin,
                f.equity_ratio
            FROM public.financial_data AS f
            INNER JOIN public.companies AS c
                ON c.id = f.company_id
            INNER JOIN public.market_data AS m
                ON m.company_id = f.company_id;
            """
        )
        rows = cur.fetchall()

    return [
        ImportFinancial.model_validate(row)
        for row in rows
    ]


def get_market_data_for_scoring(
    conn: psycopg.Connection,
) -> list[ImportMarketData]:
    with conn.cursor(row_factory=dict_row) as cur:
        cur.execute(
            """
            SELECT
                c.code,
                m.as_of_date,
                m.close_price,
                m.market_cap,
                m.per,
                m.pbr
            FROM public.market_data AS m
            INNER JOIN public.companies AS c
                ON c.id = m.company_id;
            """
        )
        rows = cur.fetchall()

    return [
        ImportMarketData.model_validate(row)
        for row in rows
    ]


def replace_scores(
    conn: psycopg.Connection,
    scores: list[CompanyScores],
    company_ids: dict[str, int],
    calculated_at: datetime,
) -> None:
    parameters = []

    for score in scores:
        company_id = company_ids.get(score.code)

        if company_id is None:
            raise ValueError(
                f"企業IDが見つかりません: {score.code}"
            )

        parameters.append(
            (
                company_id,
                score.profitability_score,
                score.growth_score,
                score.safety_score,
                score.valuation_score,
                score.total_score,
                calculated_at,
            )
        )

    with conn.cursor() as cur:
        cur.execute("DELETE FROM public.scores;")

        cur.executemany(
            """
            INSERT INTO public.scores (
                company_id,
                profitability_score,
                growth_score,
                safety_score,
                valuation_score,
                total_score,
                calculated_at
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s);
            """,
            parameters,
        )


def get_latest_import_run(
    conn: psycopg.Connection,
) -> ImportRunResult | None:
    with conn.cursor(row_factory=dict_row) as cur:
        cur.execute(
            """
            SELECT
                r.id,
                r.imported_by,
                u.user_name,
                r.started_at,
                r.completed_at,
                r.status,
                r.as_of_date,
                r.file_results,
                r.error_message
            FROM public.import_runs AS r
            INNER JOIN public.users AS u
                ON u.id = r.imported_by
            ORDER BY r.started_at DESC, r.id DESC
            LIMIT 1;
            """
        )
        row = cur.fetchone()

    if row is None:
        return None

    file_results = dict(row["file_results"])
    file_results["marketData"] = file_results.pop("market_data")

    return ImportRunResult(
        id=row["id"],
        importedBy={
            "id": row["imported_by"],
            "userName": row["user_name"],
        },
        startedAt=row["started_at"],
        completedAt=row["completed_at"],
        status=row["status"],
        asOfDate=row["as_of_date"],
        fileResults=file_results,
        errorMessage=row["error_message"],
    )