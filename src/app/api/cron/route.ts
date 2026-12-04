import { NextResponse } from "next/server";

import { isAuthorizedCronRequest } from "@/lib/cron-auth";
import {
  expirePendingOrders,
  findPaymentsByExternalReference,
} from "@/lib/expire-pending-orders";

export const maxDuration = 60;

export async function GET(req: Request) {
  if (
    !isAuthorizedCronRequest(
      req.headers.get("authorization"),
      process.env.CRON_SECRET,
    )
  ) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  try {
    const summary = await expirePendingOrders({
      findPayments: findPaymentsByExternalReference,
    });

    console.log("[expire-orders] run finished:", summary);
    return NextResponse.json({ ok: true, ...summary });
  } catch (error) {
    console.error("[expire-orders] run failed:", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
