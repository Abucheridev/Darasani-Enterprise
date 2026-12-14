import { index, pgTable, text, timestamp, uuid, varchar, integer } from "drizzle-orm/pg-core";

export const smsCampaigns = pgTable("sms_campaigns", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull(),
  createdBy: uuid("created_by").notNull(),
  title: varchar("title", { length: 140 }).notNull(),
  message: varchar("message", { length: 1000 }).notNull(),
  audience: varchar("audience", { length: 24 }).notNull(),
  targetRole: varchar("target_role", { length: 20 }),
  status: varchar("status", { length: 20 }).notNull().default("draft"),
  recipientCount: integer("recipient_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("sms_campaigns_school_created_idx").on(table.schoolId, table.createdAt)]);

export const smsCampaignRecipients = pgTable("sms_campaign_recipients", {
  id: uuid("id").defaultRandom().primaryKey(),
  campaignId: uuid("campaign_id").notNull(),
  schoolId: uuid("school_id").notNull(),
  recipientName: varchar("recipient_name", { length: 160 }).notNull(),
  phone: varchar("phone", { length: 32 }).notNull(),
  role: varchar("role", { length: 24 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  providerMessageId: varchar("provider_message_id", { length: 160 }),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("sms_campaign_recipients_campaign_idx").on(table.campaignId, table.status),
  index("sms_campaign_recipients_school_phone_idx").on(table.schoolId, table.phone),
]);
