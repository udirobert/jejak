import React from "react";
import { Drawer } from "vaul";

// The shared bottom sheet (docs/consumer-feel.md §7): Vaul-powered, so it
// drags, snaps and swipes-to-dismiss like every native sheet users know —
// with the journal skin (paper card, rule borders, ink handle). Replaces the
// bespoke spring-up drawers so "why" surfaces behave identically everywhere.
export default function JournalSheet({ open, onOpenChange, title = "Sheet", children }) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[60] bg-journal-ink/40" />
        <Drawer.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-[61] flex max-h-[92dvh] flex-col border border-journal-rule bg-journal-card shadow-[0_-18px_50px_-20px_rgba(30,27,22,0.45)] focus:outline-none"
        >
          <div className="mx-auto mt-3 h-1.5 w-12 shrink-0 bg-journal-rule" aria-hidden="true" />
          <Drawer.Title className="sr-only">{title}</Drawer.Title>
          <div className="overflow-y-auto scrollbar-hide">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
