-- Jednorazowe kody zaproszen: nowe konto tylko z waznym kodem (poza pierwszym kontem czystej instalacji).
-- Kod w jawnej postaci widzi tylko wlasciciel przy tworzeniu; w bazie SHA-256 i pierwsze 4 znaki (hint).
CREATE TABLE invite_codes (
    id         BIGSERIAL PRIMARY KEY,
    code_hash  CHAR(64)     NOT NULL UNIQUE,
    hint       VARCHAR(4)   NOT NULL,
    note       VARCHAR(100),
    created_by BIGINT       REFERENCES users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ,
    used_by    BIGINT       REFERENCES users (id) ON DELETE SET NULL,
    used_at    TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ
);

-- Ustawienia aplikacji zmieniane przez wlasciciela w trakcie dzialania (np. invite_required = true/false).
CREATE TABLE app_settings (
    key        VARCHAR(64)  PRIMARY KEY,
    value      VARCHAR(255) NOT NULL,
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
