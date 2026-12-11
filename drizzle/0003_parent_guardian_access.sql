-- Parent/guardian account provisioning and one-time invitations.
ALTER TABLE "guardians" ADD COLUMN "user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL;
CREATE INDEX "guardians_user_idx" ON "guardians" ("user_id");
CREATE TABLE "parent_invitations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "guardian_id" uuid NOT NULL REFERENCES "guardians"("id") ON DELETE CASCADE,
  "email" varchar(320) NOT NULL,
  "token_hash" varchar(64) NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "accepted_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX "parent_invitations_token_hash_uidx" ON "parent_invitations" ("token_hash");
CREATE INDEX "parent_invitations_school_guardian_idx" ON "parent_invitations" ("school_id", "guardian_id");
