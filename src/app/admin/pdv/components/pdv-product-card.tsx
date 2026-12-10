"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ImageIcon, Plus } from "lucide-react";

import {
  categoryTable,
  productTable,
  productVariantTable,
} from "@/db/schema";
import { formatCentsToBRL } from "@/helpers/money";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui/toggle-group";

type VariantWithProduct = typeof productVariantTable.$inferSelect & {
  product: typeof productTable.$inferSelect & {
    category: typeof categoryTable.$inferSelect | null;
  };
};

interface PdvProductCardProps {
  variant: VariantWithProduct;
  className?: string;
  textContainerClassName?: string;
  isSelected?: boolean;
  customerId?: string;
  onAdd: (variant: VariantWithProduct, size: string) => void;
}

const PdvProductCard = ({
  variant,
  className,
  textContainerClassName,
  isSelected,
  customerId,
  onAdd,
}: PdvProductCardProps) => {
  const [selectedSize, setSelectedSize] = useState(
    () =>
      variant.sizeInStock.find((item) => item.stock > 0)?.size ?? "",
  );

  const availableSize =
    variant.sizeInStock.find(
      (item) => item.size === selectedSize && item.stock > 0,
    )?.size ??
    variant.sizeInStock.find((item) => item.stock > 0)?.size ??
    "";

  const hasDiscount =
    variant.discountPriceInCents !== null &&
    variant.discountPriceInCents < variant.priceInCents;

  const discountPercentage = hasDiscount
    ? Math.round(
        ((variant.priceInCents - variant.discountPriceInCents!) /
          variant.priceInCents) *
          100,
      )
    : 0;

  const detailHref = `/admin/pdv/${variant.slug}${
    customerId
      ? `?customerId=${encodeURIComponent(customerId)}`
      : ""
  }`;

  const imageUrl = variant.imageUrl[0];

  return (
    <Card
      className={cn(
        "relative w-62 max-sm:w-full min-w-0 gap-3 p-0 group cursor-pointer transition-all hover:ring-1 hover:ring-primary",
        isSelected && "ring-3 ring-primary/50",
        className,
      )}
    >
      {/* Desconto */}
      {hasDiscount && (
        <span className="absolute top-2 right-2 z-10 rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">
          -{discountPercentage}%
        </span>
      )}

      {/* Imagem da variante */}
      <Link href={detailHref}>
        <div className="relative aspect-square w-full overflow-hidden rounded-t-md bg-muted">
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={`${variant.product.name} - ${variant.name}`}
              fill
              sizes="(max-width: 640px) 50vw, 248px"
              className="object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <ImageIcon className="size-8 text-muted-foreground" />
            </div>
          )}
        </div>
      </Link>

      {/* Informações */}
      <div
        className={cn(
          "flex flex-col gap-2 px-3 pb-3",
          textContainerClassName,
        )}
      >
        <Link
          href={detailHref}
          className="truncate text-sm font-medium"
        >
          {variant.product.name}
        </Link>

        <p className="text-muted-foreground truncate text-xs font-medium">
          {variant.name} · {variant.color}
        </p>


          <ToggleGroup
            variant="outline"
            type="single"
            value={availableSize}
            size="sm"
            onValueChange={(size) => {
              if (size) setSelectedSize(size);
            }}
            className="flex max-w-full flex-wrap h-6"
          >
            {variant.sizeInStock.map((item) => (
              <ToggleGroupItem
                key={item.size}
                value={item.size}
                aria-label={`Tamanho ${item.size}`}
                size="sm"
                disabled={item.stock <= 0}
                className="text-xs h-6"
              >
                {item.size}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

        {/* Preço e ação */}
        <div className="mt-1 flex items-center justify-between gap-2">
          <div className="min-w-0">
            {hasDiscount && (
              <p className="text-xs font-medium text-muted-foreground line-through">
                {formatCentsToBRL(variant.priceInCents)}
              </p>
            )}

            <p className="truncate text-base font-semibold text-primary">
              {formatCentsToBRL(
                variant.discountPriceInCents ??
                  variant.priceInCents,
              )}
            </p>
          </div>

          <Button
            type="button"
            size="icon"
            className="size-9 shrink-0"
            disabled={!availableSize}
            onClick={() => onAdd(variant, availableSize)}
            aria-label={`Adicionar ${variant.product.name} - ${variant.name} tamanho ${availableSize} à venda`}
          >
            <Plus />
          </Button>
        </div>
      </div>
    </Card>
  );
};

export default PdvProductCard;