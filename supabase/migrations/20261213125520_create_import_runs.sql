CREATE TABLE public.import_runs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    imported_by INT NOT NULL REFERENCES public.users(id),
    started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ,
    status VARCHAR(10) NOT NULL DEFAULT 'running'
        CHECK (status IN ('running', 'succeeded', 'failed')),
    as_of_date DATE,
    file_results JSONB NOT NULL DEFAULT '{}'::jsonb,
    error_message TEXT
);

ALTER TABLE public.import_runs ENABLE ROW LEVEL SECURITY;