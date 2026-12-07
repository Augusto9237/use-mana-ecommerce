"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Minus, Plus, Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface PrintBarcodeButtonProps {
  variantName: string;
  imageSource: string;
  alt: string;
  maxCopies?: number;
}

export default function PrintBarcodeButton({
  variantName,
  imageSource,
  alt,
  maxCopies = 100,
}: PrintBarcodeButtonProps) {
  const [input, setInput] = useState("1");
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const clamp = (value: number) => Math.min(maxCopies, Math.max(1, value));
  const quantity = clamp(parseInt(input, 10) || 1);

  const handlePrint = () => {
    document.body.classList.add("barcode-print-mode");
    window.addEventListener(
      "afterprint",
      () => document.body.classList.remove("barcode-print-mode"),
      { once: true },
    );
    window.print();
  };

  return (
    <>
      <div className="grid w-full min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
        <div className="flex min-w-0 items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Diminuir quantidade"
            disabled={quantity <= 1}
            onClick={() => setInput(String(clamp(quantity - 1)))}
          >
            <Minus className="h-4 w-4" />
          </Button>

          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={maxCopies}
            value={input}
            aria-label="Quantidade de etiquetas"
            className="w-14 min-w-0 shrink-0 px-1 text-center"
            onChange={(e) => setInput(e.target.value)}
            onBlur={() => setInput(String(quantity))}
          />

          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Aumentar quantidade"
            disabled={quantity >= maxCopies}
            onClick={() => setInput(String(clamp(quantity + 1)))}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        <Button
          type="button"
          onClick={handlePrint}
          className="w-full min-w-0 whitespace-normal px-2 text-center leading-tight"
        >
          <Printer className="mr-2 h-4 w-4" />
          Imprimir {quantity} {quantity === 1 ? "etiqueta" : "etiquetas"}
        </Button>
      </div>

      {/* Área só de impressão: repete a etiqueta N vezes */}
      {mounted &&
        createPortal(
          <div className="barcode-print-area" aria-hidden>
            {Array.from({ length: quantity }, (_, i) => (
              <div key={i} className="barcode-label">
                <p className="text-center font-semibold text-black">{variantName}</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageSource}
                  alt={alt}
                  className="mx-auto h-auto max-w-full"
                />
              </div>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}