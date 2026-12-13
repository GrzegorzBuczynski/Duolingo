-- Osobne sciezki postepu: CARDS (fiszki i pary - wspolne kontenery) i TYPE (wpisywanie - wlasne kontenery
-- i przebiegi). Dotychczasowy postep to CARDS.
ALTER TABLE flashcard_state ADD COLUMN track varchar(16) NOT NULL DEFAULT 'CARDS';
ALTER TABLE deck_progress ADD COLUMN track varchar(16) NOT NULL DEFAULT 'CARDS';

-- Unikalnosc z dodanym track; stare ograniczenia usuwane po definicji (nazwy zaleza od historii bazy).
DO $$
DECLARE
    r record;
BEGIN
    FOR r IN SELECT conrelid::regclass::text AS tbl, conname FROM pg_constraint
             WHERE conrelid IN ('flashcard_state'::regclass, 'deck_progress'::regclass) AND contype = 'u' LOOP
        EXECUTE format('ALTER TABLE %I DROP CONSTRAINT %I', r.tbl, r.conname);
    END LOOP;
END $$;

ALTER TABLE flashcard_state
    ADD CONSTRAINT uk_flashcard_state_user_course_track_card UNIQUE (user_id, course_id, track, card_id);
ALTER TABLE deck_progress
    ADD CONSTRAINT uk_deck_progress_user_deck_track UNIQUE (user_id, deck_id, track);
