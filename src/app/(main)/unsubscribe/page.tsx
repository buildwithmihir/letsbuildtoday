import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "Unsubscribe",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const TOKEN = /^[0-9a-f]{48}$/;

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function UnsubscribePage({ searchParams }: Props) {
  const sp = await searchParams;
  const token = one(sp.token).trim().toLowerCase();
  const done = one(sp.done) === "1";

  // ---------- Server action: unsubscribe (only after the person presses the button) ----------
  async function unsubscribe(formData: FormData) {
    "use server";
    const t = String(formData.get("token") ?? "").trim().toLowerCase();
    if (TOKEN.test(t)) {
      await createAdminClient()
        .from("newsletter_subscribers")
        .update({ status: "unsubscribed", unsubscribed_at: new Date().toISOString() })
        .eq("token", t)
        .eq("status", "subscribed");
    }
    redirect("/unsubscribe?done=1");
  }

  let state: "done" | "ready" | "already" | "invalid" = "invalid";
  if (done) {
    state = "done";
  } else if (TOKEN.test(token)) {
    const { data } = await createAdminClient()
      .from("newsletter_subscribers")
      .select("status")
      .eq("token", token)
      .maybeSingle();
    if (data) state = data.status === "subscribed" ? "ready" : "already";
  }

  return (
    <section className="px-5 pb-8 pt-36 sm:px-8 lg:px-12 lg:pt-44">
      <div className="mx-auto max-w-xl rounded-[2rem] border border-line bg-card p-8 text-center sm:p-12">
        {state === "ready" && (
          <>
            <h1 className="font-heading text-3xl font-extrabold">Unsubscribe from updates?</h1>
            <p className="mt-3 text-muted">
              You will stop getting our email updates. You can subscribe again
              at any time.
            </p>
            <form action={unsubscribe} className="mt-8">
              <input type="hidden" name="token" value={token} />
              <button
                type="submit"
                className="rounded-full bg-brand px-8 py-3.5 text-[15px] font-bold text-white transition-colors hover:bg-brand-dark"
              >
                Yes, unsubscribe me
              </button>
            </form>
            <p className="mt-5">
              <Link href="/" className="text-sm font-bold text-brand underline-offset-4 hover:underline">
                No, keep me subscribed
              </Link>
            </p>
          </>
        )}
        {state === "done" && (
          <>
            <h1 className="font-heading text-3xl font-extrabold">You have been unsubscribed</h1>
            <p className="mt-3 text-muted">You will not get our email updates any more.</p>
          </>
        )}
        {state === "already" && (
          <>
            <h1 className="font-heading text-3xl font-extrabold">Already unsubscribed</h1>
            <p className="mt-3 text-muted">This email address is not on our update list.</p>
          </>
        )}
        {state === "invalid" && (
          <>
            <h1 className="font-heading text-3xl font-extrabold">This link is not valid</h1>
            <p className="mt-3 text-muted">
              Please use the unsubscribe link from our latest email, or write to
              us from the contact page.
            </p>
            <p className="mt-6">
              <Link href="/contact" className="font-bold text-brand underline-offset-4 hover:underline">
                Contact us
              </Link>
            </p>
          </>
        )}
      </div>
    </section>
  );
}