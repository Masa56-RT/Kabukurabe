# schemas/scatter.py
from datetime import date

from pydantic import BaseModel

class ScatterItem(BaseModel):
    companyId: int
    code: str
    companyName: str
    profitabilityScore: float
    growthScore: float
    safetyScore:float 
    valuationScore: float
    industryType: str

class ScatterResponse(BaseModel):
    asOfDate: date | None
    items: list[ScatterItem]