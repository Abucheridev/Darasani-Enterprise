-- Assignment file attachments. Files are limited to 3 MiB by the upload API.
CREATE TABLE "assessment_attachments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "assessment_id" uuid NOT NULL REFERENCES "assessments"("id") ON DELETE CASCADE,
  "file_name" varchar(255) NOT NULL,
  "content_type" varchar(120) NOT NULL,
  "file_size" integer NOT NULL CHECK ("file_size" BETWEEN 1 AND 3145728),
  "file_data_base64" text NOT NULL,
  "uploaded_by" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX "assessment_attachments_assessment_idx" ON "assessment_attachments" ("assessment_id", "created_at");
