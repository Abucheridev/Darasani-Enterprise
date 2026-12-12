-- Student portal credentials use school-issued usernames; no student email is required.
ALTER TABLE students ADD COLUMN IF NOT EXISTS username varchar(32);
ALTER TABLE school_invitations ALTER COLUMN email DROP NOT NULL;
ALTER TABLE school_invitations ADD COLUMN IF NOT EXISTS username varchar(32);
UPDATE students s
SET username = left(COALESCE(NULLIF(lower(regexp_replace(sc.slug, '[^a-z0-9]', '', 'g')), ''), 'school'), 8)
  || '.' || left(COALESCE(NULLIF(lower(regexp_replace(s.admission_number, '[^a-z0-9]', '', 'g')), ''), 'learner'), 12)
  || '.' || left(replace(s.id::text, '-', ''), 8)
FROM schools sc WHERE sc.id = s.school_id AND s.username IS NULL;
UPDATE school_invitations si
SET username = s.username
FROM students s
WHERE si.person_type = 'student' AND si.person_id = s.id AND si.username IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS students_username_uidx ON students(username);
CREATE INDEX IF NOT EXISTS school_invitations_username_idx ON school_invitations(username);
