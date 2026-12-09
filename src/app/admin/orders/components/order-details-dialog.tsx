"use client";

import {
  Calendar,
  CreditCard,
  Eye,
  Mail,
  MapPin,
  Package,
  Phone,
  User,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import React, { useState, useTransition } from "react";
import { toast } from "sonner";

import { approveLatePaymentForFulfillment } from "@/actions/approve-late-payment-review";
import { updateOrderStatus } from "@/actions/update-order-status";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { formatCentsToBRL } from "@/helpers/money";

interface OrderDetailsDialogProps {
  order: {
    id: string;
    userId: string;
    recipientName: string;
    street: string | null;
    number: string | null;
    complement: string | null;
    city: string | null;
    state: string | null;
    neighborhood: string | null;
    zipCode: string | null;
    country: string | null;
    phone: string | null;
    email: string;
    cpfOrCnpj: string | null;
    totalPriceInCents: number;
    shippingFeeInCents: number;
    status: "pending" | "paid" | "canceled";
    paymentReviewStatus:
      | "not_required"
      | "pending_review"
      | "approved_for_fulfillment"
      | "refunded";
    refundStatus: "processing" | "failed" | "unknown" | "succeeded" | null;
    stockReviewStatus: "not_required" | "insufficient_stock" | "resolved";
    stockShortfall: number;
    stockShortfallItems: Array<{
      productVariantId: string;
      size: string | null;
      quantity: number;
    }>;
    createdAt: Date;
    user: {
      name: string;
      email: string;
    };
    items: Array<{
      id: string;
      quantity: number;
      priceInCents: number;
      size: string | null;
      productVariant: {
        id: string;
        name: string;
        imageUrl: string[] | string;
        priceInCents: number;
        product: {
          name: string;
        };
      };
    }>;
  };
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function OrderDetailsDialog({
  order,
}: OrderDetailsDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [refundConfirmationOpen, setRefundConfirmationOpen] = useState(false);
  const router = useRouter();

  const handleReviewDecision = (decision: "approve" | "refund") => {
    startTransition(async () => {
      try {
        if (decision === "approve") {
          await approveLatePaymentForFulfillment(order.id);
          toast.success("Pedido liberado para expedição.");
        } else {
          await updateOrderStatus({ orderId: order.id, status: "canceled" });
          toast.success(
            order.refundStatus === "unknown"
              ? "Reconciliação do reembolso concluída."
              : "Reembolso processado e pedido cancelado.",
          );
        }
        setRefundConfirmationOpen(false);
        router.refresh();
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Não foi possível atualizar a análise.";
        toast.error(message);
      }
    });
  };



  return (
    <Dialog open={internalOpen} onOpenChange={setInternalOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="justify-start gap-2">
          <Eye className="size-4 text-muted-foreground hover:text-foreground" />
          <span >Ver Detalhes</span>
        </Button>
      </DialogTrigger>
      <DialogContent style={{ maxWidth: '600px' }} className="h-[90vh] max-h-[90vh] flex flex-col p-0 pb-6 overflow-hidden">
        <DialogHeader className="p-6 pb-4 border-b">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <DialogTitle>
                <span>Pedido</span>
              </DialogTitle>
              <DialogDescription className="flex items-center gap-2">
                <Calendar className="size-3.5" />
                Realizado em {new Date(order.createdAt).toLocaleDateString("pt-BR")} às{" "}
                {new Date(order.createdAt).toLocaleTimeString("pt-BR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {order.paymentReviewStatus === "pending_review" && (
          <section
            role="alert"
            className="mx-6 rounded-lg border border-destructive/50 bg-destructive/5 p-4"
          >
            <h3 className="font-semibold text-destructive">
              Pagamento tardio — análise obrigatória
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              O pagamento foi aprovado após o cancelamento. O pedido está
              bloqueado para expedição até você liberar o atendimento ou
              solicitar o reembolso.
            </p>
            {order.stockReviewStatus === "insufficient_stock" && (
              <StockShortfallDetails order={order} />
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {order.refundStatus !== "unknown" &&
                order.refundStatus !== "processing" &&
                order.refundStatus !== "succeeded" && (
                  <Button
                    disabled={isPending}
                    onClick={() => handleReviewDecision("approve")}
                  >
                    {order.stockReviewStatus === "insufficient_stock"
                      ? "Confirmar estoque reposto e liberar"
                      : "Liberar para expedição"}
                  </Button>
                )}
              <AlertDialog
                open={refundConfirmationOpen}
                onOpenChange={setRefundConfirmationOpen}
              >
                <AlertDialogTrigger asChild>
                  <Button
                    variant="destructive"
                    disabled={
                      isPending ||
                      order.refundStatus === "processing" ||
                      order.refundStatus === "succeeded"
                    }
                  >
                    {order.refundStatus === "processing"
                      ? "Reembolso em andamento"
                      : order.refundStatus === "unknown"
                      ? "Reconciliar reembolso"
                      : "Reembolsar pedido"}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      {order.refundStatus === "unknown"
                        ? "Reconciliar reembolso?"
                        : "Reembolsar pedido?"}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      {order.refundStatus === "unknown"
                        ? "O sistema consultará o Mercado Pago e reutilizará a mesma chave idempotente se precisar repetir a solicitação. O pedido permanece bloqueado enquanto o resultado for incerto."
                        : "O Mercado Pago receberá uma solicitação de reembolso integral. O pedido será cancelado após a confirmação."}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={isPending}>
                      Voltar
                    </AlertDialogCancel>
                    <AlertDialogAction
                      variant="destructive"
                      disabled={isPending}
                      onClick={(event) => {
                        event.preventDefault();
                        handleReviewDecision("refund");
                      }}
                    >
                      {order.refundStatus === "unknown"
                        ? "Reconciliar"
                        : "Confirmar reembolso"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </section>
        )}
        {order.stockReviewStatus === "insufficient_stock" &&
          order.paymentReviewStatus !== "pending_review" && (
            <section
              role="alert"
              className="mx-6 rounded-lg border border-destructive/50 bg-destructive/5 p-4"
            >
              <h3 className="font-semibold text-destructive">
                Estoque insuficiente — expedição bloqueada
              </h3>
              <StockShortfallDetails order={order} />
              <Button
                className="mt-3"
                disabled={
                  isPending ||
                  order.refundStatus === "processing" ||
                  order.refundStatus === "unknown" ||
                  order.refundStatus === "succeeded"
                }
                onClick={() => handleReviewDecision("approve")}
              >
                Confirmar estoque reposto e liberar
              </Button>
            </section>
          )}
        {order.refundStatus === "unknown" &&
          order.paymentReviewStatus !== "pending_review" && (
            <section
              role="alert"
              className="mx-6 rounded-lg border border-destructive/50 bg-destructive/5 p-4"
            >
              <h3 className="font-semibold text-destructive">
                Resultado do reembolso não confirmado
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Não libere este pedido para expedição até reconciliar a
                operação com o Mercado Pago.
              </p>
              <AlertDialog
                open={refundConfirmationOpen}
                onOpenChange={setRefundConfirmationOpen}
              >
                <AlertDialogTrigger asChild>
                  <Button
                    className="mt-3"
                    variant="destructive"
                    disabled={isPending}
                  >
                    Reconciliar reembolso
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Reconciliar reembolso?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      O sistema consultará o Mercado Pago e reutilizará a mesma
                      chave idempotente caso precise repetir a solicitação. O
                      pedido continuará bloqueado enquanto o resultado for
                      incerto.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={isPending}>
                      Voltar
                    </AlertDialogCancel>
                    <AlertDialogAction
                      variant="destructive"
                      disabled={isPending}
                      onClick={(event) => {
                        event.preventDefault();
                        handleReviewDecision("refund");
                      }}
                    >
                      Reconciliar
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </section>
          )}

        <ScrollArea className="flex-1 min-h-0 px-6">
          <div className="flex flex-col gap-6">
            {/* Top: Cliente e Endereço */}
            <div className="flex flex-col gap-6">
              {/* Informações do Cliente */}
              <div>
                <h3 className="font-semibold tracking-wider text-muted-foreground mb-4 flex items-center gap-2">
                  <User className="size-4" />
                  Informações do Cliente
                </h3>
                <div className="bg-muted/30 p-4 rounded-xl border border-muted/50 space-y-3">
                  <div className="flex items-start gap-3">
                    <User className="size-4 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="text-xs text-muted-foreground">Nome</p>
                      <p className="text-sm font-medium text-foreground">
                        {order.recipientName}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Mail className="size-4 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="text-xs text-muted-foreground">E-mail</p>
                      <p className="text-sm font-medium text-foreground break-all">
                        {order.email}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Phone className="size-4 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="text-xs text-muted-foreground">Telefone</p>
                      <p className="text-sm font-medium text-foreground">
                        {order.phone ?? "Não informado"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <CreditCard className="size-4 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="text-xs text-muted-foreground">CPF / CNPJ</p>
                      <p className="text-sm font-medium text-foreground">
                        {order.cpfOrCnpj ?? "Não informado"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Endereço de Entrega */}
              <div>
                <h3 className="font-semibold tracking-wider text-muted-foreground mb-4 flex items-center gap-2">
                  <MapPin className="size-4" />
                  {order.street ? "Endereço de Entrega" : "Retirada na loja"}
                </h3>
                <div className="bg-muted/30 p-4 rounded-xl border border-muted/50 space-y-2.5 text-sm">
                  {order.street ? (
                    <>
                      <p className="font-medium text-foreground">
                        {order.recipientName}
                      </p>
                      <p className="text-muted-foreground">
                        {order.street}, Nº {order.number ?? ""}
                        {order.complement && ` - ${order.complement}`}
                      </p>
                      <p className="text-muted-foreground">
                        {order.neighborhood}
                      </p>
                      <p className="text-muted-foreground">
                        {order.city} - {order.state}
                      </p>
                      <p className="text-muted-foreground font-mono">
                        CEP: {order.zipCode}
                      </p>
                    </>
                  ) : (
                    <p className="text-muted-foreground">
                      O cliente retirará o pedido na loja.
                    </p>
                  )}
                </div>
              </div>
            </div>

            <Separator />

            {/* Middle: Itens do Pedido */}
            <div>
              <h3 className="font-semibold tracking-wider text-muted-foreground mb-4 flex items-center gap-2">
                <Package className="size-4" />
                Itens do Pedido
              </h3>
              <div className="space-y-4">
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-4 bg-muted/30 p-3 rounded-xl border border-muted"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative size-14 rounded-md overflow-hidden bg-white border flex-shrink-0">
                        <Image
                          src={
                            Array.isArray(item.productVariant.imageUrl)
                              ? item.productVariant.imageUrl[0] ?? "/placeholder.png"
                              : item.productVariant.imageUrl || "/placeholder.png"
                          }
                          alt={item.productVariant.product.name}
                          fill
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-medium text-foreground truncate">
                          {item.productVariant.product.name}
                        </h4>
                        <p className="text-xs text-muted-foreground truncate">
                          Variante: {item.productVariant.name} • Tamanho:{" "}
                          {item.size ?? "Tamanho não registrado"}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Qtd: {item.quantity} × {formatCentsToBRL(item.priceInCents)}
                        </p>
                      </div>
                    </div>
                    <div className="text-sm font-semibold text-right flex-shrink-0">
                      {formatCentsToBRL(item.priceInCents * item.quantity)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-card p-4 rounded-xl space-y-2.5 border border-muted/50 w-full">
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Subtotal</span>
                <span>{formatCentsToBRL(order.totalPriceInCents - order.shippingFeeInCents)}</span>
              </div>
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Frete</span>
                <span>{formatCentsToBRL(order.shippingFeeInCents)}</span>
              </div>
              <Separator />
              <div className="flex justify-between font-semibold text-lg text-primary">
                <span>Total</span>
                <span className="text-lg">
                  {formatCentsToBRL(order.totalPriceInCents)}
                </span>
              </div>
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

function StockShortfallDetails({
  order,
}: {
  order: OrderDetailsDialogProps["order"];
}) {
  return (
    <div className="mt-2 text-sm text-muted-foreground">
      <p>
        Faltam {order.stockShortfall} unidade(s). Reponha o estoque dos itens
        abaixo antes de confirmar:
      </p>
      <ul className="mt-1 list-inside list-disc">
        {order.stockShortfallItems.map((item, index) => {
          const variantName =
            order.items.find(
              (orderItem) =>
                orderItem.productVariant.id === item.productVariantId,
            )?.productVariant.name ?? "Variante desconhecida";

          return (
            <li key={`${item.productVariantId}-${item.size ?? "unknown"}-${index}`}>
              {variantName}, tamanho {item.size ?? "não registrado"}:{" "}
              {item.quantity} unidade(s)
            </li>
          );
        })}
      </ul>
    </div>
  );
}
