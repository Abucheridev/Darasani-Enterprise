-- Darasani Enterprise: class assessments and learner results.
CREATE TYPE "assessment_type" AS ENUM ('assignment', 'quiz', 'test', 'exam', 'project');
CREATE TYPE "assessment_status" AS ENUM ('draft', 'published', 'closed');

CREATE TABLE "assessments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "class_id" uuid NOT NULL REFERENCES "classes"("id") ON DELETE CASCADE,
  "subject_id" uuid NOT NULL REFERENCES "school_subjects"("id") ON DELETE CASCADE,
  "teacher_profile_id" uuid REFERENCES "staff_profiles"("id") ON DELETE SET NULL,
  "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE CASCADE,
  "title" varchar(180) NOT NULL,
  "description" text,
  "assessment_type" "assessment_type" NOT NULL,
  "total_marks" integer NOT NULL CHECK ("total_marks" BETWEEN 1 AND 10000),
  "due_date" date,
  "status" "assessment_status" NOT NULL DEFAULT 'draft',
  "created_by" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX "assessments_school_class_idx" ON "assessments" ("school_id", "class_id", "academic_year_id");
CREATE INDEX "assessments_school_status_idx" ON "assessments" ("school_id", "status", "created_at");

CREATE TABLE "assessment_results" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "assessment_id" uuid NOT NULL REFERENCES "assessments"("id") ON DELETE CASCADE,
  "student_id" uuid NOT NULL REFERENCES "students"("id") ON DELETE CASCADE,
  "enrollment_id" uuid NOT NULL REFERENCES "student_enrollments"("id") ON DELETE CASCADE,
  "marks_awarded" integer NOT NULL CHECK ("marks_awarded" >= 0),
  "feedback" text,
  "entered_by" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX "assessment_results_assessment_student_uidx" ON "assessment_results" ("assessment_id", "student_id");
CREATE INDEX "assessment_results_school_student_idx" ON "assessment_results" ("school_id", "student_id");
