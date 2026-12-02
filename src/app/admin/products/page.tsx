"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Loader2,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import { formatTHB, getStockStatus } from "@/lib/format";
import {
  ProductFormModal,
  type AdminCategoryOption,
  type AdminProductItem,
} from "@/components/admin/ProductFormModal";

export default function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProductItem[]>([]);
  const [categories, setCategories] = useState<AdminCategoryOption[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] =
    useState<AdminProductItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      if (categoryFilter) params.set("categoryId", categoryFilter);

      const [prodRes, catRes] = await Promise.all([
        fetch(`/api/admin/products?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/categories", { cache: "no-store" }),
      ]);

      const prodJson = await prodRes.json();
      const catJson = await catRes.json();

      if (!prodRes.ok) {
        setErrorMsg(prodJson?.error?.message ?? "ไม่สามารถโหลดสินค้าได้");
        return;
      }

      setProducts(prodJson.products ?? []);
      if (catRes.ok) {
        setCategories(catJson.categories ?? []);
      }
    } catch {
      setErrorMsg("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setLoading(false);
    }
  }, [searchQuery, categoryFilter]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  async function handleDelete(product: AdminProductItem) {
    if (deletingId) return;
    setDeletingId(product.id);
    setErrorMsg(null);
    setNoticeMsg(null);

    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error?.message ?? "ไม่สามารถลบสินค้าได้");
        return;
      }
      setNoticeMsg(data.message ?? "ดำเนินการลบสินค้าเรียบร้อยแล้ว");
      await fetchAll();
    } catch {
      setErrorMsg("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            จัดการสินค้าและสต็อก
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            เพิ่ม แก้ไข ลบสินค้า และตรวจสอบจำนวนคงเหลือในคลัง
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingProduct(null);
            setModalOpen(true);
          }}
          data-testid="admin-add-product-button"
          className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
        >
          <Plus className="h-4 w-4" />
          <span>เพิ่มสินค้าใหม่</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาชื่อสินค้า หรือ slug..."
            data-testid="admin-products-search"
            className="w-full rounded-xl border border-zinc-200 bg-white py-2 pl-9 pr-4 text-sm focus:border-zinc-900 focus:outline-none"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          data-testid="admin-products-category-filter"
          className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm focus:border-zinc-900 focus:outline-none"
        >
          <option value="">ทุกหมวดหมู่</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <p>{errorMsg}</p>
        </div>
      )}

      {noticeMsg && (
        <div
          data-testid="admin-products-notice"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
        >
          {noticeMsg}
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-zinc-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>กำลังโหลดรายการสินค้า...</span>
          </div>
        ) : products.length === 0 ? (
          <div className="py-16 text-center text-sm text-zinc-500">
            ไม่พบสินค้าที่ตรงกับเงื่อนไข
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm" data-testid="admin-products-table">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-600">
                <tr>
                  <th className="px-4 py-3">สินค้า</th>
                  <th className="px-4 py-3">หมวดหมู่</th>
                  <th className="px-4 py-3 text-right">ราคา</th>
                  <th className="px-4 py-3 text-right">สต็อก</th>
                  <th className="px-4 py-3">สถานะ</th>
                  <th className="px-4 py-3 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {products.map((product) => {
                  const stockInfo = getStockStatus(
                    product.stock,
                    product.lowStockThreshold
                  );
                  return (
                    <tr
                      key={product.id}
                      data-testid={`admin-product-row-${product.slug}`}
                      className="hover:bg-zinc-50/70"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-zinc-100 bg-zinc-50">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              className="h-full w-full object-contain p-1"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate font-medium text-zinc-900">
                                {product.name}
                              </p>
                              {product.featured && (
                                <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" />
                              )}
                            </div>
                            <p className="truncate font-mono text-xs text-zinc-400">
                              {product.slug}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-zinc-600">
                        {product.category.name}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-zinc-900">
                        {formatTHB(product.price)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${stockInfo.badgeClass}`}
                        >
                          {product.stock} ชิ้น
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {product.isActive ? (
                          <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                            เปิดขาย
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-500">
                            ปิดการขาย
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(product);
                              setModalOpen(true);
                            }}
                            data-testid={`edit-product-${product.slug}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>แก้ไข</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(product)}
                            disabled={deletingId === product.id}
                            data-testid={`delete-product-${product.slug}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>ลบ</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <ProductFormModal
          categories={categories}
          editingProduct={editingProduct}
          onClose={() => setModalOpen(false)}
          onSaved={() => {
            setNoticeMsg(
              editingProduct
                ? "อัปเดตข้อมูลสินค้าเรียบร้อยแล้ว"
                : "เพิ่มสินค้าใหม่เรียบร้อยแล้ว"
            );
            fetchAll();
          }}
        />
      )}
    </div>
  );
}
