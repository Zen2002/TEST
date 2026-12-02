import Link from "next/link";

const CATEGORY_LINKS = [
  { name: "คีย์บอร์ด", slug: "keyboards" },
  { name: "หูฟังและลำโพง", slug: "audio" },
  { name: "เมาส์และแผ่นรองโต๊ะ", slug: "mice" },
  { name: "อุปกรณ์จัดโต๊ะทำงาน", slug: "desk-setup" },
  { name: "อุปกรณ์ชาร์จและสายเชื่อมต่อ", slug: "chargers-cables" },
];

export function Footer() {
  return (
    <footer className="border-t border-zinc-200 bg-zinc-50">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-zinc-900"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900 text-xs font-bold text-white">
                TS
              </span>
              <span>TechSpace Thailand</span>
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-zinc-500">
              ร้านค้าออนไลน์คัดสรรคีย์บอร์ด หูฟัง อุปกรณ์ตั้งโต๊ะ และ Gadget
              คุณภาพสูงสไตล์มินิมอล จัดส่งทั่วประเทศไทย
            </p>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-900">
              หมวดหมู่สินค้า
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-zinc-600">
              {CATEGORY_LINKS.map((cat) => (
                <li key={cat.slug}>
                  <Link
                    href={`/products?category=${cat.slug}`}
                    className="transition-colors hover:text-zinc-900"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-900">
              บริการลูกค้า
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-zinc-600">
              <li>
                <Link
                  href="/products"
                  className="transition-colors hover:text-zinc-900"
                >
                  สินค้าทั้งหมด
                </Link>
              </li>
              <li>
                <Link
                  href="/cart"
                  className="transition-colors hover:text-zinc-900"
                >
                  ตะกร้าสินค้า
                </Link>
              </li>
              <li>
                <Link
                  href="/orders"
                  className="transition-colors hover:text-zinc-900"
                >
                  ประวัติคำสั่งซื้อ
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-zinc-200 pt-6 text-center text-xs text-zinc-500">
          © {new Date().getFullYear()} TechSpace Thailand. สงวนลิขสิทธิ์.
        </div>
      </div>
    </footer>
  );
}
