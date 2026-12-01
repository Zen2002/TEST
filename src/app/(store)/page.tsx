import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 py-16">
      <div className="w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white p-10 text-center shadow-sm">
        <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
          TechSpace Thailand
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
          อุปกรณ์ Gadget &amp; Tech สไตล์มินิมอล
        </h1>
        <p className="mt-4 text-base text-zinc-600">
          คีย์บอร์ดไร้สาย หูฟังตัดเสียงรบกวน เมาส์ และอุปกรณ์จัดโต๊ะทำงานคุณภาพสูง
          พร้อมบริการจัดส่งทั่วประเทศไทย
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-xl bg-zinc-900 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
          >
            เข้าสู่ระบบ
          </Link>
          <Link
            href="/register"
            className="inline-flex items-center justify-center rounded-xl border border-zinc-300 bg-white px-6 py-3 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-50"
          >
            สมัครสมาชิก
          </Link>
        </div>
      </div>
    </main>
  );
}
