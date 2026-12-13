-- Postep karty wspolny dla calego kursu (kolektor i jego podgrupy to te same karty).
-- Tozsamosc stanu: (user, course, card). deck_id zostaje jako talia, w ktorej karte ostatnio pokazano
-- (przebiegi sa liczone osobno dla kazdej talii).
ALTER TABLE flashcard_state ADD COLUMN course_id varchar(255);

-- Talie z plikow deck_* naleza do kursu english; talie slownictwa maja ID "<kurs>-<zestaw>-<kategoria>".
UPDATE flashcard_state
SET course_id = CASE WHEN deck_id LIKE 'deck\_%' THEN 'english' ELSE split_part(deck_id, '-', 1) END;

ALTER TABLE flashcard_state ALTER COLUMN course_id SET NOT NULL;
-- Stare (user, deck, card): nazwa zalezy od tego, czy tabele utworzyl Hibernate, czy V1 - usuwamy po definicji.
DO $$
DECLARE
    c text;
BEGIN
    FOR c IN SELECT conname FROM pg_constraint
             WHERE conrelid = 'flashcard_state'::regclass AND contype = 'u' LOOP
        EXECUTE format('ALTER TABLE flashcard_state DROP CONSTRAINT %I', c);
    END LOOP;
END $$;
ALTER TABLE flashcard_state ADD CONSTRAINT uk_flashcard_state_user_course_card UNIQUE (user_id, course_id, card_id);
