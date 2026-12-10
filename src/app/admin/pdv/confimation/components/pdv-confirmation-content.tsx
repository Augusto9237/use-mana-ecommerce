"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  CreditCard,
  Loader2,
  MapPin,
  QrCode,
  ShoppingCart,
  Store,
  Truck,
  User,
  Printer,
} from "lucide-react";
import { toast } from "sonner";

import { finishPdvOrder, updatePdvCartShippingAddress } from "@/actions/pdv";
import { AddressForm } from "@/components/common/address-form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldContent,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { shippingAddressTable } from "@/db/schema";
import { formatCentsToBRL } from "@/helpers/money";
import { cn } from "@/lib/utils";

import { PdvPrintAlertDialog } from "./pdv-print-alert-dialog";
import { PdvReceiptDialog } from "./pdv-receipt-dialog";
import type { PdvReceiptData } from "./pdv-receipt";
import { ButtonBack } from "@/components/ui/button-back";

type ShippingAddress = typeof shippingAddressTable.$inferSelect;

interface CartItemData {
  id: string;
  name: string;
  variantName: string;
  color: string;
  size: string;
  quantity: number;
  priceInCents: number;
  imageUrl: string;
}

interface CustomerData {
  id: string;
  name: string;
  email: string;
  image?: string | null;
}

interface PdvConfirmationContentProps {
  customer: CustomerData;
  addresses: ShippingAddress[];
  defaultShippingAddressId: string | null;
  initialShippingFeeInCents: number | null;
  items: CartItemData[];
}

export function PdvConfirmationContent({
  customer,
  addresses: initialAddresses,
  defaultShippingAddressId,
  initialShippingFeeInCents,
  items: initialItems,
}: PdvConfirmationContentProps) {
  const router = useRouter();
  const [addresses, setAddresses] =
    useState<ShippingAddress[]>(initialAddresses);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    defaultShippingAddressId || addresses[0]?.id || null,
  );
  const [deliveryType, setDeliveryType] = useState<"pickup" | "delivery">(
    "pickup",
  );
  const [paymentMethod, setPaymentMethod] = useState<
    "money" | "pix" | "credit_card" | "debit_card"
  >("pix");

  const [shippingFeeInCents, setShippingFeeInCents] = useState<number>(
    initialShippingFeeInCents ?? 0,
  );
  const [isCalculatingShipping, setIsCalculatingShipping] = useState(false);
  const [isFinishingOrder, setIsFinishingOrder] = useState(false);

  // Estados para impressão e comprovante do pedido
  const [receiptModalData, setReceiptModalData] =
    useState<PdvReceiptData | null>(null);
  const [isPrintAlertOpen, setIsPrintAlertOpen] = useState(false);
  const [isReceiptPreviewOpen, setIsReceiptPreviewOpen] = useState(false);
  const [isSaleCompleted, setIsSaleCompleted] = useState(false);

  // Preserva os itens no estado para que a revalidação da Server Action não apague a tela após o banco limpar o carrinho
  const [items] = useState<CartItemData[]>(initialItems);

  // Cálculos financeiros
  const subtotalInCents = items.reduce(
    (acc, item) => acc + item.priceInCents * item.quantity,
    0,
  );
  const finalShippingFee = deliveryType === "pickup" ? 0 : shippingFeeInCents;
  const totalInCents = subtotalInCents + finalShippingFee;

  // Calcular frete para o endereço selecionado
  const handleCalculateShipping = async () => {
    if (!selectedAddressId) {
      toast.error("Selecione um endereço para calcular o frete.");
      return;
    }

    try {
      setIsCalculatingShipping(true);
      const shipping = await updatePdvCartShippingAddress({
        customerId: customer.id,
        shippingAddressId: selectedAddressId,
      });

      if (shipping.shippingFeeInCents === null) {
        throw new Error(
          "Não foi possível calcular o frete para esse endereço.",
        );
      }

      setShippingFeeInCents(shipping.shippingFeeInCents);
      toast.success(
        `Frete tabelado via ${shipping.transportadora}: ${formatCentsToBRL(shipping.shippingFeeInCents)}.`,
      );
    } catch (error: any) {
      toast.error(error.message || "Erro ao calcular frete.");
      console.error(error);
    } finally {
      setIsCalculatingShipping(false);
    }
  };

  // Concluir a venda do PDV
  const handleFinishSale = async () => {
    const addressToUse = selectedAddressId || addresses[0]?.id;

    if (deliveryType === "delivery" && !addressToUse) {
      toast.error(
        "É necessário ter ao menos um endereço de cadastro para o cliente.",
      );
      return;
    }

    if (deliveryType === "delivery" && shippingFeeInCents === 0) {
      toast.warning(
        "Atenção: O frete ainda não foi calculado. Calcule o frete ou confirme a taxa zerada.",
      );
    }

    try {
      setIsFinishingOrder(true);
      const result = await finishPdvOrder({
        customerId: customer.id,
        shippingAddressId: addressToUse,
        paymentMethod,
        deliveryType,
      });

      if (result.success && result.orderId) {
        setIsSaleCompleted(true);
        toast.success("Venda finalizada com sucesso no PDV!");

        const addressUsed =
          addresses.find((a) => a.id === addressToUse) || null;

        const receiptData: PdvReceiptData = {
          orderId: result.orderId,
          date: new Date(),
          customer: {
            name: customer.name,
            email: customer.email,
          },
          address: addressUsed,
          deliveryType,
          paymentMethod,
          items,
          subtotalInCents,
          shippingFeeInCents: result.shippingFeeInCents,
          totalInCents: subtotalInCents + result.shippingFeeInCents,
        };

        setReceiptModalData(receiptData);
        setIsPrintAlertOpen(true);
      }
    } catch (error: any) {
      toast.error(error.message || "Erro ao concluir a venda.");
      console.error(error);
    } finally {
      setIsFinishingOrder(false);
    }
  };

  // Resposta do Alert Dialog de Impressão
  const handleConfirmPrint = () => {
    setIsPrintAlertOpen(false);
    toast.success("Enviando comprovante para impressão...");
    setTimeout(() => {
      window.print();
    }, 250);
  };

  const handleSkipPrint = () => {
    setIsPrintAlertOpen(false);
    toast.info("Venda concluída sem impressão do comprovante.");
  };

  // Visualizar / Imprimir comprovante ou prévia completa
  const handleOpenReceiptPreview = () => {
    const addressUsed =
      addresses.find((a) => a.id === (selectedAddressId || addresses[0]?.id)) ||
      null;

    setReceiptModalData(
      receiptModalData || {
        orderId: "PREVIA",
        date: new Date(),
        customer: {
          name: customer.name,
          email: customer.email,
        },
        address: addressUsed,
        deliveryType,
        paymentMethod,
        items,
        subtotalInCents,
        shippingFeeInCents: finalShippingFee,
        totalInCents,
      },
    );
    setIsReceiptPreviewOpen(true);
  };

  return (
    <div className="space-y-6 flex-1">
      {/* Barra de navegação e cabeçalho */}
      <div className="flex items-center gap-4">
        <ButtonBack />
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Finalização da Venda
          </h1>
          <p className="text-muted-foreground text-sm">
            Confirme os dados de entrega, resumo dos produtos e forma de
            pagamento.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        {/* Coluna da esquerda: Tipo de Entrega e Endereço */}
        <div className="space-y-5 lg:col-span-2">
          {/* 1. Modalidade de entrega */}
          <Card>
            <CardHeader className="border-border border-b">
              <CardTitle className="flex items-center gap-2">
                Modalidade de Entrega
              </CardTitle>
              <CardDescription>
                Escolha se o cliente irá retirar no balcão da loja ou receber
                via entrega
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div
                  onClick={() => setDeliveryType("pickup")}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-all",
                    deliveryType === "pickup"
                      ? "border-primary bg-primary/5 ring-primary ring-1"
                      : "border-border hover:bg-muted/40",
                  )}
                >
                  <Store className="text-primary mt-0.5 size-5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold">Retirada no Balcão</p>
                    <p className="text-muted-foreground mt-0.5 text-xs">
                      Cliente retira o produto presencialmente no PDV.
                    </p>
                    <span className="mt-2 inline-block text-xs font-bold text-emerald-500">
                      Frete Grátis
                    </span>
                  </div>
                </div>

                <div
                  onClick={() => setDeliveryType("delivery")}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-all",
                    deliveryType === "delivery"
                      ? "border-primary bg-primary/5 ring-primary ring-1"
                      : "border-border hover:bg-muted/40",
                  )}
                >
                  <Truck className="text-primary mt-0.5 size-5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold">Entrega no Endereço</p>
                    <p className="text-muted-foreground mt-0.5 text-xs">
                      Envio via Mototaxi / Barco para o endereço do cliente.
                    </p>
                    <span className="text-primary mt-2 inline-block text-xs font-semibold">
                      {shippingFeeInCents > 0
                        ? formatCentsToBRL(shippingFeeInCents)
                        : "Calcular frete"}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 2. Seleção de Endereço (semelhante ao identification/addresses) */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  Endereço de Entrega
                </CardTitle>
                <CardDescription>
                  {deliveryType === "delivery"
                    ? "Selecione para onde o pedido será enviado"
                    : "Endereço vinculado ao cadastro do cliente"}
                </CardDescription>
              </div>

              <AddressForm
                customerId={customer.id}
                customerDefaultInfo={{
                  name: customer.name,
                  email: customer.email,
                }}
                onSuccess={(newId) => {
                  setSelectedAddressId(newId);
                  setShippingFeeInCents(0);
                  router.refresh();
                }}
              />
            </CardHeader>
            <CardContent className="space-y-4">
              {addresses.length === 0 ? (
                <div className="rounded-lg border border-dashed py-6 text-center">
                  <MapPin className="text-muted-foreground mx-auto mb-2 size-8 opacity-40" />
                  <p className="text-sm font-medium">
                    Nenhum endereço cadastrado
                  </p>
                  <p className="text-muted-foreground mb-3 text-xs">
                    Cadastre o endereço do cliente para prosseguir com a venda.
                  </p>
                </div>
              ) : (
                <ScrollArea className="max-h-64">
                  <RadioGroup
                    value={selectedAddressId || ""}
                    onValueChange={(val) => {
                      setSelectedAddressId(val);
                      setShippingFeeInCents(0);
                    }}
                    className="space-y-2 pr-2"
                  >
                    {addresses.map((addr) => (
                      <FieldLabel
                        key={addr.id}
                        htmlFor={addr.id}
                        className={cn(
                          "block cursor-pointer rounded-lg border transition-colors",
                          selectedAddressId === addr.id
                            ? "border-primary bg-primary/5"
                            : "border-border hover:bg-muted/30",
                        )}
                      >
                        <Field
                          orientation="horizontal"
                          className="items-center justify-between gap-3"
                        >
                          <FieldContent className="min-w-0">
                            <FieldTitle className="text-sm font-medium">
                              {addr.recipientName}
                            </FieldTitle>
                            <p className="text-muted-foreground truncate text-xs">
                              {addr.street}, {addr.number}
                              {addr.complement && ` - ${addr.complement}`}
                            </p>
                            <p className="text-muted-foreground text-xs">
                              {addr.neighborhood}, {addr.city} - {addr.state} •
                              CEP {addr.zipCode}
                            </p>
                          </FieldContent>
                          <RadioGroupItem value={addr.id} id={addr.id} />
                        </Field>
                      </FieldLabel>
                    ))}
                  </RadioGroup>
                </ScrollArea>
              )}

              {/* Botão de calcular frete caso seja entrega */}
              {deliveryType === "delivery" && addresses.length > 0 && (
                <div className="pt-2">
                  <Button
                    variant="outline"
                    className="w-full"
                    disabled={!selectedAddressId || isCalculatingShipping}
                    onClick={handleCalculateShipping}
                  >
                    {isCalculatingShipping ? (
                      <>
                        <Loader2 className="mr-2 size-4 animate-spin" />
                        Calculando frete tabelado...
                      </>
                    ) : (
                      <>
                        <Truck className="mr-2 size-4" />
                        {shippingFeeInCents > 0
                          ? "Recalcular Frete"
                          : "Calcular Frete"}
                      </>
                    )}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 3. Forma de Pagamento no PDV */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                Forma de Pagamento
              </CardTitle>
              <CardDescription>
                Selecione como o cliente realizou o pagamento
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div
                  onClick={() => setPaymentMethod("pix")}
                  className={cn(
                    "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border p-3 text-center transition-all",
                    paymentMethod === "pix"
                      ? "border-primary bg-primary/5 ring-primary font-semibold ring-1"
                      : "border-border hover:bg-muted/40",
                  )}
                >
                  <QrCode className="text-primary size-5" />
                  <span className="text-xs">PIX</span>
                </div>

                <div
                  onClick={() => setPaymentMethod("credit_card")}
                  className={cn(
                    "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border p-3 text-center transition-all",
                    paymentMethod === "credit_card"
                      ? "border-primary bg-primary/5 ring-primary font-semibold ring-1"
                      : "border-border hover:bg-muted/40",
                  )}
                >
                  <CreditCard className="text-primary size-5" />
                  <span className="text-xs">Crédito</span>
                </div>

                <div
                  onClick={() => setPaymentMethod("debit_card")}
                  className={cn(
                    "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border p-3 text-center transition-all",
                    paymentMethod === "debit_card"
                      ? "border-primary bg-primary/5 ring-primary font-semibold ring-1"
                      : "border-border hover:bg-muted/40",
                  )}
                >
                  <CreditCard className="text-primary size-5" />
                  <span className="text-xs">Débito</span>
                </div>

                <div
                  onClick={() => setPaymentMethod("money")}
                  className={cn(
                    "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border p-3 text-center transition-all",
                    paymentMethod === "money"
                      ? "border-primary bg-primary/5 ring-primary font-semibold ring-1"
                      : "border-border hover:bg-muted/40",
                  )}
                >
                  <Banknote className="text-primary size-5" />
                  <span className="text-xs">Dinheiro</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Coluna da direita: Resumo do Pedido e Botão Finalizar */}
        <div className="space-y-5">
          <Card className="w-full">
            <CardHeader className="border-border border-b">
              <CardTitle>Resumo do Pedido</CardTitle>
              <div className="flex flex-col md:flex-row md:gap-2">
                <CardDescription>Cliente: {customer.name}</CardDescription>
                <CardDescription className="max-md:hidden">-</CardDescription>
                <CardDescription>E-mail: {customer.email}</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Lista dos produtos */}
              <ScrollArea className="max-h-80 pr-2">
                <div className="space-y-3">
                  {items.map((item) => (
                    <div
                      className="flex items-center justify-between"
                      key={item.id}
                    >
                      <div className="flex items-center gap-4">
                        <Image
                          src={item.imageUrl}
                          alt={item.name}
                          width={78}
                          height={78}
                          className="aspect-square size-[80px] rounded-lg object-cover"
                        />
                        <div className="flex flex-col gap-1">
                          <p className="text-sm font-semibold">{item.name}</p>
                          <p className="text-muted-foreground text-xs font-medium">
                            {item.variantName} • Tam. {item.size}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end justify-center gap-2">
                        <p className="text-sm font-bold">
                          {formatCentsToBRL(item.priceInCents)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>

              <Separator />

              {/* Linhas de valores */}
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-medium">
                    {formatCentsToBRL(subtotalInCents)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Frete</span>
                  <span className="font-medium">
                    {deliveryType === "pickup" ? (
                      <span className="font-bold text-emerald-500">GRÁTIS</span>
                    ) : shippingFeeInCents > 0 ? (
                      formatCentsToBRL(shippingFeeInCents)
                    ) : (
                      <span className="text-muted-foreground text-xs">
                        Não calculado
                      </span>
                    )}
                  </span>
                </div>

                <Separator />

                <div className="flex items-center justify-between pt-1">
                  <span className="text-base font-bold">Total a Pagar</span>
                  <span className="text-primary text-xl font-extrabold">
                    {formatCentsToBRL(totalInCents)}
                  </span>
                </div>
              </div>

              {/* Botões de Ação */}
              <div className="space-y-2 pt-2">
                {isSaleCompleted ? (
                  <>
                    <Button
                      className="w-full text-base font-semibold"
                      size="lg"
                      onClick={() => setIsPrintAlertOpen(true)}
                    >
                      <Printer className="mr-2 size-5" />
                      Imprimir Comprovante
                    </Button>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <Button
                        variant="default"
                        asChild
                        className="w-full text-xs font-semibold"
                      >
                        <Link href="/admin/pdv">Nova Venda</Link>
                      </Button>
                      <Button
                        variant="secondary"
                        asChild
                        className="w-full text-xs font-semibold"
                      >
                        <Link href="/admin/orders">Ver Pedidos</Link>
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col gap-4">
                    <Button
                      className="w-full text-base font-semibold"
                      size="lg"
                      disabled={isFinishingOrder || items.length === 0}
                      onClick={handleFinishSale}
                    >
                      {isFinishingOrder ? (
                        <>
                          <Loader2 className="mr-2 size-4 animate-spin" />
                          Finalizando venda...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="mr-2 size-5" />
                          Concluir Venda
                        </>
                      )}
                    </Button>
                    <div className="grid grid-cols-2 gap-4">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={handleOpenReceiptPreview}
                      >
                        <Printer className="size-4" />
                        {isSaleCompleted ? "Cupom Fiscal" : "Orçamento"}
                      </Button>
                      <Button variant="outline" asChild size="sm">
                        <Link href="/admin/pdv">Cancelar</Link>
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Alert Dialog de Confirmação para Imprimir */}
      <PdvPrintAlertDialog
        open={isPrintAlertOpen}
        onOpenChange={setIsPrintAlertOpen}
        data={receiptModalData}
        onConfirmPrint={handleConfirmPrint}
        onSkipPrint={handleSkipPrint}
      />

      {/* Modal de Prévia / Visualização Completa do Cupom */}
      <PdvReceiptDialog
        open={isReceiptPreviewOpen}
        onOpenChange={setIsReceiptPreviewOpen}
        data={receiptModalData}
        onNewSale={() => {
          setIsReceiptPreviewOpen(false);
          router.push("/admin/pdv");
        }}
      />
    </div>
  );
}
