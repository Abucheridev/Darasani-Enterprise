-- Unified, role-scoped school invitations and learner portal identity.
ALTER TABLE students ADD COLUMN IF NOT EXISTS email varchar(320);
ALTER TABLE students ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS students_user_idx ON students(user_id);

CREATE TABLE IF NOT EXISTS school_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  person_type varchar(16) NOT NULL CHECK (person_type IN ('student','staff','guardian')),
  person_id uuid NOT NULL,
  role membership_role NOT NULL CHECK (role IN ('student','teacher','parent')),
  email varchar(320) NOT NULL,
  token_hash varchar(64) NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS school_invitations_school_person_idx ON school_invitations(school_id, person_type, person_id);
CREATE INDEX IF NOT EXISTS school_invitations_email_idx ON school_invitations(email);
