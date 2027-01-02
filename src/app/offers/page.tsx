import { sql } from "drizzle-orm";
import ProductItem from "@/components/common/product-item";
import { db } from "@/db";
import { productVariantTable } from "@/db/schema";


const OffersPage = async () => {
  const products = await db.query.productTable.findMany({
    where: sql`
      EXISTS (
        SELECT 1
        FROM ${productVariantTable} AS "offer_variant"
        WHERE "offer_variant"."product_id" = "productTable"."id"
          AND "offer_variant"."discount_price_in_cents" IS NOT NULL
          AND "offer_variant"."discount_price_in_cents" > 0
      )
    `,
    with: {
      variants: true,
    },
  });

  return (
    <>
      <div className="space-y-6 px-5 pt-28 max-w-screen-xl mx-auto">
        <h2 className="text-xl font-semibold">Ofertas</h2>
        <div className="grid grid-cols-2 md:flex md:flex-wrap gap-4">
          {products.map((product) => (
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
};

export default OffersPage;
