"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import { createClient } from "@/lib/supabase/client";

export type Counts = { checkedIn: number; total: number };
export type CheckInResult = {
  ok: boolean;
  kind: "ok" | "already" | "not_found" | "wrong_event" | "cancelled" | "error";
  message: string;
  name?: string;
  detail?: string;
  counts?: Counts;
};
export type ScanEvent = { id: string; title: string; when: string };

type Props = {
  who: string;
  isAdmin: boolean;
  events: ScanEvent[];
  checkIn: (eventId: string, code: string) => Promise<CheckInResult>;
  counts: (eventId: string) => Promise<Counts>;
};

const LOOK: Record<CheckInResult["kind"], { box: string; title: string }> = {
  ok: { box: "bg-emerald-600", title: "Entry OK" },
  already: { box: "bg-amber-500", title: "Already checked in" },
  cancelled: { box: "bg-red-600", title: "Registration cancelled" },
  wrong_event: { box: "bg-red-600", title: "Wrong event" },
  not_found: { box: "bg-red-600", title: "Pass not found" },
  error: { box: "bg-red-600", title: "Problem" },
};

export default function ScanClient({
  who,
  isAdmin,
  events,
  checkIn,
  counts,
}: Props) {
  const router = useRouter();
  const [eventId, setEventId] = useState(events[0]?.id ?? "");
  const [tally, setTally] = useState<Counts | null>(null);
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [camOn, setCamOn] = useState(false);
  const [camError, setCamError] = useState("");
  const [manual, setManual] = useState("");
  const [busy, setBusy] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef(0);
  const lockRef = useRef(false); // true while a check runs (and a moment after)
  const lastRef = useRef({ code: "", at: 0 });
  const eventRef = useRef(eventId);

  useEffect(() => {
    eventRef.current = eventId;
  }, [eventId]);

  // the numbers of the chosen event
  useEffect(() => {
    if (!eventId) return;
    let live = true;
    counts(eventId)
      .then((c) => live && setTally(c))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [eventId, counts]);

  const submit = useCallback(
    async (raw: string) => {
      const id = eventRef.current;
      if (!id || lockRef.current) return;
      lockRef.current = true;
      setBusy(true);
      try {
        const res = await checkIn(id, raw);
        setResult(res);
        if (res.counts) setTally(res.counts);
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          navigator.vibrate(res.kind === "ok" ? 80 : [120, 60, 120]);
        }
      } catch {
        setResult({
          ok: false,
          kind: "error",
          message: "Network problem. Please try again.",
        });
      }
      setBusy(false);
      // a short pause so the same pass is not read twice
      setTimeout(() => {
        lockRef.current = false;
      }, 1800);
    },
    [checkIn],
  );

  const stopCamera = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamOn(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCamError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      video.srcObject = stream;
      await video.play();
      setCamOn(true);

      let lastTs = 0;
      const tick = (ts: number) => {
        // about 8 looks per second is enough and keeps the phone cool
        if (ts - lastTs > 120) {
          lastTs = ts;
          const v = videoRef.current;
          const canvas = canvasRef.current;
          if (
            v &&
            canvas &&
            v.readyState >= 2 &&
            v.videoWidth > 0 &&
            !lockRef.current
          ) {
            const w = 480;
            const h = Math.round((v.videoHeight / v.videoWidth) * w);
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, w, h);
              const img = ctx.getImageData(0, 0, w, h);
              const hit = jsQR(img.data, w, h, {
                inversionAttempts: "dontInvert",
              });
              if (hit?.data) {
                const now = Date.now();
                if (
                  hit.data !== lastRef.current.code ||
                  now - lastRef.current.at > 4000
                ) {
                  lastRef.current = { code: hit.data, at: now };
                  void submit(hit.data);
                }
              }
            }
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setCamError(
        "The camera could not be opened. Allow camera access in the browser, or type the code below.",
      );
    }
  }, [submit]);

  // switch the camera off when the page closes
  useEffect(() => () => stopCamera(), [stopCamera]);

  const signOut = async () => {
    stopCamera();
    await createClient().auth.signOut();
    router.replace("/admin/login");
    router.refresh();
  };

  const look = result ? LOOK[result.kind] : null;

  return (
    <div className="min-h-screen bg-foreground text-white">
      <header className="flex items-center justify-between gap-3 px-5 py-4">
        <div className="min-w-0">
          <p className="eyebrow text-sun">Entry scanner</p>
          <p className="truncate text-sm font-bold">{who}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {isAdmin && (
            <Link
              href="/admin/dashboard"
              className="rounded-full border border-white/30 px-4 py-2 text-sm font-bold hover:bg-white/10"
            >
              Admin
            </Link>
          )}
          <button
            type="button"
            onClick={signOut}
            className="rounded-full border border-white/30 px-4 py-2 text-sm font-bold hover:bg-white/10"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-5 pb-16">
        {events.length === 0 ? (
          <p className="mt-10 rounded-3xl border border-dashed border-white/30 px-6 py-12 text-center text-white/80">
            There is no event with registration to scan right now.
          </p>
        ) : (
          <>
            <label
              htmlFor="scan-event"
              className="mt-2 block text-sm font-bold text-white/70"
            >
              Event
            </label>
            <select
              id="scan-event"
              value={eventId}
              onChange={(e) => {
                setEventId(e.target.value);
                setResult(null);
                setTally(null);
              }}
              className="mt-2 w-full rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-[16px] text-white outline-none focus:border-sun"
            >
              {events.map((e) => (
                <option key={e.id} value={e.id} className="text-foreground">
                  {e.title} ({e.when})
                </option>
              ))}
            </select>

            <p className="mt-4 text-center" aria-live="polite">
              <span className="font-heading text-5xl font-extrabold text-sun">
                {tally ? tally.checkedIn : "-"}
              </span>
              <span className="text-xl font-bold text-white/70">
                {" "}
                / {tally ? tally.total : "-"} checked in
              </span>
            </p>

            {/* Camera */}
            <div className="relative mt-5 aspect-square overflow-hidden rounded-3xl bg-black">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              <canvas ref={canvasRef} className="hidden" />
              {!camOn && (
                <div className="absolute inset-0 flex items-center justify-center px-8 text-center text-white/70">
                  The camera is off
                </div>
              )}
              {camOn && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-10 rounded-2xl border-4 border-sun/80"
                />
              )}
            </div>

            {camError && (
              <p
                role="alert"
                className="mt-3 text-sm font-semibold text-red-300"
              >
                {camError}
              </p>
            )}

            <button
              type="button"
              onClick={camOn ? stopCamera : startCamera}
              className={`mt-4 w-full rounded-full px-6 py-4 text-[16px] font-bold transition-colors ${
                camOn
                  ? "border border-white/40 hover:bg-white/10"
                  : "bg-brand shadow-[0_10px_30px_-10px_rgba(226,89,15,0.7)] hover:bg-brand-dark"
              }`}
            >
              {camOn ? "Stop the camera" : "Start scanning"}
            </button>

            {/* Result */}
            <div aria-live="assertive" className="mt-5">
              {busy && <p className="text-center text-white/70">Checking…</p>}
              {result && look && !busy && (
                <div
                  className={`rounded-3xl px-6 py-6 text-center ${look.box}`}
                >
                  <p className="font-heading text-3xl font-extrabold">
                    {look.title}
                  </p>
                  {result.name && (
                    <p className="mt-2 text-xl font-bold">{result.name}</p>
                  )}
                  {result.detail && (
                    <p className="mt-1 text-white/90">{result.detail}</p>
                  )}
                  <p className="mt-2 text-sm font-semibold text-white/90">
                    {result.message}
                  </p>
                </div>
              )}
            </div>

            {/* Manual entry */}
            <form
              className="mt-6"
              onSubmit={(e) => {
                e.preventDefault();
                if (!manual.trim()) return;
                void submit(manual);
                setManual("");
              }}
            >
              <label
                htmlFor="scan-manual"
                className="block text-sm font-bold text-white/70"
              >
                Or type the registration ID
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  id="scan-manual"
                  value={manual}
                  onChange={(e) => setManual(e.target.value.toUpperCase())}
                  placeholder="REG-1A2B3C4D"
                  autoComplete="off"
                  className="min-w-0 flex-1 rounded-xl border border-white/25 bg-white/10 px-4 py-3 font-mono text-[16px] tracking-wider text-white outline-none placeholder:text-white/35 focus:border-sun"
                />
                <button
                  type="submit"
                  disabled={busy || !manual.trim()}
                  className="rounded-xl bg-white px-5 py-3 text-sm font-bold text-foreground disabled:opacity-50"
                >
                  Check
                </button>
              </div>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
