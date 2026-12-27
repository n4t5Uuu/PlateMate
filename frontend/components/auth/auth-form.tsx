"use client";

import { ClerkLoading, SignIn, SignUp } from "@clerk/nextjs";
import { Suspense, useEffect, useId, useRef, type RefObject } from "react";
import { useCapitalizedNames } from "./capitalize-names";
import { signInAppearance, signUpAppearance } from "./clerk-appearance";
import { SignUpPasswordFields } from "./sign-up-password";

export type AuthMode = "sign-in" | "sign-up";

const forms = {
  "sign-in": {
    heading: "Log In",
    ClerkForm: SignIn,
    appearance: signInAppearance,
  },
  "sign-up": {
    heading: "Create account",
    ClerkForm: SignUp,
    appearance: signUpAppearance,
  },
} as const;

const headingClasses = "mb-4 text-3xl font-medium tracking-tight";
// Shown on the server and while Clerk's script loads; holds the form's height so the sheet
// does not jump when it arrives.
const fallbackClasses = "min-h-[22rem] text-sm text-muted-foreground";

function FormFallback() {
  return (
    <p role="status" className={fallbackClasses}>
      Loading the form…
    </p>
  );
}

// Clerk's first log-in step has a password field that it hides until a password manager fills it.
// signInAppearance shows it; this puts it back in the tab order and the accessibility tree.
// shortcut: relies on Clerk's internal hidden row, check it when upgrading Clerk.
function useReachablePassword(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const reveal = () => {
      const row = root.querySelector(".cl-formFieldRow__password");
      row?.removeAttribute("aria-hidden");
      row?.querySelector("input")?.removeAttribute("tabindex");
    };
    reveal();
    const observer = new MutationObserver(reveal);
    observer.observe(root, {
      subtree: true,
      childList: true,
      attributeFilter: ["aria-hidden", "tabindex"],
    });
    return () => observer.disconnect();
  }, [ref]);
}

// Clerk's <SignIn /> and <SignUp /> read the URL (usePathname), so they must sit in <Suspense>
// (research R9). The heading stays outside it, so the server HTML still has the page's <h1>.
// A client component on purpose: a server useId() repeats across the routes Next keeps mounted.
export function AuthForm({ mode }: { mode: AuthMode }) {
  const { heading, ClerkForm, appearance } = forms[mode];
  const id = useId();
  const ref = useRef<HTMLElement>(null);
  useReachablePassword(ref);
  useCapitalizedNames(ref);
  return (
    <section ref={ref} aria-labelledby={`${id}-heading`}>
      <h1 id={`${id}-heading`} className={headingClasses}>
        {heading}
      </h1>
      <Suspense fallback={<FormFallback />}>
        <ClerkLoading>
          <FormFallback />
        </ClerkLoading>
        <ClerkForm appearance={appearance} />
      </Suspense>
      {mode === "sign-up" && <SignUpPasswordFields root={ref} />}
    </section>
  );
}

// What the sheet fades out while switching tabs. A second Clerk form must not mount on the other
// route's URL, so the leaving pane gets this heading-and-height stand-in instead.
export function AuthFormLeaving({ mode }: { mode: AuthMode }) {
  return (
    <section aria-hidden>
      <h1 className={headingClasses}>{forms[mode].heading}</h1>
      <div className={fallbackClasses} />
    </section>
  );
}
