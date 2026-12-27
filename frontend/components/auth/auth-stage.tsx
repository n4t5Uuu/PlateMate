"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import type { AuthMode } from "./auth-form";

export type Pane = { mode: AuthMode; node: ReactNode };

type AuthStageValue = {
  leavingPane: Pane | null;
  hasSwitched: boolean;
  // the height the last pane had when it was switched away from
  heldHeight: RefObject<number>;
  registerCurrentPane: (pane: Pane) => void;
  clearLeavingPane: () => void;
};

const AuthStageContext = createContext<AuthStageValue | null>(null);

export function useAuthStage() {
  const stage = useContext(AuthStageContext);
  if (!stage) throw new Error("useAuthStage must be used inside AuthStage");
  return stage;
}

const stageClasses =
  "auth-stage relative grid min-h-dvh items-start overflow-clip pb-8 pt-[26vw] md:py-8";
// The card scrolls inside itself, so the page never does; the height limit is the stage's padding.
const sheetClasses =
  "auth-sheet relative z-10 mx-4 w-auto max-w-[520px] max-h-[calc(100dvh-26vw-2rem)] min-h-80 overflow-y-auto rounded-[22px] border border-foreground bg-background px-6 py-7 [scrollbar-color:var(--muted-foreground)_transparent] [scrollbar-width:thin] md:mx-0 md:max-h-[calc(100dvh-4rem)] md:w-[520px] md:px-11 md:py-9";
const wordmarkClasses = "text-xl font-extrabold tracking-tight";

export function AuthStage({ children }: { children: ReactNode }) {
  const [leavingPane, setLeavingPane] = useState<Pane | null>(null);
  const [hasSwitched, setHasSwitched] = useState(false);
  const currentPane = useRef<Pane | null>(null);
  const heldHeight = useRef(0);
  const sheet = useRef<HTMLElement>(null);

  const registerCurrentPane = useCallback((pane: Pane) => {
    const previous = currentPane.current;
    currentPane.current = pane;
    if (previous && previous.mode !== pane.mode) {
      setHasSwitched(true);
      // the sheet scrolls inside itself; the other form starts at its top
      sheet.current?.scrollTo(0, 0);
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
        setLeavingPane(previous);
    }
  }, []);
  const clearLeavingPane = useCallback(() => setLeavingPane(null), []);
  const stage = useMemo(
    () => ({
      leavingPane,
      hasSwitched,
      heldHeight,
      registerCurrentPane,
      clearLeavingPane,
    }),
    [leavingPane, hasSwitched, registerCurrentPane, clearLeavingPane],
  );

  return (
    <AuthStageContext value={stage}>
      <div className={stageClasses}>
        <div aria-hidden className="auth-plane auth-plane-blue" />
        <div aria-hidden className="auth-plane auth-plane-red" />
        <div aria-hidden className="auth-plane auth-plane-yellow" />
        <main ref={sheet} className={sheetClasses}>
          <span className={wordmarkClasses}>PlateMate</span>
          {children}
        </main>
      </div>
    </AuthStageContext>
  );
}
