"use client";

import { useEffect, useState } from "react";

const pill =
  "rounded-full border border-line bg-background px-4 py-2 text-sm font-bold transition-colors hover:border-brand hover:text-brand";

export default function ShareButtons({
  url,
  title,
}: {
  url: string;
  title: string;
}) {
  const [canShare, setCanShare] = useState(false);
  const [copied, setCopied] = useState(false);

  // phones offer their own share menu
  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);

  const links = [
    { label: "WhatsApp", href: `https://wa.me/?text=${t}%20${u}` },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { label: "X", href: `https://twitter.com/intent/tweet?text=${t}&url=${u}` },
    { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
  ];

  const nativeShare = async () => {
    try {
      await navigator.share({ title, url });
    } catch {
      // the person closed the share menu: nothing to do
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard not available: the address is still in the browser bar
    }
  };

  return (
    <div className="flex flex-wrap gap-2.5">
      {canShare && (
        <button
          type="button"
          onClick={nativeShare}
          className="rounded-full bg-brand px-5 py-2 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
        >
          Share
        </button>
      )}
      {links.map((l) => (
        <a
          key={l.label}
          href={l.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Share on ${l.label} (opens in a new tab)`}
          className={pill}
        >
          {l.label}
        </a>
      ))}
      <button type="button" onClick={copy} className={pill} aria-live="polite">
        {copied ? "Link copied" : "Copy link"}
      </button>
    </div>
  );
}