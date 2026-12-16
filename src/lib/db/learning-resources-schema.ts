import { index, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { schools, classes, schoolSubjects, staffProfiles, users } from "./schema";

export const learningResources = pgTable("learning_resources", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  classId: uuid("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
  subjectId: uuid("subject_id").notNull().references(() => schoolSubjects.id, { onDelete: "cascade" }),
  teacherProfileId: uuid("teacher_profile_id").notNull().references(() => staffProfiles.id, { onDelete: "restrict" }),
  title: varchar("title", { length: 180 }).notNull(),
  description: text("description"),
  resourceType: varchar("resource_type", { length: 24 }).notNull().default("note"),
  content: text("content"),
  resourceUrl: varchar("resource_url", { length: 2048 }),
  publicationStatus: varchar("publication_status", { length: 16 }).notNull().default("draft"),
  createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("learning_resources_class_subject_status_idx").on(table.schoolId, table.classId, table.subjectId, table.publicationStatus),
  index("learning_resources_teacher_created_idx").on(table.teacherProfileId, table.createdAt),
]);
