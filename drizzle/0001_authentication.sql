-- Better Auth persistence for Darasani Enterprise.
-- Existing users are expected to be empty during this first authentication migration.
ALTER TABLE "users" ALTER COLUMN "email" SET NOT NULL;
ALTER TABLE "users"
  ADD COLUMN "email_verified" boolean NOT NULL DEFAULT false,
  ADD COLUMN "image_url" text;

CREATE TABLE "auth_sessions" (
  "id" uuid PRIMARY KEY,
  "expires_at" timestamptz NOT NULL,
  "token" varchar(255) NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  "ip_address" varchar(64),
  "user_agent" text,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX "auth_sessions_token_uidx" ON "auth_sessions" ("token");
CREATE INDEX "auth_sessions_user_id_idx" ON "auth_sessions" ("user_id");

CREATE TABLE "auth_accounts" (
  "id" uuid PRIMARY KEY,
  "account_id" varchar(255) NOT NULL,
  "provider_id" varchar(100) NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "access_token" text,
  "refresh_token" text,
  "id_token" text,
  "access_token_expires_at" timestamptz,
  "refresh_token_expires_at" timestamptz,
  "scope" text,
  "password" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX "auth_accounts_user_id_idx" ON "auth_accounts" ("user_id");

CREATE TABLE "auth_verifications" (
  "id" uuid PRIMARY KEY,
  "identifier" varchar(255) NOT NULL,
  "value" text NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX "auth_verifications_identifier_idx" ON "auth_verifications" ("identifier");
