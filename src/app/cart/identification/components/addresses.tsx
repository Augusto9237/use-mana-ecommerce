"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import z from "zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { shippingAddressTable } from "@/db/schema";
import { useCreateShippingAddress } from "@/hooks/mutations/use-create-shipping-address";
import { useUpdateCartShippingAddress } from "@/hooks/mutations/use-update-cart-shipping-address";
import { useUserAddresses } from "@/hooks/queries/use-user-addresses";

import { AddressForm } from "@/components/common/address-form";
import { formatAddress } from "../../helpers/address";
import { Separator } from "@/components/ui/separator";
import DeliverySummary from "./delivery-summary";
import Link from "next/link";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { MapPin } from "lucide-react";

const formSchema = z.object({
  email: z.email("E-mail inválido"),
  fullName: z.string().min(1, "Nome completo é obrigatório"),
  cpf: z.string().min(14, "CPF inválido"),
  phone: z.string().min(15, "Celular inválido"),
  zipCode: z.string().min(9, "CEP inválido"),
  address: z.string().min(1, "Endereço é obrigatório"),
  number: z.string().min(1, "Número é obrigatório"),
  complement: z.string().optional(),
  neighborhood: z.string().min(1, "Bairro é obrigatório"),
  city: z.string().min(1, "Cidade é obrigatória"),
  state: z.string().min(1, "Estado é obrigatório"),
});

type FormValues = z.infer<typeof formSchema>;

interface AddressesProps {
  shippingAddresses: (typeof shippingAddressTable.$inferSelect)[];
  defaultShippingAddressId: string | null;
  initialShippingFeeInCents: number | null;
}

const Addresses = ({
  shippingAddresses,
  defaultShippingAddressId,
  initialShippingFeeInCents,
}: AddressesProps) => {
  const router = useRouter();

  const [selectedAddress, setSelectedAddress] = useState<string | null>(
    defaultShippingAddressId || null,
  );
  const [carrier, setCarrier] = useState<string>(
    initialShippingFeeInCents === 500
      ? "Motoboy"
      : initialShippingFeeInCents === 1000
        ? "Barco"
        : "",
  );
  const [shippingFeeInCents, setShippingFeeInCents] = useState<number>(
    initialShippingFeeInCents ?? 0,
  );
  const [deliveryType, setDeliveryType] = useState<"delivery" | "pickup">(
    "delivery",
  );
  const updateCartShippingAddressMutation = useUpdateCartShippingAddress();
  const { data: addresses, isLoading } = useUserAddresses({
    initialData: shippingAddresses,
  });

  const handleAddressSelection = (addressId: string | null) => {
    setSelectedAddress(addressId);
    setCarrier("");
    setShippingFeeInCents(0);
  };

  const handleGoToPayment = async () => {
    if (!selectedAddress || selectedAddress === "add_new") return;

    try {
      setShippingFeeInCents(0);
      setCarrier("");

      const shipping = await updateCartShippingAddressMutation.mutateAsync({
        shippingAddressId: selectedAddress,
      });

      setShippingFeeInCents(shipping.valorFrete);
      setCarrier(shipping.transportadora);
      setDeliveryType("delivery");
      toast.success("Endereço selecionado para entrega!");
      router.refresh();
    } catch (error) {
      toast.error("Erro ao selecionar endereço. Tente novamente.");
      console.error(error);
    }
  };

  return (
    <div className="h-full min-h-0 flex-1 space-y-4">
      <Card className="h-full min-h-0 flex-1">
        <div className="space-y-5">
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Endereço de entrega</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="py-4 text-center">
                <p>Carregando endereços...</p>
              </div>
            ) : (
              <ScrollArea className="h-full">
                <RadioGroup
                  value={selectedAddress}
                  onValueChange={(addressId) =>
                    handleAddressSelection(addressId)
                  }
                >
                  {addresses?.length === 0 && (
                    <div className="py-4 text-center">
                      <p className="text-muted-foreground">
                        Você ainda não possui endereços cadastrados.
                      </p>
                    </div>
                  )}

                  {addresses?.map((address) => (
                    <FieldLabel
                      key={address.id}
                      htmlFor={address.id}
                      onClick={(e) => {
                        if (selectedAddress === address.id) {
                          e.preventDefault();
                          handleAddressSelection(null);
                        }
                      }}
                    >
                      <Field
                        orientation="horizontal"
                        className="flex items-center"
                      >
                        <MapPin className="my-auto size-7 md:size-5" />
                        <FieldContent>
                          <FieldTitle className="text-sm">
                            {formatAddress(address)}
                          </FieldTitle>
                        </FieldContent>
                        <RadioGroupItem value={address.id} id={address.id} />
                      </Field>
                    </FieldLabel>
                  ))}
                </RadioGroup>
                <ScrollBar orientation="vertical" />
              </ScrollArea>
            )}

            {selectedAddress && selectedAddress !== "add_new" ? (
              <div className="mt-4">
                <Button
                  onClick={handleGoToPayment}
                  className="w-full"
                  disabled={updateCartShippingAddressMutation.isPending}
                >
                  {updateCartShippingAddressMutation.isPending
                    ? "Calculando..."
                    : "Calcular frete"}
                </Button>
              </div>
            ) : (
              <div className="mt-4 flex w-full flex-col">
                <AddressForm
                  linkToCart
                  onSuccess={(addressId, shipping) => {
                    handleAddressSelection(addressId);
                    if (shipping) {
                      setShippingFeeInCents(shipping.valorFrete);
                      setCarrier(shipping.transportadora);
                    }
                  }}
                />
              </div>
            )}
          </CardContent>
          {shippingFeeInCents > 0 && carrier.length > 0 ? (
            <>
              <Separator />
              <DeliverySummary
                shippingFeeInCents={shippingFeeInCents}
                carrier={carrier}
                deliveryType={deliveryType}
                onDeliveryTypeChange={setDeliveryType}
              />
            </>
          ) : null}
        </div>
      </Card>
      <div className="mx-auto flex w-full max-w-screen-xl gap-4 max-sm:flex-col-reverse sm:justify-end sm:gap-5">
        <Link href="/">
          <Button variant="outline" className="max-sm:w-full">
            Continuar Comprando
          </Button>
        </Link>

        <Button
          disabled={shippingFeeInCents === 0}
          variant={shippingFeeInCents === 0 ? "outline" : "default"}
          className="max-sm:w-full"
        >
          <Link
            href={`/cart/confirmation?deliveryType=${deliveryType}`}
            aria-disabled={shippingFeeInCents === 0}
          >
            Finalizar compra
          </Link>
        </Button>
      </div>
    </div>
  );
};

export default Addresses;
