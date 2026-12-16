CREATE TABLE learning_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES school_subjects(id) ON DELETE CASCADE,
  teacher_profile_id uuid NOT NULL REFERENCES staff_profiles(id) ON DELETE RESTRICT,
  title varchar(180) NOT NULL,
  description text,
  resource_type varchar(24) NOT NULL DEFAULT 'note'
    CHECK (resource_type IN ('note', 'link', 'document', 'video', 'revision')),
  content text,
  resource_url varchar(2048),
  publication_status varchar(16) NOT NULL DEFAULT 'draft'
    CHECK (publication_status IN ('draft', 'published')),
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (length(trim(title)) > 0),
  CHECK (content IS NOT NULL OR resource_url IS NOT NULL)
);

CREATE INDEX learning_resources_class_subject_status_idx
  ON learning_resources(school_id, class_id, subject_id, publication_status);
CREATE INDEX learning_resources_teacher_created_idx
  ON learning_resources(teacher_profile_id, created_at DESC);
