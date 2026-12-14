"use client";

import bwipjs from "bwip-js/browser";
import { Barcode } from "lucide-react";
import Image from "next/image";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { isValidUpca } from "@/helpers/barcode";

import PrintBarcodeButton from "./print-barcode-button";

interface ProductBarcodeProps {
  barcode: string | null;
  variantName: string;
}

function isValidEan13(value: string) {
  if (!/^\d{13}$/.test(value)) {
    return false;
  }

  const digits = [...value].map(Number);
  const sum = digits
    .slice(0, 12)
    .reduce((total, digit, index) => total + digit * (index % 2 === 0 ? 1 : 3), 0);

  return (10 - (sum % 10)) % 10 === digits[12];
}

export default function ProductBarcode({
  barcode,
  variantName,
}: ProductBarcodeProps) {
  const value = barcode?.trim();

  if (!value) {
    return null;
  }

  if (!/^[\x20-\x7e]+$/.test(value)) {
    return (
      <p className="text-sm text-muted-foreground">
        O código salvo contém caracteres que não podem ser representados no
        código de barras.
      </p>
    );
  }

  const bcid = isValidUpca(value)
    ? "upca"
    : isValidEan13(value)
      ? "ean13"
      : "code128";

  const svg = bwipjs.toSVG({
    bcid,
    text: value,
    scale: 2,
    height: 12,
    includetext: true,
    textxalign: "center",
    padding: 8,
  });
  const imageSource = `data:image/svg+xml;base64,${btoa(svg)}`;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost">
          <Barcode /> Cod. Barras
        </Button>
      </DialogTrigger>
      <DialogContent className="min-w-0 overflow-x-hidden">
        <DialogHeader>
          <DialogTitle>Código de barras</DialogTitle>
          <DialogDescription className="min-w-0 break-words">
            {variantName}
          </DialogDescription>
        </DialogHeader>
        <div className="barcode-print-target mx-auto w-full min-w-0 max-w-full overflow-hidden rounded-md border bg-white p-2">
          <p className="w-full break-words text-center font-semibold text-black">
            {variantName}
          </p>
          <Image
            src={imageSource}
            alt={`Código de barras ${value}`}
            width={360}
            height={100}
            unoptimized
            className="block h-auto w-full max-w-full"
          />
        </div>
        <DialogFooter className="w-full min-w-0 print:hidden">
          <PrintBarcodeButton
            variantName={variantName}
            imageSource={imageSource}
            alt={`Código de barras ${value}`}
          />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
