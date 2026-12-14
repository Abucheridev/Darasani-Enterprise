CREATE TABLE IF NOT EXISTS timetable_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES school_subjects(id) ON DELETE CASCADE,
  teacher_profile_id uuid REFERENCES staff_profiles(id) ON DELETE SET NULL,
  weekday integer NOT NULL CHECK (weekday BETWEEN 1 AND 5),
  start_time varchar(5) NOT NULL,
  end_time varchar(5) NOT NULL,
  room varchar(80),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT timetable_entries_time_chk CHECK (start_time < end_time)
);
CREATE INDEX IF NOT EXISTS timetable_entries_school_day_idx ON timetable_entries(school_id, weekday, start_time);
CREATE INDEX IF NOT EXISTS timetable_entries_class_idx ON timetable_entries(class_id, weekday);
CREATE INDEX IF NOT EXISTS timetable_entries_teacher_idx ON timetable_entries(teacher_profile_id, weekday);
