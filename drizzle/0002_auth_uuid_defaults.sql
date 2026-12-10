-- Ensure PostgreSQL generates UUIDs for all Better Auth persistence tables.
ALTER TABLE "auth_sessions" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();
ALTER TABLE "auth_accounts" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();
ALTER TABLE "auth_verifications" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();
