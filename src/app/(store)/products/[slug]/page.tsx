import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatTHB, parseProductSpecs } from "@/lib/format";
import { StockBadge } from "@/components/store/StockBadge";
import { AddToCartControls } from "@/components/store/AddToCartControls";

export const dynamic = "force-dynamic";

interface ProductDetailPageProps {
  params: Promise<{ slug: string }>;
}

export default async function ProductDetailPage({
  params,
}: ProductDetailPageProps) {
  const { slug: rawSlug } = await params;
  const slug = rawSlug?.trim();

  if (!slug) {
    notFound();
  }

  const product = await prisma.product.findFirst({
    where: {
      isActive: true,
      OR: [{ slug }, { id: slug }],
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
  });

  if (!product) {
    notFound();
  }

  const specs = parseProductSpecs(product.specs);
  const specEntries = Object.entries(specs);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav
        aria-label="เส้นทางนำทาง"
        className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500"
      >
        <Link href="/" className="hover:text-zinc-900">
          หน้าแรก
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href="/products" className="hover:text-zinc-900">
          สินค้าทั้งหมด
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link
          href={`/products?category=${product.category.slug}`}
          className="hover:text-zinc-900"
        >
          {product.category.name}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-medium text-zinc-900">{product.name}</span>
      </nav>

      {/* Main 2-Column PDP */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Image */}
        <div className="lg:col-span-6">
          <div className="flex aspect-square items-center justify-center overflow-hidden rounded-3xl border border-zinc-200 bg-zinc-50 p-10">
            <img
              src={product.imageUrl}
              alt={product.name}
              className="h-full w-full object-contain"
            />
          </div>
        </div>

        {/* Info & Purchase Controls */}
        <div className="flex flex-col lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={`/products?category=${product.category.slug}`}
              className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            >
              {product.category.name}
            </Link>
            <StockBadge
              stock={product.stock}
              lowStockThreshold={product.lowStockThreshold}
              showCount
            />
          </div>

          <h1
            data-testid="pdp-product-name"
            className="mt-4 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl"
          >
            {product.name}
          </h1>

          <p
            data-testid="pdp-product-price"
            className="mt-4 text-3xl font-semibold text-zinc-900"
          >
            {formatTHB(product.price)}
          </p>

          <p className="mt-5 text-sm leading-relaxed text-zinc-600 sm:text-base">
            {product.description}
          </p>

          <div className="mt-8 border-t border-zinc-200 pt-6">
            <AddToCartControls
              product={{
                id: product.id,
                name: product.name,
                slug: product.slug,
                price: product.price,
                stock: product.stock,
                lowStockThreshold: product.lowStockThreshold,
                imageUrl: product.imageUrl,
                isActive: product.isActive,
                category: product.category,
              }}
            />
          </div>

          {/* Specs Table */}
          <section
            aria-label="ข้อมูลจำเพาะ"
            data-testid="pdp-specs-section"
            className="mt-10 border-t border-zinc-200 pt-6"
          >
            <h2 className="text-base font-semibold text-zinc-900">
              ข้อมูลจำเพาะ (Specifications)
            </h2>
            {specEntries.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-500">
                ไม่มีข้อมูลสเปกเพิ่มเติม
              </p>
            ) : (
              <div className="mt-4 overflow-hidden rounded-2xl border border-zinc-200">
                <table className="w-full border-collapse text-sm">
                  <tbody className="divide-y divide-zinc-200">
                    {specEntries.map(([key, value]) => (
                      <tr key={key} className="bg-white">
                        <th
                          scope="row"
                          className="w-2/5 bg-zinc-50 px-4 py-3 text-left font-medium text-zinc-700"
                        >
                          {key}
                        </th>
                        <td className="px-4 py-3 text-zinc-900">{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className="mt-8">
            <Link
              href="/products"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>กลับไปหน้าสินค้าทั้งหมด</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
