from schemas.imports import (
    ImportCompany,
    ImportFinancial,
    ImportMarketData,
)
from datetime import date, timedelta, timezone
from schemas.scores import ScoreInput

JST = timezone(timedelta(hours=9))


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