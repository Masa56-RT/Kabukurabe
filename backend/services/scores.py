from decimal import Decimal, ROUND_HALF_UP
from typing import TypedDict
from schemas.scores import ScoreInput, CompanyScores

class IndicatorValue(TypedDict):
    code: str
    value: Decimal


def calculate_indicator_scores(
    values: dict[str, Decimal | None],
    *,
    higher_is_better: bool,
    positive_only: bool = False,
) -> dict[str, Decimal]:
    scores = {code: Decimal("0") for code in values}
    valid_values: list[IndicatorValue] = []

    for code, value in values.items():
        if value is None:
            continue

        if not value.is_finite():
            raise ValueError(f"有限の数値ではありません: {code}")

        if positive_only and value <= 0:
            continue

        valid_values.append({"code": code, "value": value})

    count = len(valid_values)

    if count == 0:
        return scores

    if count == 1:
        code = valid_values[0]["code"]
        scores[code] = Decimal("50")
        return scores

    # 評価の低い企業から並べる
    valid_values.sort(
        key=lambda item: item["value"],
        reverse=not higher_is_better,
    )

    start = 0

    while start < count:
        end = start + 1

        # 同じ指標値のグループを探す
        while end < count and valid_values[end]["value"] == valid_values[start]["value"]:
            end += 1

        # 添字は0始まり、順位は1始まり
        average_rank = Decimal(start + 1 + end) / Decimal("2")
        score = (
            (average_rank - Decimal("1"))
            * Decimal("100")
            / Decimal(count - 1)
        )

        for index in range(start, end):
            code = valid_values[index]["code"]
            scores[code] = score

        start = end

    return scores


def calculate_all_indicator_scores(
    companies: list[ScoreInput],
) -> dict[str, dict[str, Decimal]]:
    values_by_indicator = {
        "roe": {c.code: c.roe for c in companies},
        "operating_margin": {c.code: c.operating_margin for c in companies},
        "revenue_growth_rate": {
            c.code: c.revenue_growth_rate for c in companies
        },
        "operating_profit_growth_rate": {
            c.code: c.operating_profit_growth_rate for c in companies
        },
        "equity_ratio": {c.code: c.equity_ratio for c in companies},
        "per": {c.code: c.per for c in companies},
        "pbr": {c.code: c.pbr for c in companies},
    }

    scores_by_indicator: dict[str, dict[str, Decimal]] = {}

    for indicator, values in values_by_indicator.items():
        is_valuation = indicator in {"per", "pbr"}

        scores_by_indicator[indicator] = calculate_indicator_scores(
            values,
            higher_is_better=not is_valuation,
            positive_only=is_valuation,
        )

    return scores_by_indicator


def calculate_company_scores(
    companies: list[ScoreInput],
) -> list[CompanyScores]:
    indicator_scores = calculate_all_indicator_scores(companies)
    results: list[CompanyScores] = []

    for company in companies:
        code = company.code

        profitability = (
            indicator_scores["roe"][code]
            + indicator_scores["operating_margin"][code]
        ) / Decimal("2")

        if (
            company.revenue_growth_rate is None
            or company.operating_profit_growth_rate is None
        ):
            growth = Decimal("0")
        else:
            growth = (
                indicator_scores["revenue_growth_rate"][code]
                + indicator_scores["operating_profit_growth_rate"][code]
            ) / Decimal("2")

        safety = indicator_scores["equity_ratio"][code]

        if (
            company.per is None
            or company.pbr is None
            or company.per <= 0
            or company.pbr <= 0
        ):
            valuation = Decimal("0")
        else:
            valuation = (
                indicator_scores["per"][code]
                + indicator_scores["pbr"][code]
            ) / Decimal("2")

        total = (
            profitability + growth + safety + valuation
        ) / Decimal("4")

        results.append(
            CompanyScores(
                code=code,
                profitability_score=profitability,
                growth_score=growth,
                safety_score=safety,
                valuation_score=valuation,
                total_score=total,
            )
        )

    return results


def round_score_for_storage(score: Decimal) -> Decimal:
    if not score.is_finite():
        raise ValueError("スコアは有限の数値である必要があります。")

    if not Decimal("0") <= score <= Decimal("100"):
        raise ValueError("スコアは0〜100の範囲である必要があります。")

    return score.quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP,
    )


def prepare_scores_for_storage(
    scores: list[CompanyScores],
) -> list[CompanyScores]:
    return [
        CompanyScores(
            code=score.code,
            profitability_score=round_score_for_storage(
                score.profitability_score
            ),
            growth_score=round_score_for_storage(
                score.growth_score
            ),
            safety_score=round_score_for_storage(
                score.safety_score
            ),
            valuation_score=round_score_for_storage(
                score.valuation_score
            ),
            total_score=round_score_for_storage(
                score.total_score
            ),
        )
        for score in scores
    ]
