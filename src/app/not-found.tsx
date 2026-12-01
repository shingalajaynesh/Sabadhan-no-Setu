import Link from "next/link";
import { Footer, LogoStrip, TopBar } from "@/components/Brand";

export default function NotFound() {
  return (
    <>
      <TopBar />
      <main className="page-in mx-auto max-w-xl px-5 py-16 text-center">
        <LogoStrip size={34} />
        <h1 className="mt-12 font-display text-3xl font-semibold text-teal-900">આ પેજ મળ્યું નથી</h1>
        <p className="mt-3 text-muted">Link ખોટી હોઈ શકે છે. તમારો Pass શોધવા માટે mobile number વાપરો.</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/track" className="btn-press rounded-md bg-teal-800 px-6 py-3 font-semibold text-white hover:bg-teal-900">
            મારો Pass શોધો
          </Link>
          <Link href="/" className="rounded-md px-6 py-3 font-medium text-teal-800 hover:underline">
            Home page
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
