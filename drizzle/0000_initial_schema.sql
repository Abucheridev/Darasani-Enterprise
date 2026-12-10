CREATE TYPE "school_type" AS ENUM ('public', 'private', 'international', 'other');
CREATE TYPE "school_status" AS ENUM ('pending', 'active', 'suspended');
CREATE TYPE "user_status" AS ENUM ('active', 'disabled');
CREATE TYPE "membership_role" AS ENUM ('school_admin', 'teacher', 'student', 'parent');
CREATE TYPE "membership_status" AS ENUM ('invited', 'active', 'suspended');

CREATE TABLE "schools" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" varchar(180) NOT NULL,
  "slug" varchar(80) NOT NULL,
  "school_type" "school_type" NOT NULL DEFAULT 'private',
  "county" varchar(80),
  "timezone" varchar(64) NOT NULL DEFAULT 'Africa/Nairobi',
  "status" "school_status" NOT NULL DEFAULT 'pending',
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX "schools_slug_uidx" ON "schools" ("slug");

CREATE TABLE "users" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "email" varchar(320),
  "phone" varchar(32),
  "full_name" varchar(160) NOT NULL,
  "status" "user_status" NOT NULL DEFAULT 'active',
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX "users_email_uidx" ON "users" ("email");
CREATE UNIQUE INDEX "users_phone_uidx" ON "users" ("phone");

CREATE TABLE "school_memberships" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "role" "membership_role" NOT NULL,
  "status" "membership_status" NOT NULL DEFAULT 'invited',
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX "school_memberships_school_user_role_uidx"
  ON "school_memberships" ("school_id", "user_id", "role");
CREATE INDEX "school_memberships_user_idx" ON "school_memberships" ("user_id");
CREATE INDEX "school_memberships_school_role_idx"
  ON "school_memberships" ("school_id", "role");

CREATE TABLE "academic_years" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "name" varchar(40) NOT NULL,
  "start_date" date NOT NULL,
  "end_date" date NOT NULL,
  "is_current" boolean NOT NULL DEFAULT false,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX "academic_years_school_name_uidx"
  ON "academic_years" ("school_id", "name");
CREATE INDEX "academic_years_school_current_idx"
  ON "academic_years" ("school_id", "is_current");

CREATE TABLE "terms" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE CASCADE,
  "name" varchar(40) NOT NULL,
  "sequence" integer NOT NULL,
  "start_date" date NOT NULL,
  "end_date" date NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX "terms_year_sequence_uidx"
  ON "terms" ("academic_year_id", "sequence");

CREATE TABLE "school_grade_levels" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "grade" integer NOT NULL CHECK ("grade" BETWEEN 4 AND 12),
  "label" varchar(40) NOT NULL,
  "enabled" boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX "school_grade_levels_school_grade_uidx"
  ON "school_grade_levels" ("school_id", "grade");

CREATE TABLE "classes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE CASCADE,
  "grade_level_id" uuid NOT NULL REFERENCES "school_grade_levels"("id") ON DELETE RESTRICT,
  "name" varchar(80) NOT NULL,
  "stream" varchar(40),
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX "classes_school_year_idx" ON "classes" ("school_id", "academic_year_id");
CREATE UNIQUE INDEX "classes_school_year_grade_name_stream_uidx"
  ON "classes" ("school_id", "academic_year_id", "grade_level_id", "name", "stream");
