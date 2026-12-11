from decimal import Decimal
from typing import TypedDict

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