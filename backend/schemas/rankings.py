# schemas/rankings.py
from datetime import date

from pydantic import BaseModel


class RankingItem(BaseModel):
    companyId: int
    code: str
    companyName: str
    totalScore: float
    profitabilityScore: float
    growthScore: float
    safetyScore: float
    valuationScore: float
    marketCap: int


class RankingResponse(BaseModel):
    asOfDate: date | None
    page: int
    pageSize: int
    totalItems: int
    totalPages: int
    items: list[RankingItem]