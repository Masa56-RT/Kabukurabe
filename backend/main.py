import os

import psycopg
from fastapi import FastAPI
from typing import Literal

from routers.rankings import router as rankings_router
from routers.scatter import router as scatter_router
from routers.comparison import router as comparison_router
from routers.financials import router as financials_router
from routers.users import router as users_router
from routers.auth import router as auth_router

app = FastAPI()
app.include_router(rankings_router)
app.include_router(scatter_router)
app.include_router(comparison_router)
app.include_router(financials_router)
app.include_router(users_router)
app.include_router(auth_router)


@app.get("/api/hello")
def hello():
    return {"message": "Hello from FastAPI"}

@app.get("/api/companies")
def get_companies():
    database_url = os.environ["DATABASE_URL"]

    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT id, code, company_name
                FROM companies
                ORDER BY id
            """)
            rows = cur.fetchall()

    return {
        "companies": [
            {
                "id": row[0],
                "code": row[1],
                "companyName": row[2],
            }
            for row in rows
        ]
    }  

@app.get("/api/db-ssl-check")
def db_ssl_check():
    database_url = os.environ["DATABASE_URL"]

    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT ssl, version, cipher
                FROM pg_stat_ssl
                WHERE pid = pg_backend_pid()
            """)
            row = cur.fetchone()

    return {
        "ssl": row[0],
        "version": row[1],
        "cipher": row[2],
    }