import { and, asc, gte, lte, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";

import { db } from "@/db";
import { orderTable } from "@/db/schema";
import { auth } from "@/lib/auth";

const sinceSchema = z.iso.datetime();

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const sinceParam = new URL(request.url).searchParams.get("since");
  const parsedSince = sinceSchema.safeParse(sinceParam);
  if (!parsedSince.success) {
    return NextResponse.json(
      { error: "A valid since timestamp is required" },
      { status: 400 },
    );
  }

  const { rows } = await db.execute<{ cursor: string }>(
    sql`select now() as cursor`,
  );
  const cursorValue = rows[0]?.cursor;
  if (!cursorValue) {
    throw new Error("Failed to retrieve the order notification cursor");
  }
  const cursor = new Date(cursorValue);
  if (Number.isNaN(cursor.getTime())) {
    throw new Error("Database returned an invalid order notification cursor");
  }
  const orders = await db
    .select({
      id: orderTable.id,
      recipientName: orderTable.recipientName,
      totalPriceInCents: orderTable.totalPriceInCents,
      createdAt: orderTable.createdAt,
    })
    .from(orderTable)
    .where(
      and(
        gte(orderTable.createdAt, new Date(parsedSince.data)),
        lte(orderTable.createdAt, cursor),
      ),
    )
    .orderBy(asc(orderTable.createdAt), asc(orderTable.id));

  return NextResponse.json(
    { cursor: cursor.toISOString(), orders },
    { headers: { "Cache-Control": "no-store" } },
  );
}
