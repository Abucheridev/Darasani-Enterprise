CREATE TABLE IF NOT EXISTS school_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title varchar(180) NOT NULL,
  body text NOT NULL,
  audience varchar(16) NOT NULL CHECK (audience IN ('all', 'role', 'class')),
  target_role varchar(20),
  target_class_id uuid REFERENCES classes(id) ON DELETE SET NULL,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  published_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT school_announcements_audience_chk CHECK (
    (audience = 'all' AND target_role IS NULL AND target_class_id IS NULL) OR
    (audience = 'role' AND target_role IN ('school_admin', 'teacher', 'student', 'parent') AND target_class_id IS NULL) OR
    (audience = 'class' AND target_role IS NULL AND target_class_id IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS school_announcements_school_published_idx
  ON school_announcements(school_id, published_at DESC);

CREATE TABLE IF NOT EXISTS school_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  announcement_id uuid REFERENCES school_announcements(id) ON DELETE CASCADE,
  category varchar(32) NOT NULL DEFAULT 'announcement',
  title varchar(180) NOT NULL,
  body text NOT NULL,
  link varchar(300),
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS school_notifications_announcement_user_uidx
  ON school_notifications(announcement_id, user_id);
CREATE INDEX IF NOT EXISTS school_notifications_user_inbox_idx
  ON school_notifications(user_id, school_id, created_at DESC);
CREATE INDEX IF NOT EXISTS school_notifications_school_announcement_idx
  ON school_notifications(school_id, announcement_id);
