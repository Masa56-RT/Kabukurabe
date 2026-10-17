# schemas/comparison.py
from datetime import date

from pydantic import BaseModel

class CompareItem(BaseModel):
    companyId: int
    code: str
    companyName: str
    totalScore: float
    profitabilityScore: float
    growthScore: float
    safetyScore: float
    valuationScore: float
    marketCap: int

class CompareResponse(BaseModel):
    asOfDate: date | None
    companies: list[CompareItem]