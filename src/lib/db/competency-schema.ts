import { index, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { classes, schoolSubjects, schools, students, studentEnrollments, users } from "./schema";

export const learnerCompetencyRecords = pgTable("learner_competency_records", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  enrollmentId: uuid("enrollment_id").notNull().references(() => studentEnrollments.id, { onDelete: "cascade" }),
  classId: uuid("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
  subjectId: uuid("subject_id").notNull().references(() => schoolSubjects.id, { onDelete: "cascade" }),
  competencyCode: varchar("competency_code", { length: 48 }).notNull(),
  achievementLevel: varchar("achievement_level", { length: 24 }).notNull(),
  evidenceType: varchar("evidence_type", { length: 32 }).notNull(),
  title: varchar("title", { length: 180 }).notNull(),
  evidenceDescription: text("evidence_description").notNull(),
  teacherComment: text("teacher_comment"),
  nextSteps: text("next_steps"),
  publicationStatus: varchar("publication_status", { length: 16 }).notNull().default("draft"),
  assessedBy: uuid("assessed_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("learner_competency_school_student_idx").on(table.schoolId, table.studentId, table.createdAt),
  index("learner_competency_class_subject_idx").on(table.classId, table.subjectId, table.competencyCode),
  index("learner_competency_publication_idx").on(table.schoolId, table.publicationStatus, table.publishedAt),
]);
