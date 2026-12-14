-- Ocena zgloszen bledow: outcome fixed (poprawione) / rejected (niesluszne) przy done_at; na niej opiera sie zaufanie konta.
-- target - czego dotyczy zgloszenie (np. plik nagrania slowa): to samo konto nie zglasza dwa razy tego samego.
ALTER TABLE feedback ADD COLUMN outcome VARCHAR(10) CHECK (outcome IN ('fixed', 'rejected'));
ALTER TABLE feedback ADD COLUMN target VARCHAR(200);

UPDATE feedback SET outcome = 'fixed' WHERE done_at IS NOT NULL AND kind <> 'note';

CREATE UNIQUE INDEX feedback_open_target ON feedback (user_id, kind, target) WHERE done_at IS NULL AND target IS NOT NULL;
CREATE INDEX feedback_open_reports ON feedback (created_at) WHERE done_at IS NULL AND kind <> 'note';

-- Zaufanie konta: low - wiecej odrzuconych niz poprawionych; high - zglasza celnie. Jedyna definicja reguly
-- (czytaja ja limity w FeedbackService i narzedzie napraw tools/reports.js).
CREATE VIEW feedback_trust AS
SELECT user_id,
       CASE WHEN count(*) FILTER (WHERE outcome = 'rejected') >= 3
                 AND count(*) FILTER (WHERE outcome = 'rejected') > count(*) FILTER (WHERE outcome = 'fixed') THEN 'low'
            WHEN count(*) FILTER (WHERE outcome = 'fixed') >= 3
                 AND count(*) FILTER (WHERE outcome = 'fixed') >= 2 * count(*) FILTER (WHERE outcome = 'rejected') THEN 'high'
            ELSE 'normal' END AS level
FROM feedback
WHERE kind <> 'note'
GROUP BY user_id;
