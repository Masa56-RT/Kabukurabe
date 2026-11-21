import os

import psycopg
from fastapi import APIRouter, Depends
from schemas.scatter import ScatterResponse
from dependencies.auth import get_current_user

router = APIRouter()

@router.get(
    "/api/v1/scatter", 
    response_model=ScatterResponse,
    dependencies=[Depends(get_current_user)]
)
def get_scatter():
    database_url = os.environ["DATABASE_URL"]

    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT c.id, c.code, c.company_name, 
                s.profitability_score, s.growth_score, s.safety_score, s.valuation_score, c.industry_type, 
                m.as_of_date FROM scores as s 
                INNER JOIN companies as c ON s.company_id = c.id 
                INNER JOIN market_data as m ON s.company_id = m.company_id;
            """)
            rows = cur.fetchall()

    return {
        "asOfDate": rows[0][8] if rows else None,
        "items": [
            {
                "companyId": row[0],
                "code": row[1],
                "companyName": row[2],
                "profitabilityScore": row[3],
                "growthScore": row[4],
                "safetyScore": row[5],
                "valuationScore": row[6],
                "industryType": row[7]
            }
            for row in rows
        ]
    }