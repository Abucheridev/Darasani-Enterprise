-- Student assignment submissions and uploaded work.
CREATE TABLE "assessment_submissions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "assessment_id" uuid NOT NULL REFERENCES "assessments"("id") ON DELETE CASCADE,
  "student_id" uuid NOT NULL REFERENCES "students"("id") ON DELETE CASCADE,
  "enrollment_id" uuid NOT NULL REFERENCES "student_enrollments"("id") ON DELETE CASCADE,
  "answer_text" text,
  "status" varchar(24) NOT NULL DEFAULT 'submitted' CHECK ("status" IN ('submitted','late','returned','marked')),
  "submitted_at" timestamptz NOT NULL DEFAULT now(),
  "review_note" varchar(1500),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "assessment_submissions_assessment_student_uidx" UNIQUE ("assessment_id","student_id")
);
CREATE INDEX "assessment_submissions_school_assessment_idx" ON "assessment_submissions" ("school_id","assessment_id","submitted_at");
CREATE TABLE "assessment_submission_files" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "submission_id" uuid NOT NULL REFERENCES "assessment_submissions"("id") ON DELETE CASCADE,
  "file_name" varchar(255) NOT NULL,
  "content_type" varchar(120) NOT NULL,
  "file_size" integer NOT NULL CHECK ("file_size" BETWEEN 1 AND 3145728),
  "file_data_base64" text NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX "assessment_submission_files_submission_idx" ON "assessment_submission_files" ("submission_id","created_at");
