import os

import psycopg
from fastapi import APIRouter, Query, HTTPException, Depends
from schemas.comparison import CompareResponse
from dependencies.auth import get_current_user

router = APIRouter()

@router.get(
    "/api/v1/comparison",
    response_model=CompareResponse,
    dependencies=[Depends(get_current_user)]
    )
def get_comparison(codes: list[str] = Query(default=[])):
    database_url = os.environ["DATABASE_URL"]

    if len(codes) == 0:
        raise HTTPException(
            status_code=400,
            detail="比較する会社が選択されていません。",
        )

    if len(codes) > 3:
        raise HTTPException(
            status_code=400,
            detail="比較する会社は3件までです。"
        )

    if len(codes) != len(set(codes)):
        raise HTTPException(
            status_code=400,
            detail="同じ会社が選択されています。"
        )

    # 実データへ移行するときに、有効な証券コードのバリデーションを入れる

    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT c.id, c.code, c.company_name,
                s.total_score, s.profitability_score, s.growth_score, s.safety_score, s.valuation_score,
                m.market_cap, m.as_of_date FROM scores AS s
                INNER JOIN companies AS c ON s.company_id = c.id
                INNER JOIN market_data AS m ON s.company_id = m.company_id
                WHERE c.code = ANY(%s);
            """, (codes,))
            rows = cur.fetchall()

            rows_by_code = {row[1]: row for row in rows}

            missing_codes = [
                code for code in codes
                if code not in rows_by_code
            ]

            if missing_codes:
                raise HTTPException(
                    status_code=400,
                    detail={
                        "message": "データを取得できないコードが含まれています。",
                        "codes": missing_codes,
                    }
                )

            rows = [rows_by_code[code] for code in codes]

    return {
        "asOfDate": rows[0][9] if rows else None,
        "companies": [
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