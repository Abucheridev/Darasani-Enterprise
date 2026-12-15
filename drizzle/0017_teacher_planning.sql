CREATE TYPE teacher_plan_status AS ENUM ('draft', 'planned', 'taught', 'not_taught');
CREATE TYPE scheme_of_work_status AS ENUM ('draft', 'active', 'completed');

CREATE TABLE teacher_schemes_of_work (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  teacher_profile_id uuid NOT NULL REFERENCES staff_profiles(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES school_subjects(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  term_id uuid NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
  title varchar(180) NOT NULL,
  objectives text,
  status scheme_of_work_status NOT NULL DEFAULT 'draft',
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX teacher_schemes_school_teacher_idx ON teacher_schemes_of_work(school_id, teacher_profile_id, created_at DESC);
CREATE INDEX teacher_schemes_class_subject_idx ON teacher_schemes_of_work(class_id, subject_id, term_id);

CREATE TABLE teacher_scheme_weeks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  scheme_id uuid NOT NULL REFERENCES teacher_schemes_of_work(id) ON DELETE CASCADE,
  week_number integer NOT NULL CHECK (week_number BETWEEN 1 AND 60),
  start_date date,
  end_date date,
  topic varchar(180) NOT NULL,
  subtopic varchar(180),
  learning_outcomes text,
  learning_activities text,
  resources text,
  assessment_methods text,
  remarks text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (scheme_id, week_number),
  CHECK (start_date IS NULL OR end_date IS NULL OR end_date >= start_date)
);
CREATE INDEX teacher_scheme_weeks_school_scheme_idx ON teacher_scheme_weeks(school_id, scheme_id, week_number);

CREATE TABLE teacher_lesson_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  teacher_profile_id uuid NOT NULL REFERENCES staff_profiles(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES school_subjects(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  scheme_week_id uuid REFERENCES teacher_scheme_weeks(id) ON DELETE SET NULL,
  lesson_date date NOT NULL,
  title varchar(180) NOT NULL,
  topic varchar(180) NOT NULL,
  specific_learning_outcomes text,
  learning_experiences text,
  resources text,
  assessment_methods text,
  reflection text,
  status teacher_plan_status NOT NULL DEFAULT 'planned',
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX teacher_lessons_school_teacher_date_idx ON teacher_lesson_plans(school_id, teacher_profile_id, lesson_date DESC);
CREATE INDEX teacher_lessons_class_date_idx ON teacher_lesson_plans(class_id, lesson_date);
