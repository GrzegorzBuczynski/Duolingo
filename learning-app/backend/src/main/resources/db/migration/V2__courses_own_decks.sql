-- Kurs "flashcards" zniknal - talie naleza teraz do kursu "english".
UPDATE users SET last_course_id = 'english' WHERE last_course_id = 'flashcards';
