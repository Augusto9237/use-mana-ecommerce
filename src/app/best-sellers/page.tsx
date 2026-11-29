import { desc, eq, inArray, sum } from "drizzle-orm";

import { Header } from "@/components/common/header";
import ProductItem from "@/components/common/product-item";
import { db } from "@/db";
import {
  orderItemTable,
  orderTable,
  productTable,
  productVariantTable,
} from "@/db/schema";

export const dynamic = "force-dynamic";

export default async function Page() {
  const bestSellingProductIds = await db
    .select({ productId: productVariantTable.productId })
    .from(orderItemTable)
    .innerJoin(orderTable, eq(orderItemTable.orderId, orderTable.id))
    .innerJoin(
      productVariantTable,
      eq(orderItemTable.productVariantId, productVariantTable.id),
    )
    .where(eq(orderTable.status, "paid"))
    .groupBy(productVariantTable.productId)
    .orderBy(desc(sum(orderItemTable.quantity)));

  const productsWithVariants = bestSellingProductIds.length
    ? await db.query.productTable.findMany({
        where: inArray(
          productTable.id,
          bestSellingProductIds.map(({ productId }) => productId),
        ),
        with: {
          variants: true,
        },
      })
    : [];
  const productsById = new Map(
    productsWithVariants.map((product) => [product.id, product]),
  );
  const products = bestSellingProductIds.flatMap(({ productId }) => {
    const product = productsById.get(productId);
    return product ? [product] : [];
  });

  return (
    <>
      <Header />
      <div className="space-y-6 px-5 pt-28 max-w-screen-xl mx-auto">
        <h2 className="text-xl font-semibold">Mais Vendidos</h2>
        {products.length > 0 ? (
          <div className="grid grid-cols-2 md:flex md:flex-wrap gap-4">
            {products.map((product) => (
              <ProductItem
                key={product.id}
                product={product}
                textContainerClassName="max-w-full"
              />
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground">
            Ainda não há produtos vendidos.
          </p>
        )}
      </div>
    </>
  );
}