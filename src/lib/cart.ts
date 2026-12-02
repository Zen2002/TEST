import { prisma } from "@/lib/prisma";

export interface CartProductCategoryDTO {
  id: string;
  name: string;
  slug: string;
}

export interface CartProductDTO {
  id: string;
  name: string;
  slug: string;
  price: number;
  stock: number;
  lowStockThreshold: number;
  imageUrl: string;
  isActive: boolean;
  category: CartProductCategoryDTO;
}

export interface CartItemDTO {
  id: string;
  productId: string;
  quantity: number;
  lineTotal: number;
  product: CartProductDTO;
}

export interface CartResponseDTO {
  items: CartItemDTO[];
  subtotal: number;
  itemCount: number;
}

export interface CartMergeResponseDTO extends CartResponseDTO {
  warnings: string[];
}

export async function getSerializedUserCart(
  userId: string
): Promise<CartResponseDTO> {
  const rows = await prisma.cartItem.findMany({
    where: { userId },
    include: {
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          price: true,
          stock: true,
          lowStockThreshold: true,
          imageUrl: true,
          isActive: true,
          category: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const activeRows = rows.filter((row) => row.product && row.product.isActive);

  let subtotal = 0;
  let itemCount = 0;

  const items: CartItemDTO[] = activeRows.map((row) => {
    const lineTotal = row.product.price * row.quantity;
    subtotal += lineTotal;
    itemCount += row.quantity;
    return {
      id: row.id,
      productId: row.productId,
      quantity: row.quantity,
      lineTotal,
      product: {
        id: row.product.id,
        name: row.product.name,
        slug: row.product.slug,
        price: row.product.price,
        stock: row.product.stock,
        lowStockThreshold: row.product.lowStockThreshold,
        imageUrl: row.product.imageUrl,
        isActive: row.product.isActive,
        category: row.product.category,
      },
    };
  });

  return {
    items,
    subtotal,
    itemCount,
  };
}
