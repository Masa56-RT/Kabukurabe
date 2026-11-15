CREATE TABLE public.users (
    id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cognito_sub TEXT NOT NULL UNIQUE,
    user_name VARCHAR(30) NOT NULL,
    role VARCHAR(10) NOT NULL CHECK (role IN ('admin', 'general')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by INT REFERENCES public.users(id)
);

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;