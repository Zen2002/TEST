import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function daysAgoBangkok(days: number, hourBkk = 14): Date {
  const now = new Date();
  const utcMs = now.getTime() - days * 24 * 60 * 60 * 1000;
  const d = new Date(utcMs);
  d.setUTCHours(hourBkk - 7, 15, 0, 0);
  return d;
}

function monthsAgoBangkok(months: number, dayOfMonth = 12, hourBkk = 15): Date {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() - months;
  return new Date(Date.UTC(y, m, dayOfMonth, hourBkk - 7, 30, 0, 0));
}

async function main() {
  await prisma.$queryRawUnsafe("PRAGMA busy_timeout = 5000;");
  await prisma.$queryRawUnsafe("PRAGMA journal_mode = WAL;");

  // 1. Demo Accounts (3 Users)
  const adminPasswordHash = await bcrypt.hash("Admin1234!", 10);
  const customerPasswordHash = await bcrypt.hash("Customer1234!", 10);

  const adminUser = await prisma.user.upsert({
    where: { email: "admin@techstore.th" },
    update: {
      name: "ผู้ดูแลระบบ TechStore",
      role: "ADMIN",
    },
    create: {
      email: "admin@techstore.th",
      passwordHash: adminPasswordHash,
      name: "ผู้ดูแลระบบ TechStore",
      role: "ADMIN",
    },
  });

  const somchaiUser = await prisma.user.upsert({
    where: { email: "customer@techstore.th" },
    update: {
      name: "สมชาย ใจดี",
      role: "CUSTOMER",
    },
    create: {
      email: "customer@techstore.th",
      passwordHash: customerPasswordHash,
      name: "สมชาย ใจดี",
      role: "CUSTOMER",
    },
  });

  const sudaUser = await prisma.user.upsert({
    where: { email: "suda@techstore.th" },
    update: {
      name: "สุดา รักเทคโนโลยี",
      role: "CUSTOMER",
    },
    create: {
      email: "suda@techstore.th",
      passwordHash: customerPasswordHash,
      name: "สุดา รักเทคโนโลยี",
      role: "CUSTOMER",
    },
  });

  // 2. Categories (5 Categories)
  const categoryDefs = [
    {
      slug: "keyboards",
      name: "คีย์บอร์ด",
      description: "คีย์บอร์ด Mechanical และ Low-Profile สำหรับทำงานและเล่นเกม",
      imageUrl: "/images/products/keychron-k2-pro.svg",
    },
    {
      slug: "audio",
      name: "หูฟังและลำโพง",
      description: "หูฟังตัดเสียงรบกวน หูฟังไร้สาย และลำโพงสตูดิโอมอนิเตอร์",
      imageUrl: "/images/products/sony-wh1000xm5.svg",
    },
    {
      slug: "mice",
      name: "เมาส์และแผ่นรองโต๊ะ",
      description: "เมาส์ไร้สายเพื่อสุขภาพ เมาส์เกมมิ่ง และแผ่นรองโต๊ะหนังวีแกน",
      imageUrl: "/images/products/logitech-mx-master-3s.svg",
    },
    {
      slug: "desk-setup",
      name: "อุปกรณ์จัดโต๊ะทำงาน",
      description: "โคมไฟติดหน้าจอ ฮับ USB-C และแท่นวางโน้ตบุ๊กสไตล์มินิมอล",
      imageUrl: "/images/products/benq-screenbar-halo.svg",
    },
    {
      slug: "chargers-cables",
      name: "อุปกรณ์ชาร์จและสายเชื่อมต่อ",
      description: "หัวชาร์จเร็ว GaN กำลังไฟสูงและสายชาร์จถักมาตรฐาน USB-C",
      imageUrl: "/images/products/anker-prime-100w-gan.svg",
    },
  ] as const;

  const categoryMap = new Map<string, string>();
  for (const cat of categoryDefs) {
    const saved = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        imageUrl: cat.imageUrl,
      },
      create: {
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        imageUrl: cat.imageUrl,
      },
    });
    categoryMap.set(cat.slug, saved.id);
  }

  // 3. Products (14 Products — 6 Featured, 3 Low-Stock, 1 Out-of-Stock)
  const productDefs = [
    {
      slug: "keychron-k2-pro",
      name: "คีย์บอร์ดไร้สาย Keychron K2 Pro Mechanical",
      categorySlug: "keyboards",
      description:
        "คีย์บอร์ดไร้สาย Mechanical ขนาด 75% รองรับ QMK/VIA ปรับแต่งปุ่มได้อิสระ เชื่อมต่อได้สูงสุด 3 อุปกรณ์ พร้อมโฟมซับเสียงและคีย์แคป PBT ทนทาน",
      specs: {
        การเชื่อมต่อ: "Bluetooth 5.1 / USB-C",
        "ขนาด Layout": "75% (84 ปุ่ม)",
        สวิตช์: "Keychron K Pro Brown (Hot-Swappable)",
        แบตเตอรี่: "4,000 mAh",
        รองรับระบบ: "macOS / Windows / Linux",
      },
      price: 3890,
      stock: 18,
      featured: true,
    },
    {
      slug: "nuphy-air75-v2",
      name: "คีย์บอร์ด Low-Profile NuPhy Air75 V2",
      categorySlug: "keyboards",
      description:
        "คีย์บอร์ด Mechanical ทรงบางพิเศษ Low-Profile ดีไซน์มินิมอล น้ำหนักเบา พกพาสะดวก วางบนโน้ตบุ๊กได้พอดี รองรับการเชื่อมต่อ 3 โหมดและ QMK/VIA",
      specs: {
        การเชื่อมต่อ: "2.4GHz / Bluetooth 5.1 / USB-C",
        "ขนาด Layout": "75% Low-Profile",
        สวิตช์: "Gateron Low-Profile 2.0",
        ความบาง: "13.5 มม.",
        แบตเตอรี่: "4,000 mAh",
      },
      price: 4490,
      stock: 3, // Low Stock
      featured: true,
    },
    {
      slug: "akko-5075b-plus",
      name: "คีย์บอร์ด Akko 5075B Plus Gasket RGB",
      categorySlug: "keyboards",
      description:
        "คีย์บอร์ดโครงสร้าง Gasket Mount ให้สัมผัสการพิมพ์นุ่มนวล เสียงทุ้มสะอาด มาพร้อมปุ่มหมุนปรับระดับเสียงอะลูมิเนียมและไฟ South-facing RGB",
      specs: {
        การเชื่อมต่อ: "2.4GHz / Bluetooth 5.0 / USB-C",
        โครงสร้าง: "Gasket Mount + ปุ่มหมุนปรับเสียง",
        สวิตช์: "Akko V3 Cream Yellow Pro",
        "ไฟ RGB": "South-facing Per-key RGB",
        แบตเตอรี่: "3,000 mAh",
      },
      price: 2990,
      stock: 14,
      featured: false,
    },
    {
      slug: "sony-wh1000xm5",
      name: "หูฟังตัดเสียงรบกวน Sony WH-1000XM5",
      categorySlug: "audio",
      description:
        "หูฟังครอบหูระดับเรือธงพร้อมระบบตัดเสียงรบกวนอัจฉริยะ ไมโครโฟน 8 ตัว เสียงคมชัดใสสมจริง น้ำหนักเบา สวมใส่สบายตลอดวัน ใช้งานต่อเนื่องได้สูงสุด 30 ชั่วโมง",
      specs: {
        การตัดเสียงรบกวน: "Dual Noise Sensor + Auto NC Optimizer",
        ไดรเวอร์: "30 มม. Carbon Fiber",
        แบตเตอรี่: "สูงสุด 30 ชั่วโมง (เปิด ANC)",
        การเชื่อมต่อ: "Bluetooth 5.2 Multipoint",
        น้ำหนัก: "250 กรัม",
      },
      price: 11990,
      stock: 10,
      featured: true,
    },
    {
      slug: "marshall-minor-iv",
      name: "หูฟังไร้สาย Marshall Minor IV True Wireless",
      categorySlug: "audio",
      description:
        "หูฟังไร้สายดีไซน์คลาสสิกเอกลักษณ์ Marshall ให้มิติเสียงเบสแน่นและเสียงร้องคมชัด รองรับ Bluetooth 5.3 LE Audio พร้อมเคสชาร์จไร้สายใช้งานรวม 30 ชั่วโมง",
      specs: {
        การเชื่อมต่อ: "Bluetooth 5.3 LE Audio",
        ไดรเวอร์: "12 มม. Dynamic",
        แบตเตอรี่: "สูงสุด 30 ชั่วโมง (รวมเคสชาร์จ)",
        การกันน้ำ: "IPX4",
        การชาร์จ: "USB-C / Wireless Charging",
      },
      price: 4290,
      stock: 22,
      featured: false,
    },
    {
      slug: "edifier-mr4-monitor",
      name: "ลำโพงตั้งโต๊ะ Edifier MR4 Studio Monitor",
      categorySlug: "audio",
      description:
        "ลำโพงสตูดิโอมอนิเตอร์ดีไซน์มินิมอลสีขาวด้าน ให้ย่านเสียงเที่ยงตรง เหมาะทั้งงานตัดต่อเสียงและการฟังเพลงบนโต๊ะทำงาน รองรับโหมด Studio และ Music",
      specs: {
        กำลังขับรวม: "42W RMS (21W + 21W)",
        ไดรเวอร์: "Woofer 4 นิ้ว + Tweeter 1 นิ้ว",
        การเชื่อมต่อ: "TRS Balanced / RCA / AUX",
        โหมดเสียง: "Studio Monitor / Music",
        ขนาด: "140 x 228 x 197.5 มม.",
      },
      price: 3290,
      stock: 2, // Low Stock
      featured: false,
    },
    {
      slug: "logitech-mx-master-3s",
      name: "เมาส์ไร้สาย Logitech MX Master 3S",
      categorySlug: "mice",
      description:
        "เมาส์ไร้สายเพื่อสุขภาพรุ่นยอดนิยมสำหรับคนทำงาน เซ็นเซอร์ 8,000 DPI ใช้งานได้แม้บนพื้นกระจก ปุ่มคลิกเสียงเงียบ พร้อมลูกกลิ้ง MagSpeed แม่เหล็กความเร็วสูง",
      specs: {
        เซ็นเซอร์: "Darkfield 8,000 DPI (ใช้ได้บนกระจก)",
        ปุ่มคลิก: "Quiet Clicks ลดเสียง 90%",
        ลูกกลิ้ง: "MagSpeed Electromagnetic",
        การเชื่อมต่อ: "Logi Bolt / Bluetooth (3 อุปกรณ์)",
        แบตเตอรี่: "สูงสุด 70 วัน (USB-C)",
      },
      price: 3690,
      stock: 25,
      featured: true,
    },
    {
      slug: "keychron-m3-mini",
      name: "เมาส์เกมมิ่งไร้สาย Keychron M3 Mini 4K",
      categorySlug: "mice",
      description:
        "เมาส์ไร้สายน้ำหนักเบาพิเศษเพียง 55 กรัม ทรงสมมาตรกระชับมือ ใช้เซ็นเซอร์เรือธง PAW3395 รองรับ Polling Rate 4,000 Hz ตอบสนองฉับไวแม่นยำ",
      specs: {
        เซ็นเซอร์: "PixArt PAW3395 (26,000 DPI)",
        "Polling Rate": "4,000 Hz ไร้สาย",
        น้ำหนัก: "55 กรัม",
        การเชื่อมต่อ: "2.4GHz / Bluetooth 5.1 / USB-C",
        แบตเตอรี่: "สูงสุด 70 ชั่วโมง",
      },
      price: 1990,
      stock: 0, // Out of Stock
      featured: false,
    },
    {
      slug: "orbitkey-desk-mat",
      name: "แผ่นรองโต๊ะหนังวีแกน Orbitkey Desk Mat",
      categorySlug: "mice",
      description:
        "แผ่นรองโต๊ะทำงานหนังวีแกนพรีเมียมช่วยจัดระเบียบพื้นที่ทำงานให้เรียบร้อย มาพร้อมรางวางปากกา ตัวล็อกสายชาร์จแม่เหล็ก และช่องซ่อนเอกสารใต้แผ่นรอง",
      specs: {
        วัสดุ: "หนังวีแกนพรีเมียม + ผ้าสักหลาดรีไซเคิล",
        ขนาด: "896 x 423 มม. (Size L)",
        จุดเด่น: "ช่องจัดระเบียบสายแม่เหล็ก + ซ่อนเอกสาร",
        การดูแล: "กันน้ำ เช็ดทำความสะอาดง่าย",
        สี: "Charcoal Slate",
      },
      price: 2490,
      stock: 15,
      featured: false,
    },
    {
      slug: "benq-screenbar-halo",
      name: "โคมไฟติดหน้าจอ BenQ ScreenBar Halo",
      categorySlug: "desk-setup",
      description:
        "โคมไฟติดขอบจอระดับพรีเมียมให้แสงสว่างด้านหน้าแบบไม่สะท้อนหน้าจอ พร้อมไฟบรรยากาศด้านหลัง ลดอาการล้าสายตา ควบคุมผ่านปุ่มหมุนไร้สายสุดมินิมอล",
      specs: {
        แหล่งกำเนิดแสง: "Dual LED ด้านหน้า + แสงบรรยากาศด้านหลัง",
        อุณหภูมิสี: "2,700K – 6,500K (CRI > 95)",
        การควบคุม: "Wireless Controller หมุนปรับไร้สาย",
        แหล่งจ่ายไฟ: "USB-A 5V / 1.3A",
        ความยาวโคม: "500 มม.",
      },
      price: 5490,
      stock: 4, // Low Stock
      featured: true,
    },
    {
      slug: "ugreen-revodok-pro",
      name: "ฮับเชื่อมต่อ UGREEN Revodok Pro 9-in-1 USB-C",
      categorySlug: "desk-setup",
      description:
        "ฮับ USB-C อะลูมิเนียม 9 พอร์ตครบจบในตัวเดียว รองรับต่อจอนอก 4K@60Hz โอนไฟล์ความเร็วสูง 10Gbps ชาร์จผ่าน PD 100W พร้อมพอร์ต LAN Gigabit และช่องอ่านการ์ด SD/TF",
      specs: {
        พอร์ตเชื่อมต่อ: "HDMI 4K@60Hz / 2x USB-A / 2x USB-C / LAN 1Gbps / SD & TF",
        กำลังจ่ายไฟ: "PD 100W Pass-Through",
        ความเร็วโอนข้อมูล: "สูงสุด 10 Gbps",
        วัสดุ: "อะลูมิเนียมอัลลอยด์ระบายความร้อน",
        รองรับระบบ: "macOS / Windows / iPadOS",
      },
      price: 1590,
      stock: 30,
      featured: false,
    },
    {
      slug: "aluminum-laptop-stand",
      name: "แท่นวางโน้ตบุ๊กอะลูมิเนียม Minimalist Stand",
      categorySlug: "desk-setup",
      description:
        "แท่นวางโน้ตบุ๊กอะลูมิเนียม CNC ผิว Anodized ยกระดับหน้าจอให้อยู่ในระดับสายตาตามหลักสรีรศาสตร์ ลดอาการปวดคอและช่วยระบายความร้อนได้ดีเยี่ยม",
      specs: {
        วัสดุ: "อะลูมิเนียมอัลลอยด์ CNC Anodized",
        รองรับขนาด: "โน้ตบุ๊ก 11 – 16 นิ้ว",
        รับน้ำหนักสูงสุด: "5 กิโลกรัม",
        การออกแบบ: "ยกสูง 15 ซม. พร้อมช่องร้อยสายด้านหลัง",
        แผ่นกันลื่น: "ซิลิโคนเต็มแนว",
      },
      price: 1190,
      stock: 20,
      featured: false,
    },
    {
      slug: "anker-prime-100w-gan",
      name: "หัวชาร์จเร็ว Anker Prime 100W GaN 3-Port",
      categorySlug: "chargers-cables",
      description:
        "หัวชาร์จเร็วเทคโนโลยี GaNPrime ขนาดกะทัดรัด จ่ายไฟรวมสูงสุด 100W ชาร์จโน้ตบุ๊ก แท็บเล็ต และสมาร์ตโฟนได้พร้อมกัน 3 อุปกรณ์ พร้อมระบบควบคุมอุณหภูมิ ActiveShield 2.0",
      specs: {
        กำลังไฟรวม: "สูงสุด 100W (GaNPrime)",
        พอร์ตชาร์จ: "2x USB-C + 1x USB-A",
        ระบบความปลอดภัย: "ActiveShield 2.0 ตรวจจับอุณหภูมิ",
        ขาปลั๊ก: "พับเก็บได้ พกพาสะดวก",
        ขนาด: "60.5 x 42 x 29 มม.",
      },
      price: 2290,
      stock: 28,
      featured: true,
    },
    {
      slug: "ugreen-usb-c-240w-cable",
      name: "สายชาร์จถัก UGREEN USB-C 240W ยาว 2 เมตร",
      categorySlug: "chargers-cables",
      description:
        "สายชาร์จ USB-C to USB-C มาตรฐาน PD 3.1 รองรับกำลังไฟสูงสุด 240W หุ้มไนลอนถักแข็งแรงทนทานต่อการหักงอ พร้อมชิป E-Marker จ่ายไฟเสถียรและปลอดภัย",
      specs: {
        กำลังไฟรองรับ: "PD 3.1 สูงสุด 240W (48V/5A)",
        ชิปควบคุม: "E-Marker อัจฉริยะ",
        ความยาว: "2 เมตร",
        วัสดุสาย: "ไนลอนถักความหนาแน่นสูง + หัวอะลูมิเนียม",
        ความเร็วโอนข้อมูล: "480 Mbps",
      },
      price: 590,
      stock: 40,
      featured: false,
    },
  ];

  const productMap = new Map<
    string,
    { id: string; name: string; imageUrl: string; price: number }
  >();

  for (const prod of productDefs) {
    const categoryId = categoryMap.get(prod.categorySlug);
    if (!categoryId) {
      throw new Error(`Missing category for slug: ${prod.categorySlug}`);
    }
    const imageUrl = `/images/products/${prod.slug}.svg`;
    const saved = await prisma.product.upsert({
      where: { slug: prod.slug },
      update: {
        name: prod.name,
        description: prod.description,
        specs: JSON.stringify(prod.specs),
        price: prod.price,
        stock: prod.stock,
        lowStockThreshold: 5,
        imageUrl,
        featured: prod.featured,
        isActive: true,
        categoryId,
      },
      create: {
        slug: prod.slug,
        name: prod.name,
        description: prod.description,
        specs: JSON.stringify(prod.specs),
        price: prod.price,
        stock: prod.stock,
        lowStockThreshold: 5,
        imageUrl,
        featured: prod.featured,
        isActive: true,
        categoryId,
      },
    });
    productMap.set(prod.slug, {
      id: saved.id,
      name: saved.name,
      imageUrl: saved.imageUrl,
      price: saved.price,
    });
  }

  // 4. Historical Orders (20 Deterministic Orders across 6 months & 14 days)
  const shippingProfiles = {
    customer: {
      userId: somchaiUser.id,
      shippingName: "สมชาย ใจดี",
      shippingPhone: "081-234-5678",
      shippingAddress:
        "99/12 ถนนสุขุมวิท แขวงคลองตันเหนือ เขตวัฒนา กรุงเทพมหานคร 10110",
    },
    suda: {
      userId: sudaUser.id,
      shippingName: "สุดา รักเทคโนโลยี",
      shippingPhone: "089-876-5432",
      shippingAddress:
        "45/8 ถนนนิมมานเหมินท์ ตำบลสุเทพ อำเภอเมืองเชียงใหม่ เชียงใหม่ 50200",
    },
  };

  interface SeedOrderDef {
    orderNumber: string;
    profile: "customer" | "suda";
    createdAt: Date;
    status:
      | "Pending"
      | "Paid"
      | "Processing"
      | "Shipped"
      | "Delivered"
      | "Cancelled";
    paymentMethod: "PROMPTPAY" | "CREDIT_CARD" | "COD";
    paymentStatus: "UNPAID" | "PAID" | "FAILED" | "REFUNDED";
    stockDeducted: boolean;
    items: Array<{ slug: string; quantity: number }>;
  }

  const orderDefs: SeedOrderDef[] = [
    {
      orderNumber: "ORD-SEED-001",
      profile: "customer",
      createdAt: monthsAgoBangkok(5, 8, 11),
      status: "Delivered",
      paymentMethod: "PROMPTPAY",
      paymentStatus: "PAID",
      stockDeducted: true,
      items: [
        { slug: "keychron-k2-pro", quantity: 1 },
        { slug: "ugreen-usb-c-240w-cable", quantity: 2 },
      ],
    },
    {
      orderNumber: "ORD-SEED-002",
      profile: "suda",
      createdAt: monthsAgoBangkok(5, 21, 16),
      status: "Delivered",
      paymentMethod: "CREDIT_CARD",
      paymentStatus: "PAID",
      stockDeducted: true,
      items: [{ slug: "sony-wh1000xm5", quantity: 1 }],
    },
    {
      orderNumber: "ORD-SEED-003",
      profile: "customer",
      createdAt: monthsAgoBangkok(4, 6, 13),
      status: "Delivered",
      paymentMethod: "PROMPTPAY",
      paymentStatus: "PAID",
      stockDeducted: true,
      items: [
        { slug: "logitech-mx-master-3s", quantity: 1 },
        { slug: "orbitkey-desk-mat", quantity: 1 },
      ],
    },
    {
      orderNumber: "ORD-SEED-004",
      profile: "suda",
      createdAt: monthsAgoBangkok(4, 19, 17),
      status: "Delivered",
      paymentMethod: "COD",
      paymentStatus: "PAID",
      stockDeducted: true,
      items: [
        { slug: "anker-prime-100w-gan", quantity: 2 },
        { slug: "ugreen-usb-c-240w-cable", quantity: 2 },
      ],
    },
    {
      orderNumber: "ORD-SEED-005",
      profile: "customer",
      createdAt: monthsAgoBangkok(3, 5, 10),
      status: "Delivered",
      paymentMethod: "CREDIT_CARD",
      paymentStatus: "PAID",
      stockDeducted: true,
      items: [
        { slug: "keychron-k2-pro", quantity: 2 },
        { slug: "logitech-mx-master-3s", quantity: 1 },
      ],
    },
    {
      orderNumber: "ORD-SEED-006",
      profile: "suda",
      createdAt: monthsAgoBangkok(3, 18, 15),
      status: "Delivered",
      paymentMethod: "PROMPTPAY",
      paymentStatus: "PAID",
      stockDeducted: true,
      items: [
        { slug: "benq-screenbar-halo", quantity: 1 },
        { slug: "aluminum-laptop-stand", quantity: 1 },
      ],
    },
    {
      orderNumber: "ORD-SEED-007",
      profile: "customer",
      createdAt: monthsAgoBangkok(2, 9, 14),
      status: "Delivered",
      paymentMethod: "PROMPTPAY",
      paymentStatus: "PAID",
      stockDeducted: true,
      items: [
        { slug: "sony-wh1000xm5", quantity: 1 },
        { slug: "ugreen-usb-c-240w-cable", quantity: 2 },
      ],
    },
    {
      orderNumber: "ORD-SEED-008",
      profile: "suda",
      createdAt: monthsAgoBangkok(2, 22, 18),
      status: "Delivered",
      paymentMethod: "CREDIT_CARD",
      paymentStatus: "PAID",
      stockDeducted: true,
      items: [
        { slug: "nuphy-air75-v2", quantity: 1 },
        { slug: "anker-prime-100w-gan", quantity: 1 },
      ],
    },
    {
      orderNumber: "ORD-SEED-009",
      profile: "customer",
      createdAt: monthsAgoBangkok(1, 7, 12),
      status: "Delivered",
      paymentMethod: "PROMPTPAY",
      paymentStatus: "PAID",
      stockDeducted: true,
      items: [
        { slug: "keychron-k2-pro", quantity: 1 },
        { slug: "logitech-mx-master-3s", quantity: 2 },
      ],
    },
    {
      orderNumber: "ORD-SEED-010",
      profile: "suda",
      createdAt: monthsAgoBangkok(1, 20, 16),
      status: "Delivered",
      paymentMethod: "CREDIT_CARD",
      paymentStatus: "PAID",
      stockDeducted: true,
      items: [
        { slug: "marshall-minor-iv", quantity: 1 },
        { slug: "ugreen-revodok-pro", quantity: 2 },
      ],
    },
    {
      orderNumber: "ORD-SEED-011",
      profile: "customer",
      createdAt: daysAgoBangkok(13, 11),
      status: "Delivered",
      paymentMethod: "PROMPTPAY",
      paymentStatus: "PAID",
      stockDeducted: true,
      items: [
        { slug: "keychron-k2-pro", quantity: 1 },
        { slug: "ugreen-usb-c-240w-cable", quantity: 2 },
      ],
    },
    {
      orderNumber: "ORD-SEED-012",
      profile: "suda",
      createdAt: daysAgoBangkok(11, 15),
      status: "Delivered",
      paymentMethod: "CREDIT_CARD",
      paymentStatus: "PAID",
      stockDeducted: true,
      items: [
        { slug: "sony-wh1000xm5", quantity: 1 },
        { slug: "anker-prime-100w-gan", quantity: 1 },
      ],
    },
    {
      orderNumber: "ORD-SEED-013",
      profile: "customer",
      createdAt: daysAgoBangkok(9, 13),
      status: "Cancelled",
      paymentMethod: "CREDIT_CARD",
      paymentStatus: "REFUNDED",
      stockDeducted: false,
      items: [{ slug: "edifier-mr4-monitor", quantity: 2 }],
    },
    {
      orderNumber: "ORD-SEED-014",
      profile: "suda",
      createdAt: daysAgoBangkok(7, 14),
      status: "Shipped",
      paymentMethod: "PROMPTPAY",
      paymentStatus: "PAID",
      stockDeducted: true,
      items: [
        { slug: "logitech-mx-master-3s", quantity: 1 },
        { slug: "ugreen-usb-c-240w-cable", quantity: 2 },
      ],
    },
    {
      orderNumber: "ORD-SEED-015",
      profile: "customer",
      createdAt: daysAgoBangkok(6, 16),
      status: "Shipped",
      paymentMethod: "CREDIT_CARD",
      paymentStatus: "PAID",
      stockDeducted: true,
      items: [
        { slug: "keychron-k2-pro", quantity: 2 },
        { slug: "anker-prime-100w-gan", quantity: 1 },
      ],
    },
    {
      orderNumber: "ORD-SEED-016",
      profile: "suda",
      createdAt: daysAgoBangkok(4, 12),
      status: "Processing",
      paymentMethod: "PROMPTPAY",
      paymentStatus: "PAID",
      stockDeducted: true,
      items: [
        { slug: "sony-wh1000xm5", quantity: 1 },
        { slug: "benq-screenbar-halo", quantity: 1 },
      ],
    },
    {
      orderNumber: "ORD-SEED-017",
      profile: "customer",
      createdAt: daysAgoBangkok(3, 15),
      status: "Processing",
      paymentMethod: "COD",
      paymentStatus: "UNPAID",
      stockDeducted: true,
      items: [
        { slug: "akko-5075b-plus", quantity: 1 },
        { slug: "ugreen-usb-c-240w-cable", quantity: 2 },
      ],
    },
    {
      orderNumber: "ORD-SEED-018",
      profile: "suda",
      createdAt: daysAgoBangkok(2, 11),
      status: "Paid",
      paymentMethod: "PROMPTPAY",
      paymentStatus: "PAID",
      stockDeducted: true,
      items: [
        { slug: "logitech-mx-master-3s", quantity: 2 },
        { slug: "anker-prime-100w-gan", quantity: 1 },
      ],
    },
    {
      orderNumber: "ORD-SEED-019",
      profile: "customer",
      createdAt: daysAgoBangkok(1, 14),
      status: "Paid",
      paymentMethod: "CREDIT_CARD",
      paymentStatus: "PAID",
      stockDeducted: true,
      items: [
        { slug: "keychron-k2-pro", quantity: 1 },
        { slug: "sony-wh1000xm5", quantity: 1 },
      ],
    },
    {
      orderNumber: "ORD-SEED-020",
      profile: "suda",
      createdAt: daysAgoBangkok(0, 10),
      status: "Pending",
      paymentMethod: "PROMPTPAY",
      paymentStatus: "UNPAID",
      stockDeducted: false,
      items: [
        { slug: "nuphy-air75-v2", quantity: 1 },
        { slug: "orbitkey-desk-mat", quantity: 1 },
      ],
    },
  ];

  for (const order of orderDefs) {
    const profile = shippingProfiles[order.profile];
    const resolvedItems = order.items.map((item) => {
      const p = productMap.get(item.slug);
      if (!p) {
        throw new Error(`Missing product for slug: ${item.slug}`);
      }
      return {
        productId: p.id,
        productName: p.name,
        productImage: p.imageUrl,
        unitPrice: p.price,
        quantity: item.quantity,
      };
    });

    const subtotal = resolvedItems.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity,
      0
    );
    const shippingFee = 0;
    const total = subtotal + shippingFee;

    const paidAt =
      order.paymentStatus === "PAID" || order.paymentStatus === "REFUNDED"
        ? new Date(order.createdAt.getTime() + 5 * 60 * 1000)
        : null;
    const cancelledAt =
      order.status === "Cancelled"
        ? new Date(order.createdAt.getTime() + 30 * 60 * 1000)
        : null;

    // Idempotent upsert: update: {} prevents duplicating OrderItems on repeated runs
    await prisma.order.upsert({
      where: { orderNumber: order.orderNumber },
      update: {},
      create: {
        orderNumber: order.orderNumber,
        userId: profile.userId,
        status: order.status,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        stockDeducted: order.stockDeducted,
        shippingName: profile.shippingName,
        shippingPhone: profile.shippingPhone,
        shippingAddress: profile.shippingAddress,
        subtotal,
        shippingFee,
        total,
        paidAt,
        cancelledAt,
        createdAt: order.createdAt,
        items: {
          create: resolvedItems,
        },
      },
    });
  }

  const [userCount, categoryCount, productCount, orderCount, orderItemCount] =
    await Promise.all([
      prisma.user.count(),
      prisma.category.count(),
      prisma.product.count(),
      prisma.order.count(),
      prisma.orderItem.count(),
    ]);

  console.log(
    `[seed] Completed idempotent seed for ${adminUser.email}, ${somchaiUser.email}, ${sudaUser.email}`
  );
  console.log(
    `[seed] Counts => Users: ${userCount}, Categories: ${categoryCount}, Products: ${productCount}, Orders: ${orderCount}, OrderItems: ${orderItemCount}`
  );
}

main()
  .catch((error) => {
    console.error("[seed] Failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
