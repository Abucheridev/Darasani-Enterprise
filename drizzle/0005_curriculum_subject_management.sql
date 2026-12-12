-- Darasani Enterprise: school learning areas and class subject allocation.
CREATE TABLE "school_subjects" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "grade_level_id" uuid NOT NULL REFERENCES "school_grade_levels"("id") ON DELETE CASCADE,
  "name" varchar(120) NOT NULL,
  "category" varchar(24) NOT NULL DEFAULT 'core',
  "pathway" varchar(40),
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "school_subjects_category_chk" CHECK ("category" IN ('core', 'optional', 'elective'))
);
CREATE UNIQUE INDEX "school_subjects_school_grade_name_uidx" ON "school_subjects" ("school_id", "grade_level_id", "name");
CREATE INDEX "school_subjects_school_grade_idx" ON "school_subjects" ("school_id", "grade_level_id");

CREATE TABLE "class_subjects" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "class_id" uuid NOT NULL REFERENCES "classes"("id") ON DELETE CASCADE,
  "subject_id" uuid NOT NULL REFERENCES "school_subjects"("id") ON DELETE CASCADE,
  "teacher_profile_id" uuid REFERENCES "staff_profiles"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX "class_subjects_class_subject_uidx" ON "class_subjects" ("class_id", "subject_id");
CREATE INDEX "class_subjects_school_class_idx" ON "class_subjects" ("school_id", "class_id");
