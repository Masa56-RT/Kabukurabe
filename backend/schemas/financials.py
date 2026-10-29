# schemas/financials.py

from pydantic import BaseModel
from datetime import date

class CompaniesSearchItem(BaseModel):
    code: str
    companyName: str

class CompaniesSearchResponse(BaseModel):
    count: int
    hasMore: bool
    companies: list[CompaniesSearchItem]

class CompanyFinancialsResponse(BaseModel):
    companyId: int
    fiscalYear: int
    fiscalYearEndDate: date
    code: str
    companyName: str
    industryType: str
    marketCap: int | None
    roe: float
    operatingMargin: float
    revenue: int
    revenueGrowthRate: float | None
    operatingProfit:int
    operatingProfitGrowthRate: float | None
    equityRatio: float
    per: float | None
    pbr: float | None
    asOfDate: date | None
    closePrice: float | None
    availableFiscalYears: list[int]


