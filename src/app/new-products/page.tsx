import { desc} from "drizzle-orm";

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
const newlyCreatedProducts = await db.query.productTable.findMany({
    orderBy: [desc(productTable.createdAt)],
    limit: 10,
    with: {
      variants: true,
    },
  });

  return (
    <>
      <div className="space-y-6 px-5 pt-28 max-w-screen-xl mx-auto">
        <h2 className="text-xl font-semibold">Novos Produtos</h2>
          <div className="grid grid-cols-2 md:flex md:flex-wrap gap-4">
            {newlyCreatedProducts .map((product) => (
              <ProductItem
                key={product.id}
                product={product}
                textContainerClassName="max-w-full"
              />
            ))}
          </div>
      </div>
    </>
  );
}