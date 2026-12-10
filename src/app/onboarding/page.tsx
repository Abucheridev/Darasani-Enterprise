import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { schoolMemberships } from "@/lib/db/schema";
import SchoolOnboardingForm from "@/components/school-onboarding-form";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");

  const existing = await getDb()
    .select({ id: schoolMemberships.id })
    .from(schoolMemberships)
    .where(eq(schoolMemberships.userId, session.user.id))
    .limit(1);

  if (existing.length > 0) redirect("/dashboard");
  return <SchoolOnboardingForm userName={session.user.name} />;
}
