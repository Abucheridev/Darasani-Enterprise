import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, desc, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { schoolMemberships, users, smsCampaigns, smsCampaignRecipients, guardians, staffProfiles, students } from "@/lib/db/schema";

export const dynamic = "force-dynamic";
const allowedRoles = ["school_admin", "teacher", "student", "parent"] as const;

async function context() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) } as const;
  const [membership] = await getDb().select({ schoolId: schoolMemberships.schoolId, role: schoolMemberships.role })
    .from(schoolMemberships).where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership) return { error: NextResponse.json({ error: "No active school workspace was found." }, { status: 403 }) } as const;
  return { userId: session.user.id, membership } as const;
}

export async function GET() {
  const ctx = await context();
  if ("error" in ctx) return ctx.error;
  if (ctx.membership.role !== "school_admin") return NextResponse.json({ error: "Only school administrators can access SMS campaigns." }, { status: 403 });
  const rows = await getDb().select({
    id: smsCampaigns.id, title: smsCampaigns.title, message: smsCampaigns.message,
    audience: smsCampaigns.audience, targetRole: smsCampaigns.targetRole, status: smsCampaigns.status,
    recipientCount: smsCampaigns.recipientCount, createdAt: smsCampaigns.createdAt,
  }).from(smsCampaigns).where(eq(smsCampaigns.schoolId, ctx.membership.schoolId))
    .orderBy(desc(smsCampaigns.createdAt)).limit(50);
  return NextResponse.json({ campaigns: rows }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const ctx = await context();
  if ("error" in ctx) return ctx.error;
  if (ctx.membership.role !== "school_admin") return NextResponse.json({ error: "Only school administrators can create SMS campaigns." }, { status: 403 });
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const audience = body.audience === "role" ? "role" : body.audience === "all" ? "all" : "";
  const targetRole = typeof body.targetRole === "string" ? body.targetRole : null;
  if (!title || title.length > 140 || !message || message.length > 1000 || !audience ||
      (audience === "role" && !allowedRoles.includes(targetRole as typeof allowedRoles[number])))
    return NextResponse.json({ error: "Enter a campaign name, a message of up to 1,000 characters and a valid audience." }, { status: 400 });

  const db = getDb();
  const [accountRows, guardianRows, staffRows, studentRows] = await Promise.all([
    db.select({ name: users.fullName, phone: users.phone, role: schoolMemberships.role })
      .from(schoolMemberships).innerJoin(users, eq(schoolMemberships.userId, users.id))
      .where(and(eq(schoolMemberships.schoolId, ctx.membership.schoolId), eq(schoolMemberships.status, "active"))),
    db.select({ name: guardians.fullName, phone: guardians.phone })
      .from(guardians).where(eq(guardians.schoolId, ctx.membership.schoolId)),
    db.select({ name: staffProfiles.fullName, phone: staffProfiles.phone })
      .from(staffProfiles).where(and(eq(staffProfiles.schoolId, ctx.membership.schoolId), eq(staffProfiles.status, "active"))),
    db.select({ name: students.fullName, phone: users.phone })
      .from(students).innerJoin(users, eq(students.userId, users.id))
      .where(and(eq(students.schoolId, ctx.membership.schoolId), eq(students.status, "active"))),
  ]);
  const selected = audience === "all" ? [
    ...accountRows.map(row => ({ ...row, role: row.role as string })),
    ...guardianRows.map(row => ({ ...row, role: "parent" })),
    ...staffRows.map(row => ({ ...row, role: "teacher" })),
    ...studentRows.map(row => ({ ...row, role: "student" })),
  ] : targetRole === "parent" ? guardianRows.map(row => ({ ...row, role: "parent" })) :
    targetRole === "teacher" ? staffRows.map(row => ({ ...row, role: "teacher" })) :
    targetRole === "student" ? studentRows.map(row => ({ ...row, role: "student" })) :
    accountRows.filter(row => row.role === "school_admin").map(row => ({ ...row, role: "school_admin" }));
  const valid = selected.filter(row => row.phone && row.phone.replace(/[\\s()+-]/g, "").length >= 9);
  const deduped = [...new Map(valid.map(row => [row.phone!.replace(/[\\s()-]/g, ""), row])).values()];
  if (!deduped.length) return NextResponse.json({ error: "No active recipients with valid phone numbers were found. Add phone numbers to user profiles first." }, { status: 400 });

  const db = getDb();
  const campaign = await db.transaction(async tx => {
    const [created] = await tx.insert(smsCampaigns).values({
      schoolId: ctx.membership.schoolId, createdBy: ctx.userId, title, message, audience,
      targetRole: audience === "role" ? targetRole : null, status: "draft", recipientCount: deduped.length,
    }).returning({ id: smsCampaigns.id });
    await tx.insert(smsCampaignRecipients).values(deduped.map(row => ({
      campaignId: created.id, schoolId: ctx.membership.schoolId,
      recipientName: row.name, phone: row.phone!, role: row.role,
    })));
    return created;
  });
  return NextResponse.json({
    success: true, campaignId: campaign.id, recipients: deduped.length,
    status: "draft", message: "Campaign saved as a draft. SMS sending will be enabled after a provider is configured.",
  }, { status: 201 });
}
