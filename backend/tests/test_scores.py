from decimal import Decimal

from services.scores import calculate_indicator_scores


def test_equal_values_use_average_rank():
    values = {
        "TEST1": Decimal("10"),
        "TEST2": Decimal("20"),
        "TEST3": Decimal("20"),
    }

    scores = calculate_indicator_scores(values, higher_is_better=True)

    assert scores == {
        "TEST1": Decimal("0"),
        "TEST2": Decimal("75"),
        "TEST3": Decimal("75"),
    }