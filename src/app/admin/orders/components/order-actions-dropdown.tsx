"use client";

import type { InferModel } from "drizzle-orm";
import { EllipsisVertical } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { orderItemTable, orderTable, productTable, productVariantTable, userTable } from "@/db/schema";

import { AlertDeleteOrder } from "./alert-delete-order";
import { DeliveryDialog } from "./delivery-dialog";
import { OrderDetailsDialog } from "./order-details-dialog";

type OrderWithRelations = Pick<
    InferModel<typeof orderTable>,
    | "id"
    | "userId"
    | "recipientName"
    | "street"
    | "number"
    | "complement"
    | "city"
    | "state"
    | "neighborhood"
    | "zipCode"
    | "country"
    | "phone"
    | "email"
    | "cpfOrCnpj"
    | "totalPriceInCents"
    | "shippingFeeInCents"
    | "status"
    | "paymentReviewStatus"
    | "refundStatus"
    | "stockReviewStatus"
    | "stockShortfall"
    | "stockShortfallItems"
    | "createdAt"
  > & {
    user: Pick<InferModel<typeof userTable>, "name" | "email">;
    items: Array<
        Pick<
            InferModel<typeof orderItemTable>,
            "id" | "quantity" | "priceInCents" | "size"
        > & {
            productVariant: Pick<
                InferModel<typeof productVariantTable>,
                "id" | "name" | "imageUrl" | "priceInCents"
            > & {
                product: Pick<InferModel<typeof productTable>, "name">;
            };
        }
    >;
};

interface OrderActionsDropdownProps {
    order: OrderWithRelations;
}

export function OrderActionsDropdown({ order }: OrderActionsDropdownProps) {
    return (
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
            <DropdownMenuContent align="end" className="w-44 flex flex-col gap-1">
                <DropdownMenuItem asChild>
                    <OrderDetailsDialog
                        order={order}
                    />
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                    <DeliveryDialog
                        order={order}
                    />
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                    <AlertDeleteOrder
                        order={order}
                    />
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
