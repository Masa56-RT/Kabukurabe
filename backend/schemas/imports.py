from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel


class ImportCompany(BaseModel):
    code: str
    company_name: str
    industry_type: str


class ImportFinancial(BaseModel):
    code: str
    fiscal_year: int
    fiscal_year_end_date: date
    disclosed_at: datetime
    revenue: int
    operating_profit: int
    revenue_growth_rate: Decimal | None
    operating_profit_growth_rate: Decimal | None
    roe: Decimal
    operating_margin: Decimal
    equity_ratio: Decimal


class ImportMarketData(BaseModel):
    code: str
    as_of_date: date
    close_price: Decimal
    market_cap: int
    per: Decimal | None
    pbr: Decimal | None