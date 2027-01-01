"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

/** A window over the page. On a phone it comes up from the bottom, where the thumb is. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}
      className="sheet bg-panel text-text"
    >
      <div className="flex items-center justify-between gap-4 pb-3">
        <h2 className="text-2xl">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="bg-raised -mr-1 grid size-10 place-content-center rounded-full"
        >
          <X className="size-5" />
        </button>
      </div>
      {open && children}
    </dialog>
  );
}
