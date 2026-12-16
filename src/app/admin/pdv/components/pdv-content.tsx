"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dumbbell, Search, SlidersHorizontal, Sparkles } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { addProductToPdvCart } from "@/actions/add-cart-product";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  cartItemTable,
  categoryTable,
  productTable,
  productVariantTable,
} from "@/db/schema";
import { normalizeBarcode } from "@/helpers/barcode";
import {
  getUsePdvCartQueryKey,
  usePdvCart,
} from "@/hooks/queries/use-cart";

import { usePdvCustomerSelection } from "../hooks/use-pdv-customer-selection";
import BarcodeScannerDialog from "./barcode-scanner-dialog";
import PdvCart from "./pdv-cart";
import PdvCartMobile from "./pdv-cart-mobile";
import PdvProductCard from "./pdv-product-card";
import SearchCustomers, { type PdvCustomer } from "./search-customers";

type VariantWithProduct = typeof productVariantTable.$inferSelect & {
  product: typeof productTable.$inferSelect & {
    category: typeof categoryTable.$inferSelect | null;
  };
};

interface PdvContentProps {
  variants: VariantWithProduct[];
  categories: (typeof categoryTable.$inferSelect)[];
  customers: PdvCustomer[];
  selectedCustomerId?: string;
}

const PdvContent = ({
  variants,
  categories,
  customers,
  selectedCustomerId,
}: PdvContentProps) => {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  const [selectedCustomer, setSelectedCustomer] = usePdvCustomerSelection(
    customers,
    selectedCustomerId,
  );

  const queryClient = useQueryClient();
  const { data: cart } = usePdvCart(selectedCustomer?.id);

  const addToCartMutation = useMutation({
    mutationFn: async (data: {
      productVariantId: string;
      size: string;
      quantity: number;
      userId: string;
    }) => {
      const { userId, ...productData } = data;

      const result = await addProductToPdvCart(productData, userId);

      if (!result.success) {
        throw new Error(result.error);
      }

      return result;
    },

    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({
        queryKey: getUsePdvCartQueryKey(variables.userId),
      });
    },
  });

  // Filtrar variantes por categoria e busca
  const filteredVariants = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase("pt-BR");

    return variants.filter((variant) => {
      const matchesCategory =
        !selectedCategory ||
        variant.product.categoryId === selectedCategory;

      if (!matchesCategory) {
        return false;
      }

      if (!query) {
        return true;
      }

      const searchableFields = [
        variant.product.name,
        variant.product.description,
        variant.name,
        variant.color,
        variant.slug,
        variant.barcode ?? "",
      ];

      return searchableFields.some((field) =>
        field.toLocaleLowerCase("pt-BR").includes(query),
      );
    });
  }, [variants, selectedCategory, searchQuery]);

  const handleAddVariant = useCallback(
    (variant: VariantWithProduct, size: string) => {
      if (!selectedCustomer) {
        toast.error("Selecione um cliente antes de adicionar produtos.");
        return;
      }

      const availableSize = variant.sizeInStock.find(
        (item) => item.size === size && item.stock > 0,
      );

      if (!availableSize) {
        toast.error("Tamanho sem estoque disponível.");
        return;
      }

      addToCartMutation.mutate(
        {
          productVariantId: variant.id,
          size: availableSize.size,
          quantity: 1,
          userId: selectedCustomer.id,
        },
        {
          onSuccess: () => {
            // Deixa o campo pronto para a próxima leitura do leitor USB
            // (só com mouse, para não abrir o teclado no celular)
            if (window.matchMedia("(pointer: fine)").matches) {
              searchRef.current?.focus();
              searchRef.current?.select();
            }

            toast.success(
              `${variant.product.name} - ${variant.name} (${size}) adicionado à venda.`,
            );
          },
          onError: (error) => toast.error(error.message),
        },
      );
    },
    [addToCartMutation, selectedCustomer],
  );

  const handleBarcode = (raw: string) => {
    const code = normalizeBarcode(raw);
    const variant = variants.find(
      (item) => item.barcode && normalizeBarcode(item.barcode) === code,
    );

    if (!variant?.barcode) return "not-found";

    // Deixa na tela só o produto lido
    setSelectedCategory(null);
    setSearchQuery(variant.barcode);

    // O código identifica a variante, não o tamanho
    const available = variant.sizeInStock.filter((item) => item.stock > 0);
    if (available.length !== 1) return "choose-size";

    handleAddVariant(variant, available[0].size);
    return "added";
  };

  return (
    <div className="flex h-full min-h-0 max-h-[90dvh] flex-col gap-4 overflow-hidden">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold max-sm:text-xl">
            Ponto de Venda
          </h1>

          <p className="text-muted-foreground text-sm">
            Registrar vendas presenciais de forma rápida
          </p>
        </div>

        <div className="flex max-w-sm items-center gap-2 sm:w-full">
          <SearchCustomers
            customers={customers}
            selectedCustomer={selectedCustomer}
            onSelectCustomer={(customer) => {
              setSelectedCustomer(customer);
              toast.success(`${customer.name} selecionado para a venda.`);
            }}
          />

          <PdvCartMobile selectedCustomer={selectedCustomer} />
        </div>
      </header>

      <div className="flex h-full min-h-0 flex-1 gap-6 overflow-hidden">
        {/* Grade de variantes */}
        <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-hidden">
          {/* Busca */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="text-muted-foreground absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2" />

              <Input
                ref={searchRef}
                placeholder="Buscar produto, variante ou código de barras..."
                value={searchQuery}
                onChange={(e) => {
                  const { value } = e.target;
                  const code = normalizeBarcode(value);
                  // Só troca o texto quando há um zero sobrando
                  setSearchQuery(code === value.trim() ? value : code);
                }}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;

                  e.currentTarget.select();

                  // Impede que o card também abra o diálogo de tamanho
                  if (handleBarcode(e.currentTarget.value) === "added") {
                    e.stopPropagation();
                  }
                }}
                className="w-full rounded-lg pl-8 text-sm"
              />
            </div>

            <BarcodeScannerDialog
              onScan={(code) => {
                if (handleBarcode(code) === "not-found") {
                  toast.error(`Nenhum produto com o código ${code}.`);
                }
              }}
            />
          </div>

          {/* Filtros */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden">
            <Button
              variant={selectedCategory === null ? "secondary" : "outline"}
              size="sm"
              onClick={() => setSelectedCategory(null)}
            >
              Todos
            </Button>

            {categories.map((category) => (
              <Button
                key={category.id}
                variant={
                  selectedCategory === category.id
                    ? "secondary"
                    : "outline"
                }
                size="sm"
                onClick={() => setSelectedCategory(category.id)}
              >
                {category.name}
              </Button>
            ))}

            <Button
              variant="outline"
              size="sm"
              className="text-muted-foreground shrink-0 rounded-full"
              onClick={() => toast.info("Filtro de ofertas ativado.")}
            >
              <Sparkles className="text-primary mr-1.5 size-3.5" />
              Ofertas
            </Button>

            <div className="ml-auto flex shrink-0 items-center gap-2">
              <Button
                variant="outline"
                size="icon-sm"
                className="rounded-lg"
              >
                <SlidersHorizontal className="size-3.5" />
              </Button>
            </div>
          </div>

          {/* Produtos */}
          <div className="scroll-fade-y min-h-0 flex-1 overflow-y-auto pr-3 max-sm:pr-1">
            <div className="space-y-4 p-0.5 pb-4">
              <div className="flex flex-wrap gap-4 max-sm:grid max-sm:grid-cols-2">
                {filteredVariants.map((variant) => (
                  <PdvProductCard
                    key={variant.id}
                    variant={variant}
                    isSelected={
                      cart?.items.some(
                        (item: typeof cartItemTable.$inferSelect) =>
                          item.productVariantId === variant.id,
                      ) ?? false
                    }
                    enableEnterAction={filteredVariants.length === 1}
                    onAdd={handleAddVariant}
                    customerId={selectedCustomer?.id}
                  />
                ))}
              </div>

              {filteredVariants.length === 0 && (
                <div className="text-muted-foreground flex h-40 flex-col items-center justify-center gap-2">
                  <Dumbbell className="size-8" />

                  <p className="text-sm">
                    Nenhuma variante encontrada.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        <PdvCart selectedCustomer={selectedCustomer} />
      </div>
    </div>
  );
};

export default PdvContent;