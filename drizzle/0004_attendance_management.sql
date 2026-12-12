-- Darasani Enterprise: daily learner attendance.
CREATE TYPE "attendance_status" AS ENUM ('present', 'absent', 'late', 'excused');
CREATE TABLE "student_attendance" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "student_id" uuid NOT NULL REFERENCES "students"("id") ON DELETE CASCADE,
  "enrollment_id" uuid NOT NULL REFERENCES "student_enrollments"("id") ON DELETE CASCADE,
  "class_id" uuid NOT NULL REFERENCES "classes"("id") ON DELETE CASCADE,
  "attendance_date" date NOT NULL,
  "status" "attendance_status" NOT NULL,
  "note" varchar(500),
  "marked_by" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX "student_attendance_student_date_uidx" ON "student_attendance" ("student_id", "attendance_date");
CREATE INDEX "student_attendance_school_date_idx" ON "student_attendance" ("school_id", "attendance_date");
CREATE INDEX "student_attendance_class_date_idx" ON "student_attendance" ("class_id", "attendance_date");
