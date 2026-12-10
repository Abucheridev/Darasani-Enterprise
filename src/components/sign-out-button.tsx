"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export default function SignOutButton() {
  const router = useRouter();
  return <button className="quiet-button" onClick={async () => { await authClient.signOut(); router.push("/sign-in"); router.refresh(); }}>Sign out</button>;
}
