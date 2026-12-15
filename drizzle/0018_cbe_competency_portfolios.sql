CREATE TABLE learner_competency_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  enrollment_id uuid NOT NULL REFERENCES student_enrollments(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES school_subjects(id) ON DELETE CASCADE,
  competency_code varchar(48) NOT NULL CHECK (competency_code IN (
    'communication_collaboration',
    'critical_thinking_problem_solving',
    'creativity_imagination',
    'citizenship',
    'digital_literacy',
    'learning_to_learn',
    'self_efficacy'
  )),
  achievement_level varchar(24) NOT NULL CHECK (achievement_level IN (
    'emerging', 'developing', 'proficient', 'exceeding'
  )),
  evidence_type varchar(32) NOT NULL CHECK (evidence_type IN (
    'observation', 'project', 'practical', 'presentation', 'written_work',
    'performance', 'peer_activity', 'other'
  )),
  title varchar(180) NOT NULL,
  evidence_description text NOT NULL,
  teacher_comment text,
  next_steps text,
  publication_status varchar(16) NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published')),
  assessed_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX learner_competency_school_student_idx
  ON learner_competency_records(school_id, student_id, created_at DESC);
CREATE INDEX learner_competency_class_subject_idx
  ON learner_competency_records(class_id, subject_id, competency_code);
CREATE INDEX learner_competency_publication_idx
  ON learner_competency_records(school_id, publication_status, published_at DESC);
