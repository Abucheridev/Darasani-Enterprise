import webpush from "web-push";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { pushPreferences, pushSubscriptions } from "@/lib/db/push-schema";
import { guardians, schoolMemberships, studentGuardians, students } from "@/lib/db/schema";

type PushPayload = { title: string; body: string; url?: string; tag?: string };

export async function sendSchoolPush(schoolId: string, userIds: string[], category: string, payload: PushPayload) {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey || !userIds.length) return { sent: 0, skipped: true };
  try {
    webpush.setVapidDetails("https://darasani-enterprise.onrender.com", publicKey, privateKey);
    const db = getDb();
    const subscriptions = await db.select({
      id: pushSubscriptions.id, userId: pushSubscriptions.userId,
      endpoint: pushSubscriptions.endpoint, p256dh: pushSubscriptions.p256dh, auth: pushSubscriptions.auth,
    }).from(pushSubscriptions).where(and(
      eq(pushSubscriptions.schoolId, schoolId), inArray(pushSubscriptions.userId, userIds),
    ));
    if (!subscriptions.length) return { sent: 0, skipped: false };
    const disabled = await db.select({ userId: pushPreferences.userId }).from(pushPreferences).where(and(
      eq(pushPreferences.schoolId, schoolId), eq(pushPreferences.category, category),
      eq(pushPreferences.enabled, false),
      inArray(pushPreferences.userId, [...new Set(subscriptions.map(item => item.userId))]),
    ));
    const disabledUsers = new Set(disabled.map(item => item.userId));
    const eligible = subscriptions.filter(item => !disabledUsers.has(item.userId));
    const results = await Promise.allSettled(eligible.map(async item => {
      try {
        await webpush.sendNotification({
          endpoint: item.endpoint, keys: { p256dh: item.p256dh, auth: item.auth },
        }, JSON.stringify(payload), { TTL: 3600 });
      } catch (error) {
        const statusCode = typeof error === "object" && error !== null && "statusCode" in error
          ? Number((error as { statusCode?: unknown }).statusCode) : 0;
        if (statusCode === 404 || statusCode === 410) {
          await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, item.id));
          return;
        }
        throw error;
      }
    }));
    const failed = results.filter(result => result.status === "rejected").length;
    if (failed) console.warn("[push] Some notification deliveries failed", { failed });
    return { sent: results.length - failed, skipped: false };
  } catch (error) {
    console.error("[push] Delivery could not be completed", {
      message: error instanceof Error ? error.message.slice(0, 160) : "Unknown error",
    });
    return { sent: 0, skipped: true };
  }
}

export async function sendStudentAndGuardianPush(schoolId: string, studentIds: string[], category: string, payload: PushPayload) {
  try {
    const ids = [...new Set(studentIds)];
    if (!ids.length) return { sent: 0, skipped: false };
    const db = getDb();
    const [studentRows, guardianRows] = await Promise.all([
      db.select({ userId: students.userId }).from(students).where(and(eq(students.schoolId, schoolId), inArray(students.id, ids))),
      db.select({ userId: guardians.userId }).from(studentGuardians)
        .innerJoin(guardians, eq(studentGuardians.guardianId, guardians.id))
        .where(and(eq(studentGuardians.schoolId, schoolId), inArray(studentGuardians.studentId, ids))),
    ]);
    const candidates = [...new Set([...studentRows.map(x => x.userId), ...guardianRows.map(x => x.userId)].filter((id): id is string => Boolean(id)))];
    if (!candidates.length) return { sent: 0, skipped: false };
    const memberships = await db.select({ userId: schoolMemberships.userId }).from(schoolMemberships).where(and(
      eq(schoolMemberships.schoolId, schoolId), eq(schoolMemberships.status, "active"), inArray(schoolMemberships.userId, candidates),
    ));
    return sendSchoolPush(schoolId, [...new Set(memberships.map(x => x.userId))], category, payload);
  } catch (error) {
    console.error("[push] Recipient lookup could not be completed", {
      message: error instanceof Error ? error.message.slice(0, 160) : "Unknown error",
    });
    return { sent: 0, skipped: true };
  }
}
