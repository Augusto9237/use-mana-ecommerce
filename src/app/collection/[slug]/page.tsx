import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import ProductItem from "@/components/common/product-item";
import { db } from "@/db";
import { collectionTable, productTable } from "@/db/schema";

interface CollectionPageProps {
  params: Promise<{ slug: string }>;
}

const CollectionPage = async ({ params }: CollectionPageProps) => {
  const { slug } = await params;
  const collection = await db.query.collectionTable.findFirst({
    where: eq(collectionTable.slug, slug),
  });
  if (!collection) {
    return notFound();
  }
  const products = await db.query.productTable.findMany({
    where: eq(productTable.collectionId, collection.id),
    with: {
      variants: true,
    },
  });
  return (
    <>
      <div className="space-y-6 px-5 pt-28 max-w-screen-xl mx-auto">
        <h2 className="text-xl font-semibold">{collection.name}</h2>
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

export default CollectionPage;
