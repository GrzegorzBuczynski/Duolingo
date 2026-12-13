-- Ustawienia aplikacji i przypiete talie na koncie (dotad tylko w przegladarce): jeden dokument JSON na uzytkownika.
CREATE TABLE user_preferences (
    user_id    BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    data       TEXT        NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
