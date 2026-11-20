import os

from fastapi import APIRouter, HTTPException, Query, Depends
from schemas.financials import CompaniesSearchResponse, CompanyFinancialsResponse
import psycopg
from dependencies.auth import get_current_user

router = APIRouter()

@router.get(
    "/api/v1/companies", 
    response_model=CompaniesSearchResponse,
    dependencies=[Depends(get_current_user)]
)
def get_search_companies(
    query: str = Query(min_length=1, max_length=20)
    ):
    database_url = os.environ["DATABASE_URL"]

    keyword = query.strip()
    if keyword == "":
        raise HTTPException(
            status_code = 400,
            detail="検索する会社の名前やコードを入力してください。"
        )

    escaped_keyword = (
        keyword
        .replace("!", "!!")
        .replace("%", "!%")
        .replace("_", "!_")
    )

    insert_keyword = f"%{escaped_keyword}%"

    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT c.id, c.code, c.company_name FROM companies AS c
                WHERE EXISTS (SELECT 1 FROM financial_data AS f WHERE f.company_id = c.id)
                AND (c.company_name ILIKE %s ESCAPE '!' OR c.code ILIKE %s ESCAPE '!') ORDER BY c.code ASC LIMIT %s;
            """, (insert_keyword, insert_keyword, 51))
            rows = cur.fetchall()

            has_more = len(rows) > 50
            items = rows[:50]
            count = len(items)

    return {
        "count": count,
        "hasMore": has_more,
        "companies": [
            {
                "code": row[1],
                "companyName": row[2]
            }
            for row in items
        ]
    }

@router.get(
    "/api/v1/companies/{code}/financials", 
    response_model=CompanyFinancialsResponse,
    dependencies=[Depends(get_current_user)]
)
def get_company_financials(code: str,
                           fiscal_year: int | None = Query(default=None, ge=1000, le=9999)):
    database_url = os.environ["DATABASE_URL"]

    # 証券コードの形式検証は実データ移行時に追加

    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT c.id, f.fiscal_year, f.fiscal_year_end_date, c.code, c.company_name, c.industry_type,
                m.market_cap, f.roe, f.operating_margin, f.revenue, f.revenue_growth_rate, f.operating_profit,
                f.operating_profit_growth_rate, f.equity_ratio, m.per, m.pbr, m.as_of_date, m.close_price,
                (SELECT MAX(f2.fiscal_year) FROM financial_data AS f2 WHERE f2.company_id = c.id) AS latest_fiscal_year
                FROM financial_data AS f INNER JOIN companies AS c ON c.id = f.company_id 
                LEFT JOIN market_data AS m ON m.company_id = f.company_id WHERE c.code = %s 
                AND f.fiscal_year = COALESCE(%s, f.fiscal_year) ORDER BY f.fiscal_year DESC LIMIT 1;
            """, (code, fiscal_year))
            row = cur.fetchone()

            if row is None:
                raise HTTPException(
                    status_code = 404,
                    detail="指定された企業・年度の財務データが見つかりません。"
                )
            
            is_latest = row[1] == row[18]

            cur.execute("""
                SELECT fiscal_year FROM financial_data WHERE company_id = %s ORDER BY fiscal_year DESC;
            """, (row[0],))
            rows = cur.fetchall()


    return {
        "companyId": row[0],
        "fiscalYear": row[1],
        "fiscalYearEndDate": row[2],
        "code": row[3],
        "companyName": row[4],
        "industryType": row[5],
        "marketCap": row[6],
        "roe": row[7],
        "operatingMargin": row[8],
        "revenue": row[9],
        "revenueGrowthRate": row[10],
        "operatingProfit":row[11],
        "operatingProfitGrowthRate": row[12],
        "equityRatio": row[13],
        "per": row[14] if is_latest else None,
        "pbr": row[15] if is_latest else None,
        "asOfDate": row[16],
        "closePrice": row[17],
        "availableFiscalYears": [row[0] for row in rows]
    }