import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, desc, eq, isNull } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { schoolFacilities, schoolMaintenanceRequests, schoolMemberships, schoolVisitors, schools } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

async function adminContext() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) } as const;
  const [membership] = await getDb().select({ schoolId: schoolMemberships.schoolId, schoolName: schools.name, role: schoolMemberships.role })
    .from(schoolMemberships).innerJoin(schools, eq(schoolMemberships.schoolId, schools.id))
    .where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership || membership.role !== "school_admin") return { error: NextResponse.json({ error: "Only active school administrators can manage school operations." }, { status: 403 }) } as const;
  return { membership, userId: session.user.id } as const;
}
function textValue(value: unknown, max: number) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function GET() {
  const context = await adminContext();
  if ("error" in context) return context.error;
  const db = getDb(), schoolId = context.membership.schoolId;
  const [facilities, maintenance, visitors] = await Promise.all([
    db.select().from(schoolFacilities).where(eq(schoolFacilities.schoolId, schoolId)).orderBy(desc(schoolFacilities.createdAt)),
    db.select().from(schoolMaintenanceRequests).where(eq(schoolMaintenanceRequests.schoolId, schoolId)).orderBy(desc(schoolMaintenanceRequests.createdAt)),
    db.select().from(schoolVisitors).where(eq(schoolVisitors.schoolId, schoolId)).orderBy(desc(schoolVisitors.checkInAt)).limit(100),
  ]);
  return NextResponse.json({ school: { name: context.membership.schoolName }, facilities, maintenance, visitors }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const context = await adminContext();
  if ("error" in context) return context.error;
  let input: Record<string, unknown>;
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const db = getDb(), schoolId = context.membership.schoolId, userId = context.userId;
  const now = new Date();
  try {
    if (input.action === "add_asset") {
      const assetName = textValue(input.assetName, 180), category = textValue(input.category, 60);
      const assetTag = textValue(input.assetTag, 80) || null;
      if (assetName.length < 2 || !category) return NextResponse.json({ error: "Enter an asset name and category." }, { status: 400 });
      const [created] = await db.insert(schoolFacilities).values({
        schoolId, assetName, assetTag, category, location: textValue(input.location, 160) || null,
        condition: ["excellent","good","fair","poor","out_of_service"].includes(String(input.condition)) ? String(input.condition) : "good",
        acquiredOn: /^\d{4}-\d{2}-\d{2}$/.test(String(input.acquiredOn ?? "")) ? String(input.acquiredOn) : null,
        notes: textValue(input.notes, 2000) || null, createdBy: userId,
      }).returning({ id: schoolFacilities.id });
      return NextResponse.json({ success: true, id: created.id });
    }
    if (input.action === "report_maintenance") {
      const title = textValue(input.title, 180), description = textValue(input.description, 3000);
      if (title.length < 3 || description.length < 5) return NextResponse.json({ error: "Enter a title and describe the maintenance issue." }, { status: 400 });
      const facilityId = textValue(input.facilityId, 64) || null;
      if (facilityId) {
        const [asset] = await db.select({ id: schoolFacilities.id }).from(schoolFacilities).where(and(eq(schoolFacilities.id, facilityId), eq(schoolFacilities.schoolId, schoolId))).limit(1);
        if (!asset) return NextResponse.json({ error: "Select an asset belonging to this school." }, { status: 400 });
      }
      const [created] = await db.insert(schoolMaintenanceRequests).values({
        schoolId, facilityId, title, description,
        priority: ["low","normal","high","urgent"].includes(String(input.priority)) ? String(input.priority) : "normal",
        createdBy: userId,
      }).returning({ id: schoolMaintenanceRequests.id });
      return NextResponse.json({ success: true, id: created.id });
    }
    if (input.action === "log_visitor") {
      const visitorName = textValue(input.visitorName, 160), purpose = textValue(input.purpose, 500);
      const phone = textValue(input.phone, 32);
      if (visitorName.length < 2 || purpose.length < 3) return NextResponse.json({ error: "Enter the visitor's name and purpose." }, { status: 400 });
      if (phone && !/^[+0-9()\-\s]{7,32}$/.test(phone)) return NextResponse.json({ error: "Enter a valid phone number." }, { status: 400 });
      const [created] = await db.insert(schoolVisitors).values({
        schoolId, visitorName, phone: phone || null, organization: textValue(input.organization, 160) || null,
        purpose, personVisited: textValue(input.personVisited, 160) || null, recordedBy: userId,
      }).returning({ id: schoolVisitors.id });
      return NextResponse.json({ success: true, id: created.id });
    }
    if (input.action === "check_out_visitor") {
      const id = textValue(input.id, 64);
      const [updated] = await db.update(schoolVisitors).set({ checkOutAt: now })
        .where(and(eq(schoolVisitors.id, id), eq(schoolVisitors.schoolId, schoolId), isNull(schoolVisitors.checkOutAt)))
        .returning({ id: schoolVisitors.id });
      if (!updated) return NextResponse.json({ error: "Visitor was not found or has already checked out." }, { status: 404 });
      return NextResponse.json({ success: true });
    }
    if (input.action === "update_maintenance") {
      const id = textValue(input.id, 64), status = String(input.status ?? "");
      if (!["open","in_progress","completed","cancelled"].includes(status)) return NextResponse.json({ error: "Choose a valid maintenance status." }, { status: 400 });
      const [updated] = await db.update(schoolMaintenanceRequests).set({
        status, completedAt: status === "completed" ? now : null, updatedAt: now,
      }).where(and(eq(schoolMaintenanceRequests.id, id), eq(schoolMaintenanceRequests.schoolId, schoolId)))
        .returning({ id: schoolMaintenanceRequests.id });
      if (!updated) return NextResponse.json({ error: "Maintenance request not found." }, { status: 404 });
      return NextResponse.json({ success: true });
    }
    return NextResponse.json({ error: "Unknown school operations action." }, { status: 400 });
  } catch (error) {
    console.error("[school-operations] Save failed", { message: error instanceof Error ? error.message.slice(0, 160) : "Unknown error" });
    return NextResponse.json({ error: "Could not save this record. Check for duplicate asset tags and try again." }, { status: 409 });
  }
}
