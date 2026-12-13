import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { createHash } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { studentLoginEmail } from "@/lib/student-identity";
import { schoolInvitations, schools, students, staffProfiles, guardians, schoolMemberships } from "@/lib/db/schema";

export const dynamic = "force-dynamic";
type Params={params:Promise<{token:string}>};
async function findInvite(token:string){
 if(!/^[A-Za-z0-9_-]{30,100}$/.test(token)) return null;
 const hash=createHash("sha256").update(token).digest("hex");
 const [row]=await getDb().select({id:schoolInvitations.id,schoolId:schoolInvitations.schoolId,personType:schoolInvitations.personType,personId:schoolInvitations.personId,role:schoolInvitations.role,email:schoolInvitations.email,username:schoolInvitations.username,expiresAt:schoolInvitations.expiresAt,schoolName:schools.name})
 .from(schoolInvitations).innerJoin(schools,eq(schools.id,schoolInvitations.schoolId))
 .where(and(eq(schoolInvitations.tokenHash,hash),isNull(schoolInvitations.acceptedAt),isNull(schoolInvitations.revokedAt),gt(schoolInvitations.expiresAt,new Date()))).limit(1);
 if(!row) return null;
 let fullName="";
 let linkedUserId: string | null = null;\n if(row.personType==="student"){const [p]=await getDb().select({name:students.fullName,userId:students.userId}).from(students).where(and(eq(students.id,row.personId),eq(students.schoolId,row.schoolId))).limit(1);fullName=p?.name||"";linkedUserId=p?.userId||null;}
 if(row.personType==="staff"){const [p]=await getDb().select({name:staffProfiles.fullName,userId:staffProfiles.userId}).from(staffProfiles).where(and(eq(staffProfiles.id,row.personId),eq(staffProfiles.schoolId,row.schoolId))).limit(1);fullName=p?.name||"";linkedUserId=p?.userId||null;}
 if(row.personType==="guardian"){const [p]=await getDb().select({name:guardians.fullName,userId:guardians.userId}).from(guardians).where(and(eq(guardians.id,row.personId),eq(guardians.schoolId,row.schoolId))).limit(1);fullName=p?.name||"";linkedUserId=p?.userId||null;}
 return fullName?{...row,fullName,linkedUserId}:null;
}
export async function GET(_request:Request,{params}:Params){const {token}=await params;const row=await findInvite(token);if(!row)return NextResponse.json({error:"This invitation is invalid, expired, revoked or already used. Ask your school for a new link."},{status:404});return NextResponse.json({email:row.email,username:row.username,fullName:row.fullName,schoolName:row.schoolName,role:row.role,expiresAt:row.expiresAt,alreadyLinked:Boolean(row.linkedUserId)});}
export async function POST(_request:Request,{params}:Params){
 const session=await auth.api.getSession({headers:await headers()});if(!session)return NextResponse.json({error:"Create your account or sign in first."},{status:401});
 const {token}=await params;const invite=await findInvite(token);
 const identityMatches = invite?.personType === "student"
   ? Boolean(invite.username && session.user.email.toLowerCase() === studentLoginEmail(invite.username))
   : Boolean(invite?.email && invite.email.toLowerCase() === session.user.email.toLowerCase());
 if(!invite || !identityMatches || (invite.linkedUserId && invite.linkedUserId !== session.user.id))return NextResponse.json({error:"This invitation is invalid, expired, already used, or belongs to a different account."},{status:400});
 const db=getDb();
 try{await db.transaction(async tx=>{
  const hash=createHash("sha256").update(token).digest("hex");
  const [locked]=await tx.update(schoolInvitations).set({acceptedAt:new Date()}).where(and(eq(schoolInvitations.id,invite.id),eq(schoolInvitations.tokenHash,hash),isNull(schoolInvitations.acceptedAt),isNull(schoolInvitations.revokedAt),gt(schoolInvitations.expiresAt,new Date()))).returning({id:schoolInvitations.id});
  if(!locked)throw new Error("INVITE_USED");
  if(invite.personType==="student"){
   const [p]=await tx.update(students).set({userId:session.user.id}).where(and(eq(students.id,invite.personId),eq(students.schoolId,invite.schoolId),invite.linkedUserId?eq(students.userId,invite.linkedUserId):isNull(students.userId))).returning({id:students.id});
   if(!p)throw new Error("PERSON_MISSING");
  }else if(invite.personType==="staff"){
   const [p]=await tx.update(staffProfiles).set({userId:session.user.id}).where(and(eq(staffProfiles.id,invite.personId),eq(staffProfiles.schoolId,invite.schoolId),invite.linkedUserId?eq(staffProfiles.userId,invite.linkedUserId):isNull(staffProfiles.userId))).returning({id:staffProfiles.id});
   if(!p)throw new Error("PERSON_MISSING");
  }else{
   const [p]=await tx.update(guardians).set({userId:session.user.id}).where(and(eq(guardians.id,invite.personId),eq(guardians.schoolId,invite.schoolId),invite.linkedUserId?eq(guardians.userId,invite.linkedUserId):isNull(guardians.userId))).returning({id:guardians.id});
   if(!p)throw new Error("PERSON_MISSING");
  }
  await tx.insert(schoolMemberships).values({schoolId:invite.schoolId,userId:session.user.id,role:invite.role as "student"|"teacher"|"parent",status:"active"}).onConflictDoUpdate({target:[schoolMemberships.schoolId,schoolMemberships.userId,schoolMemberships.role],set:{status:"active"}});
 });return NextResponse.json({success:true,redirectTo:invite.role==="parent"?"/parent":invite.role==="teacher"?"/teacher":invite.role==="student"?"/student":"/dashboard"});}
 catch{return NextResponse.json({error:"Could not activate this school account. It may already be linked; contact your school administrator."},{status:400});}
}
