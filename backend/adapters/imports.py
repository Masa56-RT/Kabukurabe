import json
from decimal import Decimal
from datetime import date

from pydantic import (
    AwareDatetime,
    BaseModel, 
    ConfigDict, 
    Field, 
    field_validator,
)
from schemas.imports import ImportCompany, ImportFinancial, ImportMarketData
from constants.industries import INDUSTRY_TYPES


class CompanyRecord(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    sec_code: str = Field(min_length=1, max_length=5)
    company_name: str = Field(min_length=1, max_length=255)
    industry: str = Field(min_length=1, max_length=30)


    @field_validator("industry")
    @classmethod
    def validate_industry(cls, value:str) -> str:
        if value not in INDUSTRY_TYPES:
            raise ValueError(f"未対応の業種です: {value}")
        
        return value


class CompaniesFile(BaseModel):
    data: list[CompanyRecord] = Field(min_length=1)

    @field_validator("data")
    @classmethod
    def validate_unique_codes(
        cls,
        records: list[CompanyRecord]
    ) -> list[CompanyRecord]:
        seen_codes: set[str] = set()

        for record in records:
            if record.sec_code in seen_codes:
                raise ValueError(f"証券コードが重複しています: {record.sec_code}")

            seen_codes.add(record.sec_code)

        return records


class FinancialRecord(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    sec_code: str = Field(min_length=1, max_length=5)
    fiscal_year: int = Field(ge=1000, le=9999)
    fiscal_year_end_date: date
    disclosed_at: AwareDatetime
    revenue: int
    operating_income: int
    revenue_growth_rate: Decimal | None
    operating_income_growth_rate:Decimal | None
    roe: Decimal
    operating_margin: Decimal
    equity_ratio: Decimal


class FinancialsFile(BaseModel):
    data: list[FinancialRecord] = Field(min_length=1)

    @field_validator("data")
    @classmethod
    def validate_unique_financials(
        cls,
        records: list[FinancialRecord]
    ) -> list[FinancialRecord]:
        seen_keys: set[tuple[str, int]] = set()

        for record in records:
            key = (record.sec_code, record.fiscal_year)

            if key in seen_keys:
                raise ValueError(f"財務データが重複しています: {key[0]}・{key[1]}年度")

            seen_keys.add(key)

        return records

class MarketRecord(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    sec_code: str = Field(min_length=1, max_length=5)
    as_of_date: date
    close_price: Decimal
    market_cap: int
    per: Decimal | None
    pbr: Decimal | None


class MarketDataFile(BaseModel):
    data: list[MarketRecord] = Field(min_length=1)

    @field_validator("data")
    @classmethod
    def validate_unique_market(
        cls,
        records: list[MarketRecord]
    ) -> list[MarketRecord]:
        seen_keys: set[str] = set()

        for record in records:
            key = record.sec_code

            if key in seen_keys:
                raise ValueError(f"市場データが重複しています: {key}")

            seen_keys.add(key)

        return records

    @field_validator("data")
    @classmethod
    def validate_same_as_of_date(
        cls,
        records: list[MarketRecord], 
    ) -> list[MarketRecord]:
        expected_date = records[0].as_of_date

        for record in records:
            if record.as_of_date != expected_date:
                raise ValueError("市場データの基準日が揃っていません。")

        return records
    

def parse_companies(content: bytes) -> list[ImportCompany]:
    raw_data = json.loads(content, parse_float=Decimal)
    companies_file = CompaniesFile.model_validate(raw_data)

    return [
        ImportCompany(
            code=record.sec_code,
            company_name=record.company_name,
            industry_type=record.industry,
        )
        for record in companies_file.data
    ]


def parse_financials(content: bytes) -> list[ImportFinancial]:
    raw_data = json.loads(content, parse_float=Decimal)
    financials_file = FinancialsFile.model_validate(raw_data)

    return [
        ImportFinancial(
            code=record.sec_code,
            fiscal_year=record.fiscal_year,
            fiscal_year_end_date=record.fiscal_year_end_date,
            disclosed_at=record.disclosed_at,
            revenue=record.revenue,
            operating_profit=record.operating_income,
            revenue_growth_rate=record.revenue_growth_rate,
            operating_profit_growth_rate=record.operating_income_growth_rate,
            roe=record.roe,
            operating_margin=record.operating_margin,
            equity_ratio=record.equity_ratio,
        )
        for record in financials_file.data
    ]


def parse_market_data(content: bytes) -> list[ImportMarketData]:
    raw_data = json.loads(content, parse_float=Decimal)
    market_data_file = MarketDataFile.model_validate(raw_data)

    return [
        ImportMarketData(
            code=record.sec_code,
            as_of_date=record.as_of_date,
            close_price=record.close_price,
            market_cap=record.market_cap,
            per=record.per,
            pbr=record.pbr,
        )
        for record in market_data_file.data
    ]