// shortcut: copies the Clerk instance's password rules for the hint (Clerk still enforces its own);
// change them here when the rules change in the Dashboard. The symbols are the set Clerk accepts.
export const passwordRules = [
  { label: "At least 8 characters", met: (p: string) => p.length >= 8 },
  { label: "One uppercase letter", met: (p: string) => /[A-Z]/.test(p) },
  { label: "One lowercase letter", met: (p: string) => /[a-z]/.test(p) },
  { label: "One number", met: (p: string) => /\d/.test(p) },
  {
    label: "One symbol, such as ! @ # $",
    met: (p: string) => /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/.test(p),
  },
];
