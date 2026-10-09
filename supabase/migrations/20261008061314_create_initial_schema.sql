CREATE TABLE companies (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    company_name VARCHAR(255) NOT NULL,
    code VARCHAR(5) UNIQUE NOT NULL,
    industry_type VARCHAR(30) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_industry_type CHECK (
        industry_type IN (
            '水産・農林業',
            '鉱業',
            '建設業',
            '食料品',
            '繊維製品',
            'パルプ・紙',
            '化学',
            '医薬品',
            '石油・石炭製品',
            'ゴム製品',
            'ガラス・土石製品',
            '鉄鋼',
            '非鉄金属',
            '金属製品',
            '機械',
            '電気機器',
            '輸送用機器',
            '精密機器',
            'その他製品',
            '電気・ガス業',
            '陸運業',
            '海運業',
            '空運業',
            '倉庫・運輸関連業',
            '情報・通信業',
            '卸売業',
            '小売業',
            '銀行業',
            '証券、商品先物取引業',
            '保険業',
            'その他金融業',
            '不動産業',
            'サービス業'
        )
    )
);

CREATE TABLE financial_data (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    company_id BIGINT NOT NULL REFERENCES companies(id),
    revenue BIGINT NOT NULL,
    operating_profit BIGINT NOT NULL,
    revenue_growth_rate NUMERIC(10,4),
    operating_profit_growth_rate NUMERIC(10,4),
    roe NUMERIC(10,4) NOT NULL,
    operating_margin NUMERIC(10,4) NOT NULL,
    equity_ratio NUMERIC(10,4) NOT NULL,
    fiscal_year INT NOT NULL,
    fiscal_year_end_date DATE NOT NULL,
    disclosed_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (company_id, fiscal_year)
);

CREATE TABLE market_data (
    company_id BIGINT PRIMARY KEY REFERENCES companies(id),
    as_of_date DATE NOT NULL,
    close_price NUMERIC(12,2) NOT NULL,
    market_cap BIGINT NOT NULL,
    per NUMERIC(10,2),
    pbr NUMERIC(10,2)
);

CREATE TABLE scores (
    company_id BIGINT PRIMARY KEY REFERENCES companies(id),
    profitability_score NUMERIC(5,2) NOT NULL,
    growth_score NUMERIC(5,2) NOT NULL,
    safety_score NUMERIC(5,2) NOT NULL,
    valuation_score NUMERIC(5,2) NOT NULL,
    total_score NUMERIC(5,2) NOT NULL,
    calculated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT chk_scores_range CHECK (
        profitability_score BETWEEN 0 AND 100 AND
        growth_score BETWEEN 0 AND 100 AND
        safety_score BETWEEN 0 AND 100 AND
        valuation_score BETWEEN 0 AND 100 AND
        total_score BETWEEN 0 AND 100
    )
);

CREATE INDEX idx_scores_profitability_score
    ON scores (profitability_score DESC, company_id ASC);

CREATE INDEX idx_scores_growth_score
    ON scores (growth_score DESC, company_id ASC);

CREATE INDEX idx_scores_safety_score
    ON scores (safety_score DESC, company_id ASC);

CREATE INDEX idx_scores_valuation_score
    ON scores (valuation_score DESC, company_id ASC);

CREATE INDEX idx_scores_total_score
    ON scores (total_score DESC, company_id ASC);