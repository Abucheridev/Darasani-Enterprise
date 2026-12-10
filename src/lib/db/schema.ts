import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const schoolTypeEnum = pgEnum("school_type", [
  "public",
  "private",
  "international",
  "other",
]);

export const schoolStatusEnum = pgEnum("school_status", [
  "pending",
  "active",
  "suspended",
]);

export const userStatusEnum = pgEnum("user_status", [
  "active",
  "disabled",
]);

export const membershipRoleEnum = pgEnum("membership_role", [
  "school_admin",
  "teacher",
  "student",
  "parent",
]);

export const membershipStatusEnum = pgEnum("membership_status", [
  "invited",
  "active",
  "suspended",
]);

export const schools = pgTable(
  "schools",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 180 }).notNull(),
    slug: varchar("slug", { length: 80 }).notNull(),
    schoolType: schoolTypeEnum("school_type").notNull().default("private"),
    county: varchar("county", { length: 80 }),
    timezone: varchar("timezone", { length: 64 }).notNull().default("Africa/Nairobi"),
    status: schoolStatusEnum("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("schools_slug_uidx").on(table.slug)],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: varchar("email", { length: 320 }),
    phone: varchar("phone", { length: 32 }),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    status: userStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("users_email_uidx").on(table.email),
    uniqueIndex("users_phone_uidx").on(table.phone),
  ],
);

export const schoolMemberships = pgTable(
  "school_memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    role: membershipRoleEnum("role").notNull(),
    status: membershipStatusEnum("status").notNull().default("invited"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("school_memberships_school_user_role_uidx").on(
      table.schoolId,
      table.userId,
      table.role,
    ),
    index("school_memberships_user_idx").on(table.userId),
    index("school_memberships_school_role_idx").on(table.schoolId, table.role),
  ],
);

export const academicYears = pgTable(
  "academic_years",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 40 }).notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    isCurrent: boolean("is_current").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("academic_years_school_name_uidx").on(table.schoolId, table.name),
    index("academic_years_school_current_idx").on(table.schoolId, table.isCurrent),
  ],
);

export const terms = pgTable(
  "terms",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 40 }).notNull(),
    sequence: integer("sequence").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("terms_year_sequence_uidx").on(table.academicYearId, table.sequence),
  ],
);

export const schoolGradeLevels = pgTable(
  "school_grade_levels",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
    grade: integer("grade").notNull(),
    label: varchar("label", { length: 40 }).notNull(),
    enabled: boolean("enabled").notNull().default(true),
  },
  (table) => [
    uniqueIndex("school_grade_levels_school_grade_uidx").on(table.schoolId, table.grade),
    check("school_grade_levels_grade_range_chk", sql`${table.grade} between 4 and 12`),
  ],
);

export const classes = pgTable(
  "classes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "cascade" }),
    gradeLevelId: uuid("grade_level_id")
      .notNull()
      .references(() => schoolGradeLevels.id, { onDelete: "restrict" }),
    name: varchar("name", { length: 80 }).notNull(),
    stream: varchar("stream", { length: 40 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("classes_school_year_idx").on(table.schoolId, table.academicYearId),
    uniqueIndex("classes_school_year_grade_name_stream_uidx").on(
      table.schoolId,
      table.academicYearId,
      table.gradeLevelId,
      table.name,
      table.stream,
    ),
  ],
);
