"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ViewerImage = { url: string; caption: string };

export default function GalleryViewer({
  images,
  title,
}: {
  images: ViewerImage[];
  title: string;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const touchX = useRef<number | null>(null);
  const isOpen = open !== null;

  const go = useCallback(
    (d: number) =>
      setOpen((i) => (i === null ? i : (i + d + images.length) % images.length)),
    [images.length]
  );

  const close = useCallback(() => {
    setOpen(null);
    lastFocus.current?.focus();
  }, []);

  // keys, page does not scroll behind, focus goes to the close button
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, close, go]);

  if (images.length === 0) return null;
  const current = open !== null ? images[open] : null;

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {images.map((im, i) => (
          <li key={im.url} className={i === 0 && images.length > 2 ? "col-span-2 row-span-2" : ""}>
            <button
              type="button"
              onClick={(e) => {
                lastFocus.current = e.currentTarget;
                setOpen(i);
              }}
              aria-label={`Open photo ${i + 1} of ${images.length}${im.caption ? `: ${im.caption}` : ""}`}
              className="group block h-full w-full overflow-hidden rounded-2xl border border-line bg-card"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={im.url}
                alt={im.caption || `${title}, photo ${i + 1}`}
                loading="lazy"
                className="aspect-[4/3] h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            </button>
          </li>
        ))}
      </ul>

      {current && open !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${title}, photo ${open + 1} of ${images.length}`}
          className="fixed inset-0 z-[100] flex flex-col bg-foreground/95"
          onClick={close}
          onTouchStart={(e) => {
            touchX.current = e.touches[0].clientX;
          }}
          onTouchEnd={(e) => {
            if (touchX.current === null) return;
            const dx = e.changedTouches[0].clientX - touchX.current;
            touchX.current = null;
            if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
          }}
        >
          <div className="flex items-center justify-between px-5 py-4 text-white" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm font-bold" aria-live="polite">
              {open + 1} / {images.length}
            </p>
            <button
              ref={closeRef}
              type="button"
              onClick={close}
              className="rounded-full border border-white/40 px-4 py-2 text-sm font-bold hover:bg-white/10"
            >
              Close
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4">
            {images.length > 1 && (
              <button
                type="button"
                aria-label="Previous photo"
                onClick={(e) => {
                  e.stopPropagation();
                  go(-1);
                }}
                className="absolute left-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-2xl text-white hover:bg-white/25"
              >
                ‹
              </button>
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current.url}
              alt={current.caption || `${title}, photo ${open + 1}`}
              onClick={(e) => e.stopPropagation()}
              className="max-h-full max-w-full rounded-xl object-contain"
            />
            {images.length > 1 && (
              <button
                type="button"
                aria-label="Next photo"
                onClick={(e) => {
                  e.stopPropagation();
                  go(1);
                }}
                className="absolute right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-2xl text-white hover:bg-white/25"
              >
                ›
              </button>
            )}
          </div>

          <div className="min-h-[3.5rem] px-6 py-4 text-center text-white" onClick={(e) => e.stopPropagation()}>
            {current.caption && <p className="mx-auto max-w-2xl text-[15px] font-semibold">{current.caption}</p>}
          </div>
        </div>
      )}
    </>
  );
}