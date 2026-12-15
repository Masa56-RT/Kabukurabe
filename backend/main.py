from fastapi import FastAPI

from routers.rankings import router as rankings_router
from routers.scatter import router as scatter_router
from routers.comparison import router as comparison_router
from routers.financials import router as financials_router
from routers.users import router as users_router
from routers.auth import router as auth_router
from routers.imports import router as imports_router

app = FastAPI()
app.include_router(rankings_router)
app.include_router(scatter_router)
app.include_router(comparison_router)
app.include_router(financials_router)
app.include_router(users_router)
app.include_router(auth_router)
app.include_router(imports_router)
