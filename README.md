# TechSpace Thailand — Gadget & Tech E-Commerce

เว็บแอปพลิเคชันร้านค้าออนไลน์ขายสินค้า Gadget / Tech & Lifestyle (Single-Vendor E-Commerce) ภาษาไทย สกุลเงินบาท (`฿`) พร้อมหน้าร้าน (Storefront), ตะกร้าสินค้าแบบซิงก์ระหว่าง Guest/สมาชิก, ระบบชำระเงินจำลองพร้อมตัดสต็อกแบบ Atomic และระบบหลังบ้าน (Admin Portal)

---

## ฟีเจอร์หลัก

### 1. ระบบยืนยันตัวตนและสิทธิ์ผู้ใช้ (Auth & Roles)
- สมัครสมาชิก / เข้าสู่ระบบด้วย Email + Password (HTTP-only JWT Cookie ด้วย `bcryptjs` + `jose`)
- Edge Middleware ป้องกันเส้นทาง `/admin/*`, `/checkout/*`, `/orders/*`
- **Guest:** ดูสินค้า ค้นหา กรองสินค้า และหยิบใส่ตะกร้าได้ (`localStorage` และซิงก์เข้าบัญชีอัตโนมัติเมื่อล็อกอิน/สมัครสมาชิก)

### 2. หน้าร้าน (Storefront)
- **หน้าแรก (`/`):** Hero Banner, หมวดหมู่สินค้า 5 หมวด, และสินค้าแนะนำ
- **หน้ารายการสินค้า (`/products`):** ค้นหา, กรองตามหมวดหมู่/ช่วงราคา, เรียงลำดับ และ Pagination
- **หน้ารายละเอียดสินค้า (`/products/[slug]`):** ตารางสเปกสินค้า, ป้ายสถานะสต็อก (`มีสินค้า` / `ใกล้หมด` / `สินค้าหมด`), ตัวเลือกจำนวนจำกัดตามสต็อกจริง
- **ตะกร้าสินค้า (Cart Drawer & `/cart`):** ปรับจำนวน ลบสินค้า คำนวณยอดรวม
- **Checkout & ระบบชำระเงินจำลอง (`/checkout`):** เลือกชำระผ่าน **PromptPay QR จำลอง**, **บัตรเครดิตจำลอง**, หรือ **เก็บเงินปลายทาง (COD)** พร้อมปุ่มจำลองผลลัพธ์ **ชำระสำเร็จ / ไม่สำเร็จ** และตัดสต็อกแบบ Atomic ป้องกันสต็อกติดลบ
- **ประวัติการสั่งซื้อ (`/orders`, `/orders/[id]`):** กรองตามสถานะ, แถบแสดงขั้นตอนสถานะ (Order Status Stepper), ชำระเงินซ้ำกรณีจ่ายไม่สำเร็จ และยกเลิกคำสั่งซื้อ

### 3. ระบบหลังบ้าน (Admin Portal — `/admin`)
- **แดชบอร์ด (`/admin`):** 4 KPI Cards, กราฟยอดขายรายวัน (14 วัน) / รายเดือน (6 เดือน) โซนเวลาประเทศไทย (`Asia/Bangkok`), สินค้าขายดี 5 อันดับแรก และแจ้งเตือนสินค้าใกล้หมดสต็อก (Low Stock Alert)
- **จัดการสินค้า (`/admin/products`):** เพิ่ม/แก้ไข/ลบสินค้า, Image URL + Live Preview, แก้ไขสเปก JSON และ Soft-delete อัตโนมัติสำหรับสินค้าที่มีประวัติออเดอร์
- **จัดการคำสั่งซื้อ (`/admin/orders`):** ค้นหา/กรองตามสถานะ, อัปเดตสถานะตาม State Machine (`Pending` → `Paid` → `Processing` → `Shipped` → `Delivered` / `Cancelled`) พร้อมคืนสต็อกอัตโนมัติเมื่อยกเลิก

---

## Tech Stack
- **Framework:** Next.js 15 (App Router), React 19, TypeScript
- **Styling & Icons:** Tailwind CSS, Lucide React, Recharts
- **Database & ORM:** Prisma 6 + SQLite (WAL mode)
- **Auth & Validation:** `bcryptjs`, `jose`, `zod`
- **Testing:** Vitest (Unit & API Integration — 71 tests) + Playwright (E2E — 62 tests)

---

## บัญชี Demo (พร้อมใช้งานหลัง Seed)

| บทบาท | อีเมล | รหัสผ่าน |
|---|---|---|
| **Admin** | `admin@techstore.th` | `Admin1234!` |
| **Customer 1** | `customer@techstore.th` | `Customer1234!` |
| **Customer 2** | `suda@techstore.th` | `Customer1234!` |

---

## วิธีติดตั้งและรันโปรเจค

```bash
# 1. ติดตั้ง dependencies
npm install

# 2. สร้างไฟล์ .env จากตัวอย่าง
cp .env.example .env

# 3. สร้างตารางฐานข้อมูล SQLite และ Seed ข้อมูลตัวอย่าง (สินค้า 14 ชิ้น + ออเดอร์ย้อนหลัง 20 ออเดอร์)
npm run db:push
npm run db:seed

# 4. รัน Development Server
npm run dev
```

เปิดใช้งานได้ที่ `http://localhost:3000`

---

## คำสั่งตรวจสอบและทดสอบ

```bash
# ตรวจสอบ TypeScript
npm run typecheck

# รัน Unit & API Integration Tests (Vitest — ฐานข้อมูลทดสอบแยก prisma/test.db)
npm run test

# สร้าง Production Build
npm run build

# รัน E2E Tests (Playwright — ฐานข้อมูลทดสอบแยก prisma/e2e.db)
npm run test:e2e
```
