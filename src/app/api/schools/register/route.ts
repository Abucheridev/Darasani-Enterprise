import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { schoolGradeLevels, schoolMemberships, schools } from "@/lib/db/schema";

const allowedTypes = new Set(["public", "private", "international", "other"]);

function makeSlug(name: string) {
  const base = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 58);
  return `${base || "school"}-${crypto.randomUUID().slice(0, 8)}`;
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const allowedOrigin = new URL(process.env.BETTER_AUTH_URL || "https://darasani-enterprise.onrender.com").origin;
  if (origin && origin !== allowedOrigin) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Sign in before registering a school." }, { status: 401 });

  let input: { name?: unknown; county?: unknown; schoolType?: unknown; grades?: unknown };
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const name = typeof input.name === "string" ? input.name.trim() : "";
  const county = typeof input.county === "string" ? input.county.trim() : "";
  const schoolType = typeof input.schoolType === "string" ? input.schoolType : "private";
  const grades = Array.isArray(input.grades)
    ? [...new Set(input.grades.filter((grade): grade is number =>
        Number.isInteger(grade) && grade >= 4 && grade <= 12))]
    : [];

  if (name.length < 2 || name.length > 180) {
    return NextResponse.json({ error: "Enter a school name between 2 and 180 characters." }, { status: 400 });
  }
  if (county.length > 80 || !allowedTypes.has(schoolType)) {
    return NextResponse.json({ error: "Check the school details and try again." }, { status: 400 });
  }
  if (grades.length === 0 || grades.length > 9) {
    return NextResponse.json({ error: "Select at least one grade from Grade 4 to Grade 12." }, { status: 400 });
  }

  try {
    const school = await getDb().transaction(async (tx) => {
      const [created] = await tx.insert(schools).values({
        name,
        slug: makeSlug(name),
        county: county || null,
        schoolType: schoolType as "public" | "private" | "international" | "other",
        status: "pending",
      }).returning({ id: schools.id, name: schools.name });

      await tx.insert(schoolMemberships).values({
        schoolId: created.id,
        userId: session.user.id,
        role: "school_admin",
        status: "active",
      });

      await tx.insert(schoolGradeLevels).values(grades.map((grade) => ({
        schoolId: created.id,
        grade,
        label: `Grade ${grade}`,
        enabled: true,
      })));
      return created;
    });

    return NextResponse.json({ success: true, school: { id: school.id, name: school.name, status: "pending" } }, { status: 201 });
  } catch (error) {
    console.error("[school-registration] Failed to create school", {
      message: error instanceof Error ? error.message.slice(0, 180) : "Unknown error",
    });
    return NextResponse.json({ error: "We could not register the school. Please try again." }, { status: 500 });
  }
}
