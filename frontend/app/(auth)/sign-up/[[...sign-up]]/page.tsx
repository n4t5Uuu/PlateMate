import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";

export const metadata: Metadata = { title: "Create Account · PlateMate" };

export default function SignUpPage() {
  return <AuthPage mode="sign-up" />;
}
