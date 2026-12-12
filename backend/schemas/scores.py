from decimal import Decimal

from pydantic import BaseModel


class ScoreInput(BaseModel):
    code: str
    roe: Decimal
    operating_margin: Decimal
    revenue_growth_rate: Decimal | None
    operating_profit_growth_rate: Decimal | None
    equity_ratio: Decimal
    per: Decimal | None
    pbr: Decimal | None


class CompanyScores(BaseModel):
    code: str
    profitability_score: Decimal
    growth_score: Decimal
    safety_score: Decimal
    valuation_score: Decimal
    total_score: Decimal