-- Leitner z terminami: 4 kontenery + termin powtorki + flaga "wyrzucona z nauki".
ALTER TABLE flashcard_state ADD COLUMN due_date date;
ALTER TABLE flashcard_state ADD COLUMN introduced_on date;
ALTER TABLE flashcard_state ADD COLUMN excluded boolean NOT NULL DEFAULT false;
ALTER TABLE flashcard_state ADD COLUMN last_reviewed_at timestamp(6) with time zone;

-- Dawna lista 5 ("umiem, bez powtorek") = karta wyrzucona z nauki; zostaje w ostatnim kontenerze.
UPDATE flashcard_state SET excluded = true, box = 4 WHERE box > 4;

-- Istniejace karty: do powtorki od dzis; wprowadzone "wczoraj", zeby nie zjadaly dzisiejszego limitu nowych.
UPDATE flashcard_state SET due_date = CURRENT_DATE, introduced_on = CURRENT_DATE - 1;

ALTER TABLE flashcard_state ALTER COLUMN due_date SET NOT NULL;
ALTER TABLE flashcard_state ALTER COLUMN introduced_on SET NOT NULL;
