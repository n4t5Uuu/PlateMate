"use client";

import { SignOutButton as ClerkSignOutButton } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";

const buttonClasses =
  "mt-8 h-11 w-full border-foreground focus-visible:ring-[3px] focus-visible:ring-ring";

// shortcut: temporary button on the mock account page; T052 replaces it with the header control.
export function SignOutButton() {
  return (
    <ClerkSignOutButton redirectUrl="/sign-in">
      <Button variant="outline" className={buttonClasses}>
        Sign out
      </Button>
    </ClerkSignOutButton>
  );
}
