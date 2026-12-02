import { db } from "@/db";
import { orderTable } from "@/db/schema";
import { auth } from "@/lib/auth";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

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

  const destination =
    order.status === "paid" ? "/checkout/success" : "/checkout/pending";

  return NextResponse.redirect(new URL(destination, req.nextUrl.origin));
}
