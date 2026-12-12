import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { assessmentAttachments, assessments, schoolMemberships, staffProfiles } from "@/lib/db/schema";

export const dynamic = "force-dynamic";
const MAX_FILE_SIZE = 3 * 1024 * 1024;
const MAX_FILES = 5;
const allowed: Record<string, string[]> = {
  "application/pdf": [".pdf"],
  "application/msword": [".doc"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
  "application/vnd.ms-excel": [".xls"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
  "application/vnd.ms-powerpoint": [".ppt"],
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": [".pptx"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/webp": [".webp"],
};

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const db = getDb();
  const [membership] = await db.select({ schoolId: schoolMemberships.schoolId, role: schoolMemberships.role })
    .from(schoolMemberships).where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership || (membership.role !== "school_admin" && membership.role !== "teacher"))
    return NextResponse.json({ error: "Only school administrators and teachers can add assessment attachments." }, { status: 403 });
  let teacherProfileId: string | null = null;
  if (membership.role === "teacher") {
    const [profile] = await db.select({ id: staffProfiles.id }).from(staffProfiles).where(and(
      eq(staffProfiles.userId, session.user.id), eq(staffProfiles.schoolId, membership.schoolId),
      eq(staffProfiles.category, "teaching"), eq(staffProfiles.status, "active"),
    )).limit(1);
    if (!profile) return NextResponse.json({ error: "Your active teaching profile was not found." }, { status: 403 });
    teacherProfileId = profile.id;
  }
  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: "Invalid upload form." }, { status: 400 }); }
  const assessmentId = String(form.get("assessmentId") || "");
  const [assessment] = await db.select({ id: assessments.id, teacherProfileId: assessments.teacherProfileId })
    .from(assessments).where(and(eq(assessments.id, assessmentId), eq(assessments.schoolId, membership.schoolId))).limit(1);
  if (!assessment || (teacherProfileId && assessment.teacherProfileId !== teacherProfileId))
    return NextResponse.json({ error: "Assessment not found or not assigned to you." }, { status: 404 });
  const files = form.getAll("files").filter((item): item is File => item instanceof File);
  if (!files.length || files.length > MAX_FILES) return NextResponse.json({ error: "Choose between 1 and 5 files." }, { status: 400 });
  for (const file of files) {
    const name = file.name.toLowerCase();
    const ext = name.slice(name.lastIndexOf("."));
    if (!allowed[file.type]?.includes(ext)) return NextResponse.json({ error: "Unsupported file type: " + file.name }, { status: 400 });
    if (!file.size || file.size > MAX_FILE_SIZE) return NextResponse.json({ error: "Each file must be 3 MB or smaller: " + file.name }, { status: 400 });
  }
  try {
    for (const file of files) {
      const bytes = Buffer.from(await file.arrayBuffer());
      await db.insert(assessmentAttachments).values({
        schoolId: membership.schoolId,
        assessmentId,
        fileName: file.name.replace(/[\\r\\n"]/g, "_").slice(0, 255),
        contentType: file.type,
        fileSize: file.size,
        fileDataBase64: bytes.toString("base64"),
        uploadedBy: session.user.id,
      });
    }
    return NextResponse.json({ success: true, uploaded: files.length });
  } catch (error) {
    console.error("[assessment-attachments] Upload failed", { message: error instanceof Error ? error.message.slice(0, 160) : "Unknown error" });
    return NextResponse.json({ error: "Attachments could not be saved. Please try again." }, { status: 500 });
  }
}
