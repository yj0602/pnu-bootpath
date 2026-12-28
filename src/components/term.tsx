import { useId, type ReactNode } from "react";
import { glossary, type GlossaryId } from "../lib/glossary";

// A word in the text that opens its definition. The browser handles focus, Escape, and outside clicks.
export function Term({ id, children }: { id: GlossaryId; children?: ReactNode }) {
  const noteId = useId();
  const { name, text } = glossary[id];
  return (
    <>
      <button type="button" className="term" popoverTarget={noteId}>{children ?? name}</button>
      <span id={noteId} popover="auto" className="term-note" role="note"><strong>{name}</strong>{text}</span>
    </>
  );
}
