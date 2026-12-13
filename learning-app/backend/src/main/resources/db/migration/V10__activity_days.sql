-- Aktywnosc w danym dniu (czas polski): ukonczone lekcje/opowiesci/sluchania i liczba odpowiedzi na kartach.
-- Pasmo nauki i zamrozenia sa z tego wyliczane (gamification/StreakCalculator), nie zapisywane.
CREATE TABLE activity_days (
    user_id BIGINT  NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    day     DATE    NOT NULL,
    lessons INTEGER NOT NULL DEFAULT 0,
    cards   INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day)
);

-- Dni sprzed tej tabeli: z dat ostatnich powtorek kart (lekcje nie mialy daty).
INSERT INTO activity_days (user_id, day, cards)
SELECT user_id, (last_reviewed_at AT TIME ZONE 'Europe/Warsaw')::date, count(*)
FROM flashcard_state
WHERE last_reviewed_at IS NOT NULL
GROUP BY 1, 2;
