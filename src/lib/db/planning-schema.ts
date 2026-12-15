import { index, integer, pgEnum, pgTable, text, timestamp, uuid, varchar, date } from "drizzle-orm/pg-core";
import { academicYears, classes, schoolSubjects, schools, staffProfiles, terms, users } from "./schema";

export const schemeOfWorkStatusEnum = pgEnum("scheme_of_work_status", ["draft", "active", "completed"]);
export const teacherPlanStatusEnum = pgEnum("teacher_plan_status", ["draft", "planned", "taught", "not_taught"]);

export const teacherSchemesOfWork = pgTable("teacher_schemes_of_work", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  teacherProfileId: uuid("teacher_profile_id").notNull().references(() => staffProfiles.id, { onDelete: "cascade" }),
  classId: uuid("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
  subjectId: uuid("subject_id").notNull().references(() => schoolSubjects.id, { onDelete: "cascade" }),
  academicYearId: uuid("academic_year_id").notNull().references(() => academicYears.id, { onDelete: "cascade" }),
  termId: uuid("term_id").notNull().references(() => terms.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 180 }).notNull(),
  objectives: text("objectives"),
  status: schemeOfWorkStatusEnum("status").notNull().default("draft"),
  createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("teacher_schemes_school_teacher_idx").on(table.schoolId, table.teacherProfileId, table.createdAt),
  index("teacher_schemes_class_subject_idx").on(table.classId, table.subjectId, table.termId),
]);

export const teacherSchemeWeeks = pgTable("teacher_scheme_weeks", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  schemeId: uuid("scheme_id").notNull().references(() => teacherSchemesOfWork.id, { onDelete: "cascade" }),
  weekNumber: integer("week_number").notNull(),
  startDate: date("start_date"),
  endDate: date("end_date"),
  topic: varchar("topic", { length: 180 }).notNull(),
  subtopic: varchar("subtopic", { length: 180 }),
  learningOutcomes: text("learning_outcomes"),
  learningActivities: text("learning_activities"),
  resources: text("resources"),
  assessmentMethods: text("assessment_methods"),
  remarks: text("remarks"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("teacher_scheme_weeks_school_scheme_idx").on(table.schoolId, table.schemeId, table.weekNumber),
]);

export const teacherLessonPlans = pgTable("teacher_lesson_plans", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  teacherProfileId: uuid("teacher_profile_id").notNull().references(() => staffProfiles.id, { onDelete: "cascade" }),
  classId: uuid("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
  subjectId: uuid("subject_id").notNull().references(() => schoolSubjects.id, { onDelete: "cascade" }),
  academicYearId: uuid("academic_year_id").notNull().references(() => academicYears.id, { onDelete: "cascade" }),
  schemeWeekId: uuid("scheme_week_id").references(() => teacherSchemeWeeks.id, { onDelete: "set null" }),
  lessonDate: date("lesson_date").notNull(),
  title: varchar("title", { length: 180 }).notNull(),
  topic: varchar("topic", { length: 180 }).notNull(),
  specificLearningOutcomes: text("specific_learning_outcomes"),
  learningExperiences: text("learning_experiences"),
  resources: text("resources"),
  assessmentMethods: text("assessment_methods"),
  reflection: text("reflection"),
  status: teacherPlanStatusEnum("status").notNull().default("planned"),
  createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("teacher_lessons_school_teacher_date_idx").on(table.schoolId, table.teacherProfileId, table.lessonDate),
  index("teacher_lessons_class_date_idx").on(table.classId, table.lessonDate),
]);
