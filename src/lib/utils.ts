export { cn } from "cn"

/** True when a key event comes from a text field, so global shortcuts should ignore it. */
export const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
