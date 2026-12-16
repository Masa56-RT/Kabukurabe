from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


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


class FileValidationResult(BaseModel):
    status: Literal["valid", "invalid"]
    count: int | None = Field(default=None, ge=0)
    errors: list[str] = Field(default_factory=list)


class ImportParseResult(BaseModel):
    companies: list[ImportCompany] | None
    financials: list[ImportFinancial] | None
    market_data: list[ImportMarketData] | None
    file_results: dict[str, FileValidationResult]


class ImportResponse(BaseModel):
    status: Literal["succeeded"]
    runId: int


class ImportRunUser(BaseModel):
    id: int
    userName: str

class ImportRunResult(BaseModel):
    id: int
    importedBy: ImportRunUser
    startedAt: datetime
    completedAt: datetime | None
    status: Literal["running", "succeeded", "failed"]
    asOfDate: date | None
    fileResults: dict[str, FileValidationResult]
    errorMessage: str | None

class LatestImportRunResponse(BaseModel):
    import_result: ImportRunResult | None = Field(alias="import")