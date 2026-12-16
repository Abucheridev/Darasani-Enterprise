-- Learner Health & Welfare: confidential records are separated by sensitivity.
CREATE TABLE learner_health_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  allergies text,
  medical_conditions text,
  prescribed_medication text,
  emergency_instructions text,
  accessibility_support text,
  emergency_contact_name varchar(160),
  emergency_contact_phone varchar(32),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, student_id),
  CHECK (length(trim(coalesce(emergency_contact_phone, ''))) <= 32)
);
CREATE INDEX learner_health_profiles_school_student_idx ON learner_health_profiles(school_id, student_id);

CREATE TABLE learner_health_incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  incident_type varchar(32) NOT NULL CHECK (incident_type IN ('injury','illness','emergency','other')),
  occurred_at timestamptz NOT NULL,
  location varchar(160),
  description text NOT NULL,
  action_taken text NOT NULL,
  parent_notified boolean NOT NULL DEFAULT false,
  referred_for_care boolean NOT NULL DEFAULT false,
  recorded_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX learner_health_incidents_school_student_date_idx ON learner_health_incidents(school_id, student_id, occurred_at DESC);

-- Counselling and safeguarding notes are kept in a separate, more restricted store.
CREATE TABLE learner_welfare_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  case_type varchar(32) NOT NULL CHECK (case_type IN ('counselling','safeguarding','wellbeing','attendance_support','other')),
  status varchar(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','referred','closed')),
  concern_summary varchar(500) NOT NULL,
  confidential_notes text,
  follow_up_due date,
  assigned_to uuid REFERENCES users(id) ON DELETE SET NULL,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX learner_welfare_cases_school_status_idx ON learner_welfare_cases(school_id, status, follow_up_due);

CREATE TABLE learner_sensitive_access_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  actor_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  student_id uuid REFERENCES students(id) ON DELETE SET NULL,
  record_type varchar(32) NOT NULL CHECK (record_type IN ('health_profile','health_incident','welfare_case')),
  record_id uuid,
  action varchar(24) NOT NULL CHECK (action IN ('view','create','update','export')),
  reason varchar(240),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX learner_sensitive_access_log_school_date_idx ON learner_sensitive_access_log(school_id, created_at DESC);
