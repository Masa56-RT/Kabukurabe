import math
import os
from typing import Literal

import psycopg
from psycopg import sql
from fastapi import APIRouter, HTTPException, Query, Depends
from schemas.rankings import RankingResponse
from dependencies.auth import get_current_user

router = APIRouter()

@router.get(
    "/api/v1/rankings", 
    response_model=RankingResponse,
    dependencies=[Depends(get_current_user)]
)
def get_rankings(sort: Literal[
                    "total_score",
                    "profitability_score",
                    "growth_score",
                    "safety_score",
                    "valuation_score",
                ] = "total_score",
                order: Literal["asc", "desc"] = "desc",
                page: int = Query(default=1, ge=1)):
    database_url = os.environ["DATABASE_URL"]
    page_size = 20
    offset = page_size * (page - 1)
    direction = {
        "asc": sql.SQL("ASC"),
        "desc": sql.SQL("DESC"),
    }[order]

    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT COUNT(*) FROM scores;
            """)
            count = cur.fetchone()[0]

            total_pages = math.ceil(count / page_size)

            if page > max(1, total_pages):
                raise HTTPException(
                    status_code=400,
                    detail="指定されたページは存在しません。",
                )

            rows = []
            if count > 0:
                query = sql.SQL("""
                    SELECT c.id, c.code, c.company_name, 
                    s.total_score, s.profitability_score, s.growth_score, s.safety_score, s.valuation_score,
                    m.market_cap, m.as_of_date 
                    FROM scores AS s 
                    JOIN companies AS c ON c.id = s.company_id
                    JOIN market_data AS m ON m.company_id = s.company_id
                    ORDER BY {score_column} {direction}, s.company_id ASC 
                    LIMIT %s OFFSET %s;
                """).format(
                    score_column=sql.Identifier("s", sort),
                    direction=direction,
                )
                cur.execute(query, (page_size, offset))
                rows = cur.fetchall()

    return {
        "asOfDate": rows[0][9] if rows else None,
        "page": page,
        "pageSize": page_size,
        "totalItems": count,
        "totalPages": total_pages,
        "items": [
            {
                "companyId": row[0],
                "code": row[1],
                "companyName": row[2],
                "totalScore": row[3],
                "profitabilityScore": row[4],
                "growthScore": row[5],
                "safetyScore": row[6],
                "valuationScore": row[7],
                "marketCap": row[8]
            }
            for row in rows
        ]
    }
