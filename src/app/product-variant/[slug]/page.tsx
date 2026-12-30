import { and, eq, ne } from "drizzle-orm";
import { notFound } from "next/navigation";

import Footer from "@/components/common/footer";
import { Header } from "@/components/common/header";
import ProductList from "@/components/common/product-list";
import { db } from "@/db";
import { productTable, productVariantTable } from "@/db/schema";
import { formatCentsToBRL } from "@/helpers/money";
import ProductActions from "./components/product-actions";
import VariantSelector from "./components/variant-selector";
import CarouselProducts from "./components/carousel-products";

interface ProductVariantPageProps {
  params: Promise<{ slug: string }>;
}

const ProductVariantPage = async ({ params }: ProductVariantPageProps) => {
  const { slug } = await params;
  const productVariant = await db.query.productVariantTable.findFirst({
    where: eq(productVariantTable.slug, slug),
    with: {
      product: {
        with: {
          variants: true,
          category: true,
        },
      },
    },
  });
  if (!productVariant) {
    return notFound();
  }

  const likelyProducts = productVariant.product.categoryId
    ? await db.query.productTable.findMany({
      where: and(
        eq(productTable.categoryId, productVariant.product.categoryId),
        ne(productTable.id, productVariant.product.id),
      ),
      limit: 10,
      with: {
        variants: true,
      },
    })
    : [];

  return (
    <>
      <div className="flex flex-col space-y-6 pt-28 mx-auto max-w-screen-xl">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 lg:pl-5">
          <CarouselProducts images={productVariant.imageUrl} />
          <div className="flex flex-col gap-6">
            <div className="px-5 lg:pt-5">
              <VariantSelector
                selectedVariantSlug={productVariant.slug}
                variants={productVariant.product.variants}
              />
            </div>

            <div className="px-5">
              {/* DESCRIÇÃO */}
              <h2 className="text-lg font-semibold">
                {productVariant.product.name}
              </h2>
              <h3 className="text-muted-foreground text-sm">
                {productVariant.name}
              </h3>

              {productVariant.discountPriceInCents !== null &&
                productVariant.discountPriceInCents < productVariant.priceInCents && (
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-semibold">
                      {formatCentsToBRL(productVariant.discountPriceInCents)}
                    </h3>
                    <p className="text-xs font-medium text-muted-foreground line-through">
                      {formatCentsToBRL(productVariant.priceInCents)}
                    </p>
                  </div>
                )}
              {productVariant.discountPriceInCents === null ||
                productVariant.discountPriceInCents >= productVariant.priceInCents && (
                  <h3 className="text-lg font-semibold">
                    {formatCentsToBRL(productVariant.priceInCents)}
                  </h3>
                )}
            </div>

            <ProductActions productVariantId={productVariant.id} sizes={productVariant.sizeInStock} />

            <div className="px-5">
              <p className="text-sm">
                {productVariant.product.description}
              </p>
            </div>
          </div>
        </div>

        {productVariant.product.category && (
          <ProductList
            title="Talvez você goste"
            products={likelyProducts}
            link={`/category/${productVariant.product.category.slug}`}
          />
        )}
      </div>
      <Footer />
    </>
  );
};

export default ProductVariantPage;
