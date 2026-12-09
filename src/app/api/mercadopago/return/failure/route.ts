import { and, eq, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { db } from "@/db";
import { orderTable } from "@/db/schema";
import { auth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  const url = new URL(req.url);
  const externalReference = url.searchParams.get("external_reference");

  if (
    !externalReference ||
    !z.uuid().safeParse(externalReference).success ||
    !session?.user?.id
  ) {
    return NextResponse.redirect(
      new URL("/checkout/failure", req.nextUrl.origin),
    );
  }

  const order = await db.query.orderTable.findFirst({
    where: eq(orderTable.id, externalReference),
    columns: {
      id: true,
      userId: true,
      status: true,
    },
  });

  if (!order || order.userId !== session.user.id) {
    return NextResponse.redirect(
      new URL("/checkout/failure", req.nextUrl.origin),
    );
  }

  if (order.status === "paid") {
    return NextResponse.redirect(
      new URL("/checkout/success", req.nextUrl.origin),
    );
  }

  if (order.status === "pending") {
    const [canceledOrder] = await db
      .update(orderTable)
      .set({ status: "canceled", canceledAt: sql`clock_timestamp()` })
      .where(
        and(
          eq(orderTable.id, order.id),
          eq(orderTable.userId, session.user.id),
          eq(orderTable.status, "pending"),
        ),
      )
      .returning({ id: orderTable.id });

    if (!canceledOrder) {
      const latestOrder = await db.query.orderTable.findFirst({
        where: eq(orderTable.id, order.id),
        columns: { status: true },
      });

      if (latestOrder?.status === "paid") {
        return NextResponse.redirect(
          new URL("/checkout/success", req.nextUrl.origin),
        );
      }
    }
  }

  return NextResponse.redirect(
    new URL("/checkout/failure", req.nextUrl.origin),
  );
}
