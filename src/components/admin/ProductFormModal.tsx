"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, ImageIcon, Loader2, X } from "lucide-react";

export interface AdminCategoryOption {
  id: string;
  name: string;
  slug: string;
}

export interface AdminProductItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  specs: Record<string, string>;
  price: number;
  stock: number;
  lowStockThreshold: number;
  imageUrl: string;
  featured: boolean;
  isActive: boolean;
  categoryId: string;
  category: AdminCategoryOption;
}

interface ProductFormModalProps {
  categories: AdminCategoryOption[];
  editingProduct: AdminProductItem | null;
  onClose: () => void;
  onSaved: () => void;
}

export function ProductFormModal({
  categories,
  editingProduct,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const [name, setName] = useState(editingProduct?.name ?? "");
  const [slug, setSlug] = useState(editingProduct?.slug ?? "");
  const [categoryId, setCategoryId] = useState(
    editingProduct?.categoryId ?? categories[0]?.id ?? ""
  );
  const [price, setPrice] = useState(
    editingProduct ? String(editingProduct.price) : ""
  );
  const [stock, setStock] = useState(
    editingProduct ? String(editingProduct.stock) : "10"
  );
  const [lowStockThreshold, setLowStockThreshold] = useState(
    editingProduct ? String(editingProduct.lowStockThreshold) : "5"
  );
  const [imageUrl, setImageUrl] = useState(
    editingProduct?.imageUrl ?? "/images/products/keychron-k2-pro.svg"
  );
  const [description, setDescription] = useState(
    editingProduct?.description ?? ""
  );
  const [specsText, setSpecsText] = useState(
    editingProduct && Object.keys(editingProduct.specs).length > 0
      ? JSON.stringify(editingProduct.specs, null, 2)
      : "{}"
  );
  const [featured, setFeatured] = useState(editingProduct?.featured ?? false);
  const [isActive, setIsActive] = useState(editingProduct?.isActive ?? true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const payload = {
        name,
        ...(slug.trim() ? { slug: slug.trim() } : {}),
        categoryId,
        price: Number(price),
        stock: Number(stock),
        lowStockThreshold: Number(lowStockThreshold),
        imageUrl,
        description,
        specs: specsText,
        featured,
        isActive,
      };

      const url = editingProduct
        ? `/api/admin/products/${editingProduct.id}`
        : "/api/admin/products";
      const method = editingProduct ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error?.message ?? "ไม่สามารถบันทึกข้อมูลสินค้าได้");
        return;
      }

      onSaved();
      onClose();
    } catch {
      setErrorMsg("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingProduct ? "แก้ไขสินค้า" : "เพิ่มสินค้าใหม่"}
      data-testid="product-form-modal"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
          <h2 className="text-lg font-bold text-zinc-900">
            {editingProduct ? "แก้ไขข้อมูลสินค้า" : "เพิ่มสินค้าใหม่"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            data-testid="product-form-error"
            className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <p>{errorMsg}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                ชื่อสินค้า *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                data-testid="product-input-name"
                placeholder="เช่น คีย์บอร์ดไร้สาย Keychron Q1 Pro"
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm focus:border-zinc-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Slug (ไม่บังคับ — สร้างอัตโนมัติ)
              </label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                data-testid="product-input-slug"
                placeholder="keychron-q1-pro"
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm font-mono focus:border-zinc-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                หมวดหมู่ *
              </label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                data-testid="product-input-category"
                className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm focus:border-zinc-900 focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                ราคา (บาท) *
              </label>
              <input
                type="number"
                required
                min={1}
                step={1}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                data-testid="product-input-price"
                placeholder="3890"
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm focus:border-zinc-900 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  สต็อก (ชิ้น) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  step={1}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  data-testid="product-input-stock"
                  className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm focus:border-zinc-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  เกณฑ์ใกล้หมด
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  step={1}
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(e.target.value)}
                  data-testid="product-input-threshold"
                  className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm focus:border-zinc-900 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Image URL + Live Preview */}
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              ลิงก์รูปภาพสินค้า (URL หรือ /images/...) *
            </label>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                type="text"
                required
                value={imageUrl}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  setPreviewError(false);
                }}
                data-testid="product-input-image"
                placeholder="/images/products/keychron-k2-pro.svg หรือ https://..."
                className="flex-1 rounded-xl border border-zinc-200 px-3.5 py-2 text-sm focus:border-zinc-900 focus:outline-none"
              />
              <div
                data-testid="product-image-preview"
                className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50"
              >
                {imageUrl.trim() && !previewError ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imageUrl}
                    alt="ตัวอย่างรูปสินค้า"
                    onError={() => setPreviewError(true)}
                    className="h-full w-full object-contain p-1"
                  />
                ) : (
                  <ImageIcon className="h-5 w-5 text-zinc-400" />
                )}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              รายละเอียดสินค้า *
            </label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              data-testid="product-input-description"
              placeholder="อธิบายจุดเด่นและคุณสมบัติหลักของสินค้า..."
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm focus:border-zinc-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              ข้อมูลสเปก (JSON Object)
            </label>
            <textarea
              rows={3}
              value={specsText}
              onChange={(e) => setSpecsText(e.target.value)}
              data-testid="product-input-specs"
              placeholder='{"การเชื่อมต่อ": "Bluetooth 5.1 / USB-C", "น้ำหนัก": "850 กรัม"}'
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 font-mono text-xs focus:border-zinc-900 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-6 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                data-testid="product-input-featured"
                className="h-4 w-4 rounded accent-zinc-900"
              />
              <span>แสดงในสินค้าแนะนำ (Featured)</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                data-testid="product-input-active"
                className="h-4 w-4 rounded accent-zinc-900"
              />
              <span>เปิดจำหน่ายหน้าร้าน</span>
            </label>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-zinc-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting}
              data-testid="product-form-submit"
              className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-5 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{editingProduct ? "บันทึกการแก้ไข" : "สร้างสินค้า"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
