"use client";

import { Check, Share2 } from "lucide-react";
import { useState } from "react";

/** Sends a page to friends: with the window of the phone, or as a copied link. */
export function Share({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = location.origin + location.pathname;
    if (navigator.share) {
      // Closing the window again is not a mistake.
      await navigator.share({ title, url }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };
  return (
    <button type="button" onClick={share} className="ghost">
      {copied ? (
        <Check className="size-5" aria-hidden />
      ) : (
        <Share2 className="size-5" strokeWidth={1.9} aria-hidden />
      )}
      <span aria-live="polite">{copied ? "Link copied" : "Share"}</span>
    </button>
  );
}
