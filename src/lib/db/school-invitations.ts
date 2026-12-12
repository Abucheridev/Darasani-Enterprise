import { index, pgTable, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
export const schoolInvitations = pgTable("school_invitations", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull(),
  personType: varchar("person_type", { length: 16 }).notNull(),
  personId: uuid("person_id").notNull(),
  role: varchar("role", { length: 24 }).notNull(),
  email: varchar("email", { length: 320 }),
  username: varchar("username", { length: 32 }),
  tokenHash: varchar("token_hash", { length: 64 }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("school_invitations_token_hash_uidx").on(table.tokenHash),
  index("school_invitations_school_person_idx").on(table.schoolId, table.personType, table.personId),
  index("school_invitations_email_idx").on(table.email),
]);
