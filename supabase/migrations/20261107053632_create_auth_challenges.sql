CREATE TABLE public.auth_challenges (
    id TEXT PRIMARY KEY,
    user_id INT NOT NULL REFERENCES public.users(id),
    cognito_session TEXT NOT NULL,
    cognito_username VARCHAR(128) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE public.auth_challenges ENABLE ROW LEVEL SECURITY;