import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  timestamp,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
export { staffInvitations } from "./staff-invitations";
export { schoolInvitations } from "./school-invitations";
export { pushSubscriptions, pushPreferences } from "./push-schema";
export { smsCampaigns, smsCampaignRecipients } from "./sms-schema";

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
    email: varchar("email", { length: 320 }).notNull(),
    emailVerified: boolean("email_verified").notNull().default(false),
    phone: varchar("phone", { length: 32 }),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    imageUrl: text("image_url"),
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

export const authSessions = pgTable("auth_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: varchar("token", { length: 255 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  ipAddress: varchar("ip_address", { length: 64 }),
  userAgent: text("user_agent"),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
}, (table) => [
  uniqueIndex("auth_sessions_token_uidx").on(table.token),
  index("auth_sessions_user_id_idx").on(table.userId),
]);

export const authAccounts = pgTable("auth_accounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  accountId: varchar("account_id", { length: 255 }).notNull(),
  providerId: varchar("provider_id", { length: 100 }).notNull(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("auth_accounts_user_id_idx").on(table.userId)]);

export const authVerifications = pgTable("auth_verifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  identifier: varchar("identifier", { length: 255 }).notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("auth_verifications_identifier_idx").on(table.identifier)]);


export const studentStatusEnum = pgEnum("student_status", [
  "active",
  "transferred",
  "graduated",
  "withdrawn",
]);

export const enrollmentStatusEnum = pgEnum("enrollment_status", [
  "active",
  "completed",
  "withdrawn",
]);

export const staffCategoryEnum = pgEnum("staff_category", [
  "teaching",
  "non_teaching",
]);

export const staffStatusEnum = pgEnum("staff_status", [
  "active",
  "on_leave",
  "inactive",
]);

export const students = pgTable(
  "students",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
    admissionNumber: varchar("admission_number", { length: 80 }).notNull(),
    username: varchar("username", { length: 32 }),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    email: varchar("email", { length: 320 }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    dateOfBirth: date("date_of_birth"),
    status: studentStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("students_school_admission_uidx").on(table.schoolId, table.admissionNumber),
    uniqueIndex("students_username_uidx").on(table.username),
    index("students_school_name_idx").on(table.schoolId, table.fullName),
  ],
);

export const guardians = pgTable(
  "guardians",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    phone: varchar("phone", { length: 32 }).notNull(),
    email: varchar("email", { length: 320 }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("guardians_school_phone_uidx").on(table.schoolId, table.phone)],
);

export const studentGuardians = pgTable(
  "student_guardians",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    guardianId: uuid("guardian_id").notNull().references(() => guardians.id, { onDelete: "cascade" }),
    relationship: varchar("relationship", { length: 40 }).notNull(),
    isPrimary: boolean("is_primary").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("student_guardians_student_guardian_uidx").on(table.studentId, table.guardianId),
    index("student_guardians_school_student_idx").on(table.schoolId, table.studentId),
  ],
);

export const studentEnrollments = pgTable(
  "student_enrollments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id").notNull().references(() => academicYears.id, { onDelete: "cascade" }),
    gradeLevelId: uuid("grade_level_id").notNull().references(() => schoolGradeLevels.id, { onDelete: "restrict" }),
    classId: uuid("class_id").notNull().references(() => classes.id, { onDelete: "restrict" }),
    enrolledOn: date("enrolled_on").notNull().default(sql`CURRENT_DATE`),
    status: enrollmentStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("student_enrollments_student_year_uidx").on(table.studentId, table.academicYearId),
    uniqueIndex("student_enrollments_one_active_uidx").on(table.studentId).where(sql`${table.status} = 'active'`),
    index("student_enrollments_school_class_idx").on(table.schoolId, table.classId),
  ],
);

export const staffProfiles = pgTable(
  "staff_profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    staffNumber: varchar("staff_number", { length: 80 }).notNull(),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    email: varchar("email", { length: 320 }),
    phone: varchar("phone", { length: 32 }),
    category: staffCategoryEnum("category").notNull(),
    jobTitle: varchar("job_title", { length: 120 }),
    department: varchar("department", { length: 120 }),
    status: staffStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("staff_profiles_school_number_uidx").on(table.schoolId, table.staffNumber),
    index("staff_profiles_school_name_idx").on(table.schoolId, table.fullName),
    index("staff_profiles_user_idx").on(table.userId),
  ],
);


export const parentInvitations = pgTable(
  "parent_invitations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
    guardianId: uuid("guardian_id").notNull().references(() => guardians.id, { onDelete: "cascade" }),
    email: varchar("email", { length: 320 }).notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("parent_invitations_token_hash_uidx").on(table.tokenHash),
    index("parent_invitations_school_guardian_idx").on(table.schoolId, table.guardianId),
  ],
);


export const attendanceStatusEnum = pgEnum("attendance_status", ["present", "absent", "late", "excused"]);

export const studentAttendance = pgTable("student_attendance", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  enrollmentId: uuid("enrollment_id").notNull().references(() => studentEnrollments.id, { onDelete: "cascade" }),
  classId: uuid("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
  attendanceDate: date("attendance_date").notNull(),
  status: attendanceStatusEnum("status").notNull(),
  note: varchar("note", { length: 500 }),
  markedBy: uuid("marked_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("student_attendance_student_date_uidx").on(table.studentId, table.attendanceDate),
  index("student_attendance_school_date_idx").on(table.schoolId, table.attendanceDate),
  index("student_attendance_class_date_idx").on(table.classId, table.attendanceDate),
]);


export const schoolSubjects = pgTable("school_subjects", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  gradeLevelId: uuid("grade_level_id").notNull().references(() => schoolGradeLevels.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 120 }).notNull(),
  category: varchar("category", { length: 24 }).notNull().default("core"),
  pathway: varchar("pathway", { length: 40 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("school_subjects_school_grade_name_uidx").on(table.schoolId, table.gradeLevelId, table.name),
  index("school_subjects_school_grade_idx").on(table.schoolId, table.gradeLevelId),
]);

export const classSubjects = pgTable("class_subjects", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  classId: uuid("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
  subjectId: uuid("subject_id").notNull().references(() => schoolSubjects.id, { onDelete: "cascade" }),
  teacherProfileId: uuid("teacher_profile_id").references(() => staffProfiles.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("class_subjects_class_subject_uidx").on(table.classId, table.subjectId),
  index("class_subjects_school_class_idx").on(table.schoolId, table.classId),
]);


export const assessmentTypeEnum = pgEnum("assessment_type", ["assignment", "quiz", "test", "exam", "project"]);
export const assessmentStatusEnum = pgEnum("assessment_status", ["draft", "published", "closed"]);

export const assessments = pgTable("assessments", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  classId: uuid("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
  subjectId: uuid("subject_id").notNull().references(() => schoolSubjects.id, { onDelete: "cascade" }),
  teacherProfileId: uuid("teacher_profile_id").references(() => staffProfiles.id, { onDelete: "set null" }),
  academicYearId: uuid("academic_year_id").notNull().references(() => academicYears.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 180 }).notNull(),
  description: text("description"),
  assessmentType: assessmentTypeEnum("assessment_type").notNull(),
  totalMarks: integer("total_marks").notNull(),
  dueDate: date("due_date"),
  status: assessmentStatusEnum("status").notNull().default("draft"),
  createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("assessments_school_class_idx").on(table.schoolId, table.classId, table.academicYearId),
  index("assessments_school_status_idx").on(table.schoolId, table.status, table.createdAt),
]);

export const assessmentResults = pgTable("assessment_results", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  assessmentId: uuid("assessment_id").notNull().references(() => assessments.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  enrollmentId: uuid("enrollment_id").notNull().references(() => studentEnrollments.id, { onDelete: "cascade" }),
  marksAwarded: integer("marks_awarded").notNull(),
  feedback: text("feedback"),
  enteredBy: uuid("entered_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("assessment_results_assessment_student_uidx").on(table.assessmentId, table.studentId),
  index("assessment_results_school_student_idx").on(table.schoolId, table.studentId),
]);


export const assessmentAttachments = pgTable("assessment_attachments", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  assessmentId: uuid("assessment_id").notNull().references(() => assessments.id, { onDelete: "cascade" }),
  fileName: varchar("file_name", { length: 255 }).notNull(),
  contentType: varchar("content_type", { length: 120 }).notNull(),
  fileSize: integer("file_size").notNull(),
  fileDataBase64: text("file_data_base64").notNull(),
  uploadedBy: uuid("uploaded_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("assessment_attachments_assessment_idx").on(table.assessmentId, table.createdAt)]);


export const assessmentSubmissions = pgTable("assessment_submissions", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  assessmentId: uuid("assessment_id").notNull().references(() => assessments.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  enrollmentId: uuid("enrollment_id").notNull().references(() => studentEnrollments.id, { onDelete: "cascade" }),
  answerText: text("answer_text"),
  status: varchar("status", { length: 24 }).notNull().default("submitted"),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  reviewNote: varchar("review_note", { length: 1500 }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("assessment_submissions_assessment_student_uidx").on(table.assessmentId, table.studentId),
  index("assessment_submissions_school_assessment_idx").on(table.schoolId, table.assessmentId, table.submittedAt),
]);

export const assessmentSubmissionFiles = pgTable("assessment_submission_files", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  submissionId: uuid("submission_id").notNull().references(() => assessmentSubmissions.id, { onDelete: "cascade" }),
  fileName: varchar("file_name", { length: 255 }).notNull(),
  contentType: varchar("content_type", { length: 120 }).notNull(),
  fileSize: integer("file_size").notNull(),
  fileDataBase64: text("file_data_base64").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("assessment_submission_files_submission_idx").on(table.submissionId, table.createdAt)]);


export const timetableEntries = pgTable("timetable_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  academicYearId: uuid("academic_year_id").notNull().references(() => academicYears.id, { onDelete: "cascade" }),
  classId: uuid("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
  subjectId: uuid("subject_id").notNull().references(() => schoolSubjects.id, { onDelete: "cascade" }),
  teacherProfileId: uuid("teacher_profile_id").references(() => staffProfiles.id, { onDelete: "set null" }),
  weekday: integer("weekday").notNull(),
  startTime: varchar("start_time", { length: 5 }).notNull(),
  endTime: varchar("end_time", { length: 5 }).notNull(),
  room: varchar("room", { length: 80 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("timetable_entries_school_day_idx").on(table.schoolId, table.weekday, table.startTime),
  index("timetable_entries_class_idx").on(table.classId, table.weekday),
  index("timetable_entries_teacher_idx").on(table.teacherProfileId, table.weekday),
]);


export const schoolAnnouncements = pgTable("school_announcements", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 180 }).notNull(),
  body: text("body").notNull(),
  audience: varchar("audience", { length: 16 }).notNull(),
  targetRole: varchar("target_role", { length: 20 }),
  targetClassId: uuid("target_class_id").references(() => classes.id, { onDelete: "set null" }),
  createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("school_announcements_school_published_idx").on(table.schoolId, table.publishedAt),
]);

export const schoolNotifications = pgTable("school_notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  announcementId: uuid("announcement_id").references(() => schoolAnnouncements.id, { onDelete: "cascade" }),
  category: varchar("category", { length: 32 }).notNull().default("announcement"),
  title: varchar("title", { length: 180 }).notNull(),
  body: text("body").notNull(),
  link: varchar("link", { length: 300 }),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("school_notifications_announcement_user_uidx").on(table.announcementId, table.userId),
  index("school_notifications_user_inbox_idx").on(table.userId, table.schoolId, table.createdAt),
  index("school_notifications_school_announcement_idx").on(table.schoolId, table.announcementId),
]);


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

 
// Confidential learner health and welfare records. Welfare notes remain separate.
export const learnerHealthProfiles = pgTable("learner_health_profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  allergies: text("allergies"),
  medicalConditions: text("medical_conditions"),
  prescribedMedication: text("prescribed_medication"),
  emergencyInstructions: text("emergency_instructions"),
  accessibilitySupport: text("accessibility_support"),
  emergencyContactName: varchar("emergency_contact_name", { length: 160 }),
  emergencyContactPhone: varchar("emergency_contact_phone", { length: 32 }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
  createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("learner_health_profiles_school_student_uidx").on(table.schoolId, table.studentId),
  index("learner_health_profiles_school_student_idx").on(table.schoolId, table.studentId),
]);

export const learnerHealthIncidents = pgTable("learner_health_incidents", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  incidentType: varchar("incident_type", { length: 32 }).notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  location: varchar("location", { length: 160 }),
  description: text("description").notNull(),
  actionTaken: text("action_taken").notNull(),
  parentNotified: boolean("parent_notified").notNull().default(false),
  referredForCare: boolean("referred_for_care").notNull().default(false),
  recordedBy: uuid("recorded_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("learner_health_incidents_school_student_date_idx").on(table.schoolId, table.studentId, table.occurredAt)]);

export const learnerWelfareCases = pgTable("learner_welfare_cases", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  caseType: varchar("case_type", { length: 32 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("open"),
  concernSummary: varchar("concern_summary", { length: 500 }).notNull(),
  confidentialNotes: text("confidential_notes"),
  followUpDue: date("follow_up_due"),
  assignedTo: uuid("assigned_to").references(() => users.id, { onDelete: "set null" }),
  createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("learner_welfare_cases_school_status_idx").on(table.schoolId, table.status, table.followUpDue)]);

export const learnerSensitiveAccessLog = pgTable("learner_sensitive_access_log", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  actorUserId: uuid("actor_user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
  studentId: uuid("student_id").references(() => students.id, { onDelete: "set null" }),
  recordType: varchar("record_type", { length: 32 }).notNull(),
  recordId: uuid("record_id"),
  action: varchar("action", { length: 24 }).notNull(),
  reason: varchar("reason", { length: 240 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("learner_sensitive_access_log_school_date_idx").on(table.schoolId, table.createdAt)]);


// School operations: physical assets, maintenance work and visitor register.
export const schoolFacilities = pgTable("school_facilities", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  assetName: varchar("asset_name", { length: 180 }).notNull(),
  assetTag: varchar("asset_tag", { length: 80 }),
  category: varchar("category", { length: 60 }).notNull(),
  location: varchar("location", { length: 160 }),
  condition: varchar("condition", { length: 24 }).notNull().default("good"),
  acquiredOn: date("acquired_on"),
  notes: text("notes"),
  createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("school_facilities_school_tag_uidx").on(table.schoolId, table.assetTag),
  index("school_facilities_school_category_idx").on(table.schoolId, table.category),
]);

export const schoolMaintenanceRequests = pgTable("school_maintenance_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  facilityId: uuid("facility_id").references(() => schoolFacilities.id, { onDelete: "set null" }),
  title: varchar("title", { length: 180 }).notNull(),
  description: text("description").notNull(),
  priority: varchar("priority", { length: 16 }).notNull().default("normal"),
  status: varchar("status", { length: 20 }).notNull().default("open"),
  reportedOn: date("reported_on").notNull().defaultNow(),
  assignedTo: uuid("assigned_to").references(() => staffProfiles.id, { onDelete: "set null" }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("school_maintenance_school_status_idx").on(table.schoolId, table.status, table.priority)]);

export const schoolVisitors = pgTable("school_visitors", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  visitorName: varchar("visitor_name", { length: 160 }).notNull(),
  phone: varchar("phone", { length: 32 }),
  organization: varchar("organization", { length: 160 }),
  purpose: varchar("purpose", { length: 500 }).notNull(),
  personVisited: varchar("person_visited", { length: 160 }),
  checkInAt: timestamp("check_in_at", { withTimezone: true }).notNull().defaultNow(),
  checkOutAt: timestamp("check_out_at", { withTimezone: true }),
  recordedBy: uuid("recorded_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("school_visitors_school_checkin_idx").on(table.schoolId, table.checkInAt)]);
