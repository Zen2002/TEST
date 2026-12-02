import Link from "next/link";
import { ArrowRight, ShieldCheck, Truck, Sparkles } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { ProductCard } from "@/components/store/ProductCard";
import { ForbiddenBanner } from "@/components/store/ForbiddenBanner";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<{ error?: string | string[] }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const sp = await searchParams;
  const errorParam = Array.isArray(sp.error) ? sp.error[0] : sp.error;

  const [categories, featuredProducts] = await Promise.all([
    prisma.category.findMany({
      orderBy: [{ createdAt: "asc" }, { name: "asc" }],
      include: {
        _count: {
          select: {
            products: {
              where: { isActive: true },
            },
          },
        },
      },
    }),
    prisma.product.findMany({
      where: {
        isActive: true,
        featured: true,
      },
      include: {
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
      orderBy: [{ createdAt: "asc" }],
      take: 6,
    }),
  ]);

  return (
    <div>
      {errorParam === "forbidden" && <ForbiddenBanner />}

      {/* Hero Section */}
      <section className="border-b border-zinc-200 bg-zinc-50/70">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700">
              <Sparkles className="h-3.5 w-3.5 text-zinc-900" />
              <span>TechSpace Thailand — คัดสรรเพื่อโต๊ะทำงานยุคใหม่</span>
            </p>
            <h1 className="mt-5 text-4xl font-semibold tracking-tight text-zinc-900 sm:text-5xl">
              อัปเกรดพื้นที่ทำงานด้วย Gadget สไตล์มินิมอล
            </h1>
            <p className="mt-4 text-base leading-relaxed text-zinc-600 sm:text-lg">
              คีย์บอร์ดเมคานิคอล หูฟังตัดเสียงรบกวน เมาส์เออร์โกโนมิกส์
              และอุปกรณ์จัดโต๊ะทำงานคุณภาพระดับพรีเมียม พร้อมส่งทั่วประเทศไทย
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/products"
                data-testid="hero-shop-all"
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
              >
                <span>เลือกซื้อสินค้าทั้งหมด</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#featured-products"
                className="inline-flex items-center rounded-xl border border-zinc-300 bg-white px-6 py-3 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-100"
              >
                ดูสินค้าแนะนำ
              </a>
            </div>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-4 border-t border-zinc-200 pt-8 sm:grid-cols-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-zinc-200 text-zinc-900">
                <Truck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-zinc-900">
                  จัดส่งฟรีทั่วประเทศ
                </p>
                <p className="text-xs text-zinc-500">
                  แพ็กอย่างดี พร้อมติดตามพัสดุทุกออเดอร์
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-zinc-200 text-zinc-900">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-zinc-900">
                  สินค้าแท้รับประกันศูนย์ไทย
                </p>
                <p className="text-xs text-zinc-500">
                  มั่นใจคุณภาพและบริการหลังการขาย
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-zinc-200 text-zinc-900">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-zinc-900">
                  ดีไซน์มินิมอลคัดสรรพิเศษ
                </p>
                <p className="text-xs text-zinc-500">
                  ลงตัวกับทุกสไตล์โต๊ะทำงานสมัยใหม่
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-zinc-900">
              หมวดหมู่สินค้า
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              เลือกชมอุปกรณ์ตามหมวดหมู่ที่คุณต้องการ
            </p>
          </div>
          <Link
            href="/products"
            className="text-sm font-medium text-zinc-700 hover:text-zinc-900 hover:underline"
          >
            ดูทั้งหมด →
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/products?category=${cat.slug}`}
              data-testid={`home-category-${cat.slug}`}
              className="group flex flex-col items-center rounded-2xl border border-zinc-200 bg-white p-5 text-center transition-all hover:border-zinc-300 hover:shadow-sm"
            >
              <div className="flex h-20 w-20 items-center justify-center rounded-xl bg-zinc-50 p-3">
                {cat.imageUrl ? (
                  <img
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <span className="text-xs font-semibold text-zinc-400">
                    TS
                  </span>
                )}
              </div>
              <h3 className="mt-3 text-sm font-semibold text-zinc-900">
                {cat.name}
              </h3>
              <p className="mt-0.5 text-xs text-zinc-500">
                {cat._count.products} รายการ
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Products Section */}
      <section
        id="featured-products"
        className="border-t border-zinc-100 bg-zinc-50/40"
      >
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-zinc-900">
                สินค้าแนะนำ
              </h2>
              <p className="mt-1 text-sm text-zinc-500">
                ไอเทมยอดนิยมที่เราคัดสรรมาเพื่อคุณโดยเฉพาะ
              </p>
            </div>
            <Link
              href="/products"
              className="inline-flex items-center gap-1 text-sm font-medium text-zinc-700 hover:text-zinc-900 hover:underline"
            >
              <span>ดูสินค้าทั้งหมด</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
