import { useEffect, type RefObject } from "react";

const nameFields = 'input[name="firstName"], input[name="lastName"]';
const wordStart = /(^|[\s-])(\p{Ll})/gu;

export function capitalizeWords(text: string) {
  return text.replace(
    wordStart,
    (_, before: string, letter: string) => before + letter.toUpperCase(),
  );
}

// Gives each word of a typed name a capital, so Clerk saves it that way. It runs in the capture
// phase, before Clerk reads the value, and uses the native setter so React still sees a change.
export function useCapitalizedNames(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const capitalize = (event: Event) => {
      const input = event.target as HTMLInputElement;
      if (!input.matches(nameFields) || (event as InputEvent).isComposing)
        return;
      const next = capitalizeWords(input.value);
      if (next === input.value) return;
      const { selectionStart, selectionEnd } = input;
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set?.call(input, next);
      input.setSelectionRange(selectionStart, selectionEnd);
    };
    // phone keyboards compose whole words, so settle the name when the field is left
    const settle = (event: Event) => {
      const input = event.target as HTMLInputElement;
      if (input.matches(nameFields))
        input.dispatchEvent(new Event("input", { bubbles: true }));
    };
    section.addEventListener("input", capitalize, true);
    section.addEventListener("focusout", settle);
    return () => {
      section.removeEventListener("input", capitalize, true);
      section.removeEventListener("focusout", settle);
    };
  }, [root]);
}
