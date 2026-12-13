import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";

export const dynamic = "force-dynamic";

const requiredTables = [
  "schools",
  "users",
  "school_memberships",
  "academic_years",
  "terms",
  "school_grade_levels",
  "classes",
  "students",
  "guardians",
  "student_guardians",
  "student_enrollments",
  "staff_profiles",
  "parent_invitations",
  "school_invitations",
  "student_attendance",
  "school_subjects",
  "class_subjects",
  "assessments",
  "assessment_results",
  "assessment_attachments",
  "assessment_submissions",
  "assessment_submission_files",
  "auth_sessions",
  "auth_accounts",
  "auth_verifications",
] as const;

function safeDiagnosticMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "Unknown database error";
  return message
    .replace(/postgres(?:ql)?:\/\/[^\s@]+@/gi, "postgres://[REDACTED]@")
    .replace(/(password\s*[=:]\s*)[^\s,;]+/gi, "$1[REDACTED]")
    .slice(0, 240);
}

export async function GET() {
  try {
    const result = await getDb().execute(sql`
      select
        to_regclass('public.schools') as schools,
        to_regclass('public.users') as users,
        to_regclass('public.school_memberships') as school_memberships,
        to_regclass('public.academic_years') as academic_years,
        to_regclass('public.terms') as terms,
        to_regclass('public.school_grade_levels') as school_grade_levels,
        to_regclass('public.classes') as classes,
        to_regclass('public.students') as students,
        to_regclass('public.guardians') as guardians,
        to_regclass('public.student_guardians') as student_guardians,
        to_regclass('public.student_enrollments') as student_enrollments,
        to_regclass('public.staff_profiles') as staff_profiles,
        to_regclass('public.parent_invitations') as parent_invitations,
        to_regclass('public.school_invitations') as school_invitations,
        to_regclass('public.student_attendance') as student_attendance,
        to_regclass('public.school_subjects') as school_subjects,
        to_regclass('public.class_subjects') as class_subjects,
        to_regclass('public.assessments') as assessments,
        to_regclass('public.assessment_results') as assessment_results,
        to_regclass('public.assessment_attachments') as assessment_attachments,
        to_regclass('public.assessment_submissions') as assessment_submissions,
        to_regclass('public.assessment_submission_files') as assessment_submission_files,
        to_regclass('public.auth_sessions') as auth_sessions,
        to_regclass('public.auth_accounts') as auth_accounts,
        to_regclass('public.auth_verifications') as auth_verifications,
    `);
    const row = result[0] as Record<string, string | null> | undefined;
    const tables = Object.fromEntries(requiredTables.map((table) => [table, Boolean(row?.[table])]));
    const missingTables = requiredTables.filter((table) => !tables[table]);
    return NextResponse.json({
      status: missingTables.length === 0 ? "ok" : "degraded",
      application: "online",
      database: "connected",
      schema: missingTables.length === 0 ? "ready" : "incomplete",
      tables,
      ...(missingTables.length > 0 ? { missingTables } : {}),
    }, { status: missingTables.length === 0 ? 200 : 503 });
  } catch (error) {
    const diagnostic = error as { name?: string; code?: string };
    console.error("[health] Database check failed", {
      name: diagnostic?.name ?? "UnknownError",
      code: diagnostic?.code ?? "NO_ERROR_CODE",
      message: safeDiagnosticMessage(error),
    });
    return NextResponse.json({
      status: "degraded", application: "online", database: "unavailable", schema: "unknown",
    }, { status: 503 });
  }
}
