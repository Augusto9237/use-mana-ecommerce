'use client'

import { type Dispatch, type SetStateAction } from "react";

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
import {
    ToggleGroup,
    ToggleGroupItem,
} from "@/components/ui/toggle-group";
import { categoryTable, productTable, productVariantTable } from "@/db/schema";

type VariantWithProduct = typeof productVariantTable.$inferSelect & {
    product: typeof productTable.$inferSelect & {
        category: typeof categoryTable.$inferSelect | null;
    };
};

interface AlertSizeProps {
    setSelectedSize: Dispatch<SetStateAction<string>>;
    variant: VariantWithProduct;
    currentSize: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    handleAdd: () => void;
}

export function AlertSize({
    setSelectedSize,
    variant,
    currentSize,
    open,
    onOpenChange,
    handleAdd,
}: AlertSizeProps) {
    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{variant.product.name} - {variant.name}</AlertDialogTitle>
                    <AlertDialogDescription>
                        Selecione um tamanho desejado para assim adicionar ao carrinho
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <ToggleGroup
                    variant="outline"
                    type="single"
                    value={currentSize}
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
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={handleAdd} disabled={!currentSize}>
                        Adicionar
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}