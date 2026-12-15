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

function normalizeKenyanMobile(value: string | null | undefined): string | null {
  if (!value) return null;
  const digits = value.replace(/\D/g, "");
  let local = digits;
  if (digits.startsWith("254")) local = digits.slice(3);
  else if (digits.startsWith("0")) local = digits.slice(1);
  if (!/^[17]\d{8}$/.test(local)) return null;
  return `+254${local}`;
}

function maskPhone(phone: string) {
  return `+254••••••${phone.slice(-3)}`;
}

async function resolveRecipients(schoolId: string, audience: "all" | "role", targetRole: string | null) {
  const db = getDb();
  const [accountRows, guardianRows, staffRows, studentRows] = await Promise.all([
    db.select({ name: users.fullName, phone: users.phone, role: schoolMemberships.role })
      .from(schoolMemberships).innerJoin(users, eq(schoolMemberships.userId, users.id))
      .where(and(eq(schoolMemberships.schoolId, schoolId), eq(schoolMemberships.status, "active"))),
    db.select({ name: guardians.fullName, phone: guardians.phone })
      .from(guardians).where(eq(guardians.schoolId, schoolId)),
    db.select({ name: staffProfiles.fullName, phone: staffProfiles.phone })
      .from(staffProfiles).where(and(eq(staffProfiles.schoolId, schoolId), eq(staffProfiles.status, "active"))),
    db.select({ name: students.fullName, phone: users.phone })
      .from(students).innerJoin(users, eq(students.userId, users.id))
      .where(and(eq(students.schoolId, schoolId), eq(students.status, "active"))),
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

  const missingPhoneCount = selected.filter(row => !row.phone?.trim()).length;
  const normalized = selected.map(row => ({ ...row, normalizedPhone: normalizeKenyanMobile(row.phone) }));
  const invalidPhoneCount = normalized.filter(row => !!row.phone?.trim() && !row.normalizedPhone).length;
  const valid = normalized.filter((row): row is typeof row & { normalizedPhone: string } => !!row.normalizedPhone);
  const unique = [...new Map(valid.map(row => [row.normalizedPhone, row])).values()];
  const duplicateCount = valid.length - unique.length;
  return {
    recipients: unique.map(row => ({ name: row.name, phone: row.normalizedPhone, role: row.role })),
    selectedCount: selected.length,
    missingPhoneCount,
    invalidPhoneCount,
    duplicateCount,
    sample: unique.slice(0, 8).map(row => ({ name: row.name, phone: maskPhone(row.normalizedPhone), role: row.role })),
  };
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
  const action = body.action === "preview" ? "preview" : "save";
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const audience = body.audience === "role" ? "role" : body.audience === "all" ? "all" : "";
  const targetRole = typeof body.targetRole === "string" ? body.targetRole : null;
  if (!audience || (audience === "role" && !allowedRoles.includes(targetRole as typeof allowedRoles[number])))
    return NextResponse.json({ error: "Choose a valid recipient audience." }, { status: 400 });
  if (!message || message.length > 1000 || (action === "save" && (!title || title.length > 140)))
    return NextResponse.json({ error: action === "preview" ? "Enter a message of up to 1,000 characters to preview." : "Enter a campaign name and a message of up to 1,000 characters." }, { status: 400 });

  const resolved = await resolveRecipients(ctx.membership.schoolId, audience, audience === "role" ? targetRole : null);
  if (action === "preview") {
    return NextResponse.json({
      preview: {
        selectedCount: resolved.selectedCount,
        recipientCount: resolved.recipients.length,
        missingPhoneCount: resolved.missingPhoneCount,
        invalidPhoneCount: resolved.invalidPhoneCount,
        duplicateCount: resolved.duplicateCount,
        sample: resolved.sample,
      },
    }, { headers: { "Cache-Control": "no-store" } });
  }
  if (!resolved.recipients.length) return NextResponse.json({ error: "No recipients have valid Kenyan mobile numbers. Add or correct phone numbers first." }, { status: 400 });

  const db = getDb();
  const campaign = await db.transaction(async tx => {
    const [created] = await tx.insert(smsCampaigns).values({
      schoolId: ctx.membership.schoolId, createdBy: ctx.userId, title, message, audience,
      targetRole: audience === "role" ? targetRole : null, status: "draft", recipientCount: resolved.recipients.length,
    }).returning({ id: smsCampaigns.id });
    await tx.insert(smsCampaignRecipients).values(resolved.recipients.map(row => ({
      campaignId: created.id, schoolId: ctx.membership.schoolId,
      recipientName: row.name, phone: row.phone, role: row.role,
    })));
    return created;
  });
  return NextResponse.json({
    success: true, campaignId: campaign.id, recipients: resolved.recipients.length,
    status: "draft", message: "Campaign saved as a draft. No SMS messages were sent.",
  }, { status: 201 });
}
