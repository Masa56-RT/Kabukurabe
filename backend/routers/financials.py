import os

from fastapi import APIRouter, HTTPException, Query
from schemas.financials import CompaniesSearchResponse
import psycopg

router = APIRouter()

@router.get("/api/v1/companies", response_model=CompaniesSearchResponse)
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


