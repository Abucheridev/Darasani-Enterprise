-- Darasani Enterprise: student, guardian, enrolment and staff records.
CREATE TYPE "student_status" AS ENUM ('active', 'transferred', 'graduated', 'withdrawn');
CREATE TYPE "enrollment_status" AS ENUM ('active', 'completed', 'withdrawn');
CREATE TYPE "staff_category" AS ENUM ('teaching', 'non_teaching');
CREATE TYPE "staff_status" AS ENUM ('active', 'on_leave', 'inactive');

CREATE TABLE "students" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "admission_number" varchar(80) NOT NULL,
  "full_name" varchar(160) NOT NULL,
  "date_of_birth" date,
  "status" "student_status" NOT NULL DEFAULT 'active',
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX "students_school_admission_uidx" ON "students" ("school_id", "admission_number");
CREATE INDEX "students_school_name_idx" ON "students" ("school_id", "full_name");

CREATE TABLE "guardians" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "full_name" varchar(160) NOT NULL,
  "phone" varchar(32) NOT NULL,
  "email" varchar(320),
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX "guardians_school_phone_uidx" ON "guardians" ("school_id", "phone");

CREATE TABLE "student_guardians" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "student_id" uuid NOT NULL REFERENCES "students"("id") ON DELETE CASCADE,
  "guardian_id" uuid NOT NULL REFERENCES "guardians"("id") ON DELETE CASCADE,
  "relationship" varchar(40) NOT NULL,
  "is_primary" boolean NOT NULL DEFAULT false,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX "student_guardians_student_guardian_uidx" ON "student_guardians" ("student_id", "guardian_id");
CREATE INDEX "student_guardians_school_student_idx" ON "student_guardians" ("school_id", "student_id");

CREATE TABLE "student_enrollments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "student_id" uuid NOT NULL REFERENCES "students"("id") ON DELETE CASCADE,
  "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE CASCADE,
  "grade_level_id" uuid NOT NULL REFERENCES "school_grade_levels"("id") ON DELETE RESTRICT,
  "class_id" uuid NOT NULL REFERENCES "classes"("id") ON DELETE RESTRICT,
  "enrolled_on" date NOT NULL DEFAULT CURRENT_DATE,
  "status" "enrollment_status" NOT NULL DEFAULT 'active',
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX "student_enrollments_student_year_uidx" ON "student_enrollments" ("student_id", "academic_year_id");
CREATE UNIQUE INDEX "student_enrollments_one_active_uidx" ON "student_enrollments" ("student_id") WHERE "status" = 'active';
CREATE INDEX "student_enrollments_school_class_idx" ON "student_enrollments" ("school_id", "class_id");

CREATE TABLE "staff_profiles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "staff_number" varchar(80) NOT NULL,
  "full_name" varchar(160) NOT NULL,
  "email" varchar(320),
  "phone" varchar(32),
  "category" "staff_category" NOT NULL,
  "job_title" varchar(120),
  "department" varchar(120),
  "status" "staff_status" NOT NULL DEFAULT 'active',
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX "staff_profiles_school_number_uidx" ON "staff_profiles" ("school_id", "staff_number");
CREATE INDEX "staff_profiles_school_name_idx" ON "staff_profiles" ("school_id", "full_name");
CREATE INDEX "staff_profiles_user_idx" ON "staff_profiles" ("user_id");
