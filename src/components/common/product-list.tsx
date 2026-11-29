"use client";

import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { productTable, productVariantTable } from "@/db/schema";

import ProductItem from "./product-item";
import Link from "next/link";
import { Button } from "../ui/button";
import { ChevronRight } from "lucide-react";

interface ProductListProps {
  title: string;
  link: string;
  products: (typeof productTable.$inferSelect & {
    variants: (typeof productVariantTable.$inferSelect)[];
  })[];
}

const ProductList = ({ title, products, link }: ProductListProps) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
      <h3 className="px-5 font-semibold">{title}</h3>
      <Link href={link}>
      <Button variant="link">
        Ver Todos 
        <ChevronRight/>
      </Button>
      </Link>
      </div>
      <ScrollArea className="w-full max-sm:no-scrollbar">
        <div className="flex w-max gap-4 px-5 pb-3">
          {products.map((product) => (
            <ProductItem key={product.id} product={product} />
          ))}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  );
};

export default ProductList;
