"use client";

import { ScanBarcode } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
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

const Scanner = dynamic(
  () => import("@yudiel/react-qr-scanner").then((mod) => mod.Scanner),
  { ssr: false },
);

interface BarcodeScannerDialogProps {
  onScan: (code: string) => void;
}

export default function BarcodeScannerDialog({
  onScan,
}: BarcodeScannerDialogProps) {
  const [open, setOpen] = useState(false);

  return (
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
          onScan={([result]) => {
            setOpen(false);
            onScan(result.rawValue);
          }}
          onError={() =>
            toast.error("Não foi possível usar a câmera. Verifique a permissão.")
          }
        />
      </DialogContent>
    </Dialog>
  );
}
