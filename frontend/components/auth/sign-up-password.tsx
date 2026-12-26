"use client";

import { Check, Circle } from "lucide-react";
import { useEffect, useId, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

// shortcut: copies the Clerk instance's password rules for the hint (Clerk still enforces its own);
// change them here when the rules change in the Dashboard. The symbols are the set Clerk accepts.
const rules = [
  { label: "At least 8 characters", met: (p: string) => p.length >= 8 },
  { label: "One uppercase letter", met: (p: string) => /[A-Z]/.test(p) },
  { label: "One lowercase letter", met: (p: string) => /[a-z]/.test(p) },
  { label: "One number", met: (p: string) => /\d/.test(p) },
  {
    label: "One symbol, such as ! @ # $",
    met: (p: string) => /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/.test(p),
  },
];

const fieldsClasses = "flex flex-col gap-3 text-left";
const rulesClasses = "flex flex-col gap-1 text-[13px] text-muted-foreground";
const ruleClasses = "flex items-center gap-2";
const metClasses = "text-foreground";
const iconClasses = "size-3.5 shrink-0";
const labelClasses = "text-[13px]";
const inputClasses =
  "h-11 rounded-lg border-foreground bg-card px-3.5 focus-visible:ring-[3px] focus-visible:ring-ring";
const errorClasses = "min-h-5 text-[13px] text-destructive";
const matchClasses = "min-h-5 text-[13px] text-muted-foreground";

// Clerk's <SignUp /> has no confirm field, so this puts one (and the rules) under its password row,
// and stops the submit before Clerk sees it while the two differ.
// shortcut: relies on Clerk's .cl-formFieldRow__password, check it when upgrading Clerk.
export function SignUpPasswordFields({
  root,
}: {
  root: RefObject<HTMLElement | null>;
}) {
  const id = useId();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const host = document.createElement("div");
    const passwordValue = () =>
      section.querySelector<HTMLInputElement>('input[name="password"]')
        ?.value ?? "";
    const place = () => {
      const row = section.querySelector(".cl-formFieldRow__password");
      if (row && row.nextElementSibling !== host) row.after(host);
      setSlot(row ? host : null);
      setPassword(passwordValue());
      if (!row) {
        setConfirm("");
        setChecked(false);
      }
    };
    const track = () => setPassword(passwordValue());
    const guard = (event: Event) => {
      if (!(event.target as Element).contains(host)) return;
      const input = host.querySelector("input");
      if (input?.value === passwordValue()) return;
      event.preventDefault();
      event.stopPropagation();
      setChecked(true);
      input?.focus();
    };
    const observer = new MutationObserver(place);
    observer.observe(section, { subtree: true, childList: true });
    section.addEventListener("input", track, true);
    section.addEventListener("submit", guard, true);
    place();
    return () => {
      observer.disconnect();
      section.removeEventListener("input", track, true);
      section.removeEventListener("submit", guard, true);
      host.remove();
      setSlot(null);
    };
  }, [root]);

  if (!slot) return null;
  const matches = confirm !== "" && confirm === password;
  const mismatch = checked && confirm !== password;

  return createPortal(
    <div className={fieldsClasses}>
      <ul
        aria-label="Password requirements"
        aria-live="polite"
        className={rulesClasses}
      >
        {rules.map((rule) => {
          const met = rule.met(password);
          const Icon = met ? Check : Circle;
          return (
            <li key={rule.label} className={cn(ruleClasses, met && metClasses)}>
              <Icon aria-hidden className={iconClasses} />
              {rule.label}
              <span className="sr-only">{met ? ", met" : ", not met"}</span>
            </li>
          );
        })}
        <li className={ruleClasses}>
          <Circle aria-hidden className={iconClasses} />
          Not found in a data breach (checked when you continue)
        </li>
      </ul>
      <Label htmlFor={`${id}-confirm`} className={labelClasses}>
        Confirm password
      </Label>
      <Input
        id={`${id}-confirm`}
        type="password"
        autoComplete="new-password"
        placeholder="Type your password again"
        className={inputClasses}
        value={confirm}
        onChange={(event) => setConfirm(event.target.value)}
        onBlur={() => setChecked(confirm !== "")}
        aria-invalid={mismatch}
        aria-describedby={`${id}-status`}
      />
      <p
        id={`${id}-status`}
        role="status"
        className={mismatch ? errorClasses : matchClasses}
      >
        {mismatch ? "Passwords do not match." : matches && "Passwords match."}
      </p>
    </div>,
    slot,
  );
}
