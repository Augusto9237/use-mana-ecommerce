"use client";

import { ScanBarcode } from "lucide-react";
import dynamic from "next/dynamic";
import { type ComponentProps, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { normalizeBarcode } from "@/helpers/barcode";

import { AlertSize } from "./alert-size";

const Scanner = dynamic(
  () => import("@yudiel/react-qr-scanner").then((mod) => mod.Scanner),
  { ssr: false },
);

type VariantWithProduct = ComponentProps<typeof AlertSize>["variant"];

interface BarcodeScannerDialogProps {
  variants: VariantWithProduct[];
  onAdd: (variant: VariantWithProduct, size: string) => void;
}

export default function BarcodeScannerDialog({
  variants,
  onAdd,
}: BarcodeScannerDialogProps) {
  const [open, setOpen] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [variant, setVariant] = useState<VariantWithProduct | null>(null);
  const [selectedSize, setSelectedSize] = useState("");

  const handleScan = (raw: string) => {
    setOpen(false);

    const code = normalizeBarcode(raw);
    const found = variants.find(
      (item) => item.barcode && normalizeBarcode(item.barcode) === code,
    );

    if (!found) {
      toast.error(`Nenhum produto com o código ${code}.`);
      return;
    }

    const firstSize = found.sizeInStock.find((item) => item.stock > 0)?.size;
    if (!firstSize) {
      toast.error(`${found.product.name} está sem estoque.`);
      return;
    }

    // O item só entra na venda depois da confirmação do tamanho
    setVariant(found);
    setSelectedSize(firstSize);
    setAlertOpen(true);
  };

  const handleAdd = () => {
    if (variant) onAdd(variant, selectedSize);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Ler código de barras com a câmera"
          >
            <ScanBarcode />
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ler código de barras</DialogTitle>
            <DialogDescription>
              Aponte a câmera para a etiqueta do produto.
            </DialogDescription>
          </DialogHeader>
          {/* Montado só com o diálogo aberto, então a câmera desliga ao fechar */}
          <Scanner
            formats={["upc_a", "ean_13", "code_128"]}
            constraints={{ facingMode: "environment" }}
            onScan={([result]) => handleScan(result.rawValue)}
            onError={() =>
              toast.error(
                "Não foi possível usar a câmera. Verifique a permissão.",
              )
            }
          />
        </DialogContent>
      </Dialog>

      {variant && (
        <AlertSize
          variant={variant}
          currentSize={selectedSize}
          setSelectedSize={setSelectedSize}
          open={alertOpen}
          onOpenChange={setAlertOpen}
          handleAdd={handleAdd}
        />
      )}
    </>
  );
}