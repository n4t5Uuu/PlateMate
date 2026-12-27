import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";

export const metadata: Metadata = { title: "Log In · PlateMate" };

export default function SignInPage() {
  return <AuthPage mode="sign-in" />;
}
