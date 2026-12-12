import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { schoolMemberships, students, staffProfiles, guardians, schoolInvitations } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
 const session=await auth.api.getSession({headers:await headers()}); if(!session)return NextResponse.json({error:"Sign in to continue."},{status:401});
 const [m]=await getDb().select({schoolId:schoolMemberships.schoolId,role:schoolMemberships.role}).from(schoolMemberships).where(and(eq(schoolMemberships.userId,session.user.id),eq(schoolMemberships.status,"active"))).limit(1);
 if(!m||m.role!=="school_admin")return NextResponse.json({error:"Only school administrators can view invitations."},{status:403});
 const invitations=await getDb().select({id:schoolInvitations.id,personType:schoolInvitations.personType,personId:schoolInvitations.personId,email:schoolInvitations.email,username:schoolInvitations.username,expiresAt:schoolInvitations.expiresAt,acceptedAt:schoolInvitations.acceptedAt,revokedAt:schoolInvitations.revokedAt,createdAt:schoolInvitations.createdAt}).from(schoolInvitations).where(eq(schoolInvitations.schoolId,m.schoolId)).orderBy(desc(schoolInvitations.createdAt));
 return NextResponse.json({invitations},{headers:{"Cache-Control":"no-store"}});
}
export async function DELETE(request:Request) {
 const session=await auth.api.getSession({headers:await headers()}); if(!session)return NextResponse.json({error:"Sign in to continue."},{status:401});
 const [m]=await getDb().select({schoolId:schoolMemberships.schoolId,role:schoolMemberships.role}).from(schoolMemberships).where(and(eq(schoolMemberships.userId,session.user.id),eq(schoolMemberships.status,"active"))).limit(1);
 if(!m||m.role!=="school_admin")return NextResponse.json({error:"Only school administrators can revoke invitations."},{status:403});
 let input:{invitationId?:string};try{input=await request.json();}catch{return NextResponse.json({error:"Invalid request."},{status:400});}
 if(!input.invitationId)return NextResponse.json({error:"Choose an invitation."},{status:400});
 const [row]=await getDb().update(schoolInvitations).set({revokedAt:new Date()}).where(and(eq(schoolInvitations.id,input.invitationId),eq(schoolInvitations.schoolId,m.schoolId),isNull(schoolInvitations.acceptedAt),isNull(schoolInvitations.revokedAt))).returning({id:schoolInvitations.id});
 if(!row)return NextResponse.json({error:"Invitation is already accepted, expired, revoked or unavailable."},{status:409});
 return NextResponse.json({success:true});
}
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const db = getDb();
  const [membership] = await db.select({ schoolId: schoolMemberships.schoolId, role: schoolMemberships.role })
    .from(schoolMemberships).where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership || membership.role !== "school_admin") return NextResponse.json({ error: "Only school administrators can issue invitations." }, { status: 403 });
  let input: { personType?: string; personId?: string };
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const type = input.personType;
  const id = input.personId;
  if (!id || !["student","staff","guardian"].includes(type || "")) return NextResponse.json({ error: "Choose a valid school person." }, { status: 400 });
  let email: string | null = null, username: string | null = null, role: "student" | "teacher" | "parent", personName = "";
  if (type === "student") {
    const [p] = await db.select({ username: students.username, name: students.fullName, userId: students.userId }).from(students)
      .where(and(eq(students.id,id),eq(students.schoolId,membership.schoolId))).limit(1);
    if (!p) return NextResponse.json({error:"Learner record not found."},{status:404});
    username=p.username; personName=p.name; role="student";
    if (p.userId) return NextResponse.json({error:"This learner already has a portal account."},{status:409});
  } else if (type === "staff") {
    const [p] = await db.select({ email: staffProfiles.email, name: staffProfiles.fullName, userId: staffProfiles.userId, category: staffProfiles.category, status: staffProfiles.status }).from(staffProfiles)
      .where(and(eq(staffProfiles.id,id),eq(staffProfiles.schoolId,membership.schoolId))).limit(1);
    if (!p) return NextResponse.json({error:"Staff record not found."},{status:404});
    if(p.category!=="teaching") return NextResponse.json({error:"Only teaching staff can receive a teacher workspace invitation at this time."},{status:400});
    if(p.status!=="active") return NextResponse.json({error:"Only active staff can be invited."},{status:400});
    if(p.userId) return NextResponse.json({error:"This staff member already has a portal account."},{status:409});
    email=p.email; personName=p.name; role="teacher";
  } else {
    const [p] = await db.select({ email: guardians.email, name: guardians.fullName, userId: guardians.userId }).from(guardians)
      .where(and(eq(guardians.id,id),eq(guardians.schoolId,membership.schoolId))).limit(1);
    if (!p) return NextResponse.json({error:"Guardian record not found."},{status:404});
    if(p.userId) return NextResponse.json({error:"This guardian already has a portal account."},{status:409});
    email=p.email; personName=p.name; role="parent";
  }
  if (role === "student" && (!username || !/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username)))
    return NextResponse.json({error:"Assign this learner a valid username before generating the sign-in link."},{status:400});
  if (role !== "student" && (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))
    return NextResponse.json({error:"Add a valid email address to this person's school record first."},{status:400});
  const token=randomBytes(32).toString("base64url");
  const tokenHash=createHash("sha256").update(token).digest("hex");
  await db.update(schoolInvitations).set({revokedAt:new Date()}).where(and(eq(schoolInvitations.schoolId,membership.schoolId),eq(schoolInvitations.personType,type!),eq(schoolInvitations.personId,id),isNull(schoolInvitations.acceptedAt),isNull(schoolInvitations.revokedAt)));
  await db.insert(schoolInvitations).values({schoolId:membership.schoolId,personType:type!,personId:id,role,email:email?.toLowerCase() ?? null,username,tokenHash,expiresAt:new Date(Date.now()+7*24*60*60*1000)});
  const base=process.env.BETTER_AUTH_URL || new URL(request.url).origin;
  return NextResponse.json({success:true,personName,email,username,invitationUrl:base+"/invitation/"+token,expiresInDays:7});
}
