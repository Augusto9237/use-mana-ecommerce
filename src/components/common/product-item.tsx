import Image from "next/image";
import Link from "next/link";

import { productTable, productVariantTable } from "@/db/schema";
import { formatCentsToBRL } from "@/helpers/money";
import { cn } from "@/lib/utils";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { ChevronRight, ShoppingCart } from "lucide-react";

interface ProductItemProps {
  product: typeof productTable.$inferSelect & {
    variants: (typeof productVariantTable.$inferSelect)[];
  };
  className?: string;
  textContainerClassName?: string;
}

const ProductItem = ({
  product,
  className,
  textContainerClassName,
}: ProductItemProps) => {
  const firstVariant = product.variants[0];

  // Evitar renderizar produto sem variantes
  if (!firstVariant) {
    return null;
  }

  const hasDiscount =
    firstVariant.discountPriceInCents !== null &&
    firstVariant.discountPriceInCents < firstVariant.priceInCents;

  const discountPercentage = hasDiscount
    ? Math.round(
      ((firstVariant.priceInCents - firstVariant.discountPriceInCents!) /
        firstVariant.priceInCents) *
      100,
    )
    : 0;

  return (
    <Card className={cn("w-50 max-sm:w-44 p-0 gap-3 relative", className)}>
      {/* Desconto */}
      {hasDiscount && (
        <span className="absolute top-2 right-2 z-10 rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">
          -{discountPercentage}%
        </span>
      )}
      <Link
        href={`/product-variant/${firstVariant.slug}`}
      >
        <Image
          src={firstVariant.imageUrl[0]}
          alt={firstVariant.name}
          sizes="(max-width: 640px) 44vw, 200px"
          height={0}
          width={0}
          className="h-auto w-full aspect-square object-cover"
        />
      </Link>
      <div
        className={cn(
          "flex w-50 max-sm:w-44 flex-col gap-1 px-3 pb-3",
          textContainerClassName,
        )}
      >
        <p className="truncate text-sm font-medium">{product.name}</p>
        <p className="text-muted-foreground truncate text-xs font-medium">
          {product.description}
        </p>
        <div className="flex justify-between items-center mt-2">
          <div>
            {firstVariant.discountPriceInCents ? (
              <div className="flex gap-2 items-center">
                <p className="text-xs font-medium text-muted-foreground line-through">
                  {formatCentsToBRL(firstVariant.priceInCents)}
                </p>
              </div>
            ) : null}
            <p className="truncate font-semibold text-primary text-base">
              {formatCentsToBRL(firstVariant.discountPriceInCents || firstVariant.priceInCents)}
            </p>
          </div>
          <Link
            href={`/product-variant/${firstVariant.slug}`}
          >
            <Button size="icon">
              <ChevronRight />
            </Button>
          </Link>
        </div>
      </div>
    </Card>
  );
};

export default ProductItem;
