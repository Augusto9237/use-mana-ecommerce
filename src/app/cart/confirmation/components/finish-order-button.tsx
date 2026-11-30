"use client";

import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useFinishOrder } from "@/hooks/mutations/use-finish-order";

interface FinishOrderButtonProps {
  shippingFeeInCents?: number;
  disabled?: boolean;
}

const FinishOrderButton = ({
  shippingFeeInCents,
  disabled,
}: FinishOrderButtonProps) => {
  const finishOrderMutation = useFinishOrder();

  const handleFinishOrder = async () => {
    try {
      const { orderId } = await finishOrderMutation.mutateAsync({
        shippingFeeInCents,
      });

      const response = await fetch("/api/mercadopago/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ orderId }),
      });

      let responseData: unknown;
      try {
        responseData = await response.json();
      } catch {
        throw new Error(
          `Resposta inválida do servidor (HTTP ${response.status}).`,
        );
      }

      if (!response.ok) {
        const apiError =
          typeof responseData === "object" &&
          responseData !== null &&
          "error" in responseData &&
          typeof responseData.error === "string"
            ? responseData.error
            : `Erro ao criar pagamento (HTTP ${response.status}).`;
        throw new Error(apiError);
      }

      if (
        typeof responseData !== "object" ||
        responseData === null ||
        !("initPoint" in responseData) ||
        typeof responseData.initPoint !== "string"
      ) {
        throw new Error(
          "A resposta do servidor não contém o link de pagamento.",
        );
      }

      window.location.href = responseData.initPoint;
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível iniciar o pagamento. Tente novamente.",
      );
    }
  };
  return (
    <>
      <Button
        className="max-sm:w-full"
        size="lg"
        onClick={handleFinishOrder}
        disabled={finishOrderMutation.isPending || disabled}
      >
        {finishOrderMutation.isPending && (
          <Loader2 className="h-4 w-4 animate-spin" />
        )}
        Ir para pagamento
      </Button>
    </>
  );
};

export default FinishOrderButton;
