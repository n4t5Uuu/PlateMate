"use client";

import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import type { AuthMode } from "./auth-form";
import { useAuthStage } from "./auth-stage";

const switchingPaneClasses = "auth-pane auth-pane-enter";
const restingPaneClasses = "auth-pane";
const leavingPaneClasses = "auth-pane auth-pane-exit";

// Clerk draws its form a few frames after the route switches. Until then the new pane keeps the
// height of the one it replaces, so the card does not shrink and grow back.
// shortcut: relies on Clerk's .cl-card, check it when upgrading Clerk.
function useHeldHeight(
  ref: RefObject<HTMLElement | null>,
  held: RefObject<number>,
) {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new MutationObserver(release);
    function release() {
      if (!element?.querySelector(".cl-card")) return;
      element.style.minHeight = "";
      observer.disconnect();
    }
    element.style.minHeight = `${held.current}px`;
    observer.observe(element, { subtree: true, childList: true });
    release();
    // runs before Next hides this route, so it still measures
    return () => {
      observer.disconnect();
      held.current = element.offsetHeight;
      element.style.minHeight = "";
    };
  }, [ref, held]);
}

export function AuthPane({
  mode,
  children,
  leaving,
}: {
  mode: AuthMode;
  children: ReactNode;
  // what the sheet fades out when switching away from this pane
  leaving: ReactNode;
}) {
  const {
    leavingPane,
    hasSwitched,
    heldHeight,
    registerCurrentPane,
    clearLeavingPane,
  } = useAuthStage();

  const gridRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  useHeldHeight(gridRef, heldHeight);

  // Next keeps the previous route mounted but hidden; drop the marker then, so the stage's
  // :has() rules only ever see the visible pane.
  useLayoutEffect(() => {
    const pane = paneRef.current;
    pane?.setAttribute("data-auth-mode", mode);
    registerCurrentPane({ mode, node: leaving });
    return () => pane?.removeAttribute("data-auth-mode");
  }, [registerCurrentPane, mode, leaving]);

  return (
    <div ref={gridRef} className="grid">
      <div
        ref={paneRef}
        className={hasSwitched ? switchingPaneClasses : restingPaneClasses}
        data-auth-mode={mode}
      >
        {children}
      </div>
      {leavingPane && (
        <div
          key={leavingPane.mode}
          className={leavingPaneClasses}
          inert
          onAnimationEnd={clearLeavingPane}
        >
          {leavingPane.node}
        </div>
      )}
    </div>
  );
}
