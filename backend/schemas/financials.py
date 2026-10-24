# schemas/financials.py

from pydantic import BaseModel

class CompaniesSearchItem(BaseModel):
    code: str
    companyName: str

class CompaniesSearchResponse(BaseModel):
    count: int
    hasMore: bool
    companies: list[CompaniesSearchItem]