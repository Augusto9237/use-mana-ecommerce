"use client";

import { useState } from "react";
import Link from "next/link";
import { BoxesIcon, EllipsisVertical, Pencil, TrashIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CreateProductVariantForm } from "@/components/admin/create-product-variant-form";
import { deleteProductVariant } from "@/actions/delete-product-variant";
import ProductBarcode from "@/app/admin/products/components/product-barcode";

interface Variant {
  id: string;
  color: string;
  barcode: string | null;
  productId: string;
  name: string;
  createdAt: Date;
  slug: string;
  imageUrl: string[];
  sizeInStock: {
    size: string;
    stock: number;
  }[];
  costInCents: number;
  priceInCents: number;
  discountPriceInCents: number | null;
}

interface VariantActionsDropdownProps {
  variant: Variant;
  productName: string
}

export function VariantActionsDropdown({
  variant,
  productName
}: VariantActionsDropdownProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  async function handleDelete() {
    setIsDeleting(true);
    try {
      await deleteProductVariant(variant.id);
      toast.success("Variante excluída com sucesso!");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Erro ao excluir variante";
      toast.error(message);
    } finally {
      setIsDeleting(false);
      setConfirmOpen(false);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="flex size-8 text-muted-foreground data-[state=open]:bg-muted"
            size="icon"
          >
            <EllipsisVertical />
            <span className="sr-only">Abrir menu</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-32"
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          <DropdownMenuItem onSelect={() => setEditOpen(true)}>
            <Pencil className="mr-2 size-4" />
            Editar
          </DropdownMenuItem>

          <DropdownMenuItem
            variant="destructive"
            onSelect={() => setConfirmOpen(true)}
          >
            <TrashIcon className="mr-2 size-4" />
            Excluir
          </DropdownMenuItem>

          <ProductBarcode
            barcode={variant.barcode}
            variantName={`${productName}- ${variant.name}`}
          />
        </DropdownMenuContent>
      </DropdownMenu>

      <CreateProductVariantForm
        productId={variant.productId}
        variant={variant}
        open={editOpen}
        onOpenChange={setEditOpen}
      />

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir variante</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir a variante{" "}
              <span className="font-semibold text-foreground">{variant.name}</span>?
            </AlertDialogDescription>
            <p className="text-xs text-muted-foreground">Esta ação não pode ser desfeita.</p>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isDeleting}
              variant="destructive"
            >
              {isDeleting ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
