---
paths:
  - "frontend/**"
---

# Writing the frontend

For anyone writing code under `frontend/`. Design decisions are in `ui-ux.md`; general code rules are in `coding.md`.

- **Design basis.** `DESIGN.md` at the repo root is the design basis for every component: colors, typography, spacing, page sections and the component inventory. Read it before building or styling any component, and keep new components consistent with its tokens instead of adding new ones ad hoc. If it does not exist yet, follow the existing tokens in `frontend/app/globals.css`.
- **No long Tailwind strings inline in JSX.** Anything past a few utilities goes in a descriptive `const` above the component (for example `const navLinkClasses = "..."`) or into a cva variant. JSX should read as structure, not styling. See `src/components/navbar.tsx` and `src/components/ui/button.tsx` for the pattern.
- **Keep components small**, well under 150 lines. Reach for an existing primitive in `src/components/ui/` or `@base-ui/react` before writing a new one.
- **shadcn/ui is the main UI library.** Build every screen from shadcn components first; reach for something else only when shadcn has no equivalent. It is installed (`components.json`, `components/ui/`, `lib/utils.ts`).
- **Base UI, not Radix.** This repo is shadcn v4 on Base UI (`components.json` is `"base-nova"`). Never add `@radix-ui/*`. Add primitives with `npx shadcn@latest add <component>` and extend the generated source directly for one-off variants instead of wrapping it.
- `cn` (clsx and tailwind-merge) lives at `@/lib/utils`; use it for conditional classes.
- Use the `glass` utility (`src/app/globals.css`) for translucent surfaces; do not hand-roll `backdrop-filter`.
- **Next.js here has breaking changes.** Before writing Next code, read the relevant guide in `frontend/node_modules/next/dist/docs/`.
- **Buttons show a pointer.** Every enabled button, including Clerk's, uses `cursor: pointer` on hover. Tailwind v4 defaults buttons to the arrow cursor. `app/globals.css` sets this once in its base layer, so do not add `cursor-pointer` per component.
- **Capitalize every word.** All UI text shows a capital at the start of each word, sentences included. `app/globals.css` applies it to the page, buttons and placeholders (Clerk's too), so write source strings normally; write text CSS cannot reach (page `<title>`s) that way by hand. Show emails, usernames and other identifiers with `normal-case`. Person names are capitalized as they are typed (`components/auth/capitalize-names.ts`).
- Respect reduced motion, keyboard use, focus states and contrast, and check phone width.
- Do not touch backend, database or infra code. If a UI task needs an API or schema change, stop and report it instead of making it.
- Run `pnpm lint`, `pnpm build` and `pnpm --filter @platemate/frontend react-doctor`, and fix what they report at the cause.

## Before you hand off

A dev server hides what a production build shows, and these three defects were only found late in review and testing. For any change to a page or layout, check the built app, not `next dev`:

- Run `pnpm build`, start the build, and `curl` each changed route. The heading and the main content must be in the server HTML, with no `$RX` or `BAILOUT_TO_CLIENT` client-render marker. A Clerk form is the exception: Clerk draws it in the browser, so for those pages only the heading and the loading status must be there.
- Press Tab through every focusable control in a browser and read the computed focus style once transitions have finished: `outline-style` is not `none`, or a `box-shadow` ring is not transparent. Tailwind v4 `outline-none` removes the outline for good.
- When the change switches between routes on the client, check after each switch (tab click, back, forward): one visible h1, no duplicate ids, and a label click focuses its input.
- `pnpm format:check` passes.
- For an auth screen or anything else Clerk draws, check it once in a real browser with Clerk loaded. The tests hold Clerk back, so they miss a renamed Clerk class or a layout jump. To check sign-up without creating an account, abort `**/v1/client/sign_ups*`.
