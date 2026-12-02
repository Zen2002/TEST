"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, X } from "lucide-react";

export function ForbiddenBanner() {
  const router = useRouter();
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  function handleDismiss() {
    setVisible(false);
    router.replace("/");
  }

  return (
    <div
      role="alert"
      data-testid="forbidden-banner"
      className="border-b border-rose-200 bg-rose-50"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 text-sm text-rose-800 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
          <span>
            คุณไม่มีสิทธิ์เข้าถึงหน้าผู้ดูแลระบบ (สำหรับผู้ดูแลระบบเท่านั้น)
          </span>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="ปิดการแจ้งเตือน"
          className="rounded-lg p-1 text-rose-700 transition-colors hover:bg-rose-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
