-- Uwagi i zgloszenia bledow uzytkownikow. kind: note - uwagi z Profilu (jedna otwarta na konto, do edycji),
-- ui/audio/typo/other - zgloszenie z zadania; context - miejsce zgloszenia zebrane przez frontend (obiekt JSON).
CREATE TABLE feedback (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    kind       VARCHAR(10)  NOT NULL CHECK (kind IN ('note', 'ui', 'audio', 'typo', 'other')),
    text       VARCHAR(400) NOT NULL DEFAULT '',
    context    TEXT         NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    done_at    TIMESTAMPTZ
);

CREATE UNIQUE INDEX feedback_open_note ON feedback (user_id) WHERE kind = 'note' AND done_at IS NULL;
CREATE INDEX feedback_by_user ON feedback (user_id);
