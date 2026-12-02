import Link from "next/link";
import { PackageX, ArrowLeft } from "lucide-react";

export default function ProductNotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-24 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-500">
        <PackageX className="h-8 w-8" />
      </div>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-zinc-900">
        ไม่พบสินค้าที่คุณต้องการ
      </h1>
      <p className="mt-2 text-sm text-zinc-500">
        สินค้านี้อาจถูกปิดการจำหน่ายหรือลิงก์ไม่ถูกต้อง
      </p>
      <Link
        href="/products"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>กลับไปเลือกดูสินค้าทั้งหมด</span>
      </Link>
    </div>
  );
}
