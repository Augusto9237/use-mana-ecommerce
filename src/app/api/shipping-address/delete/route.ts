import { NextResponse } from "next/server";
import { headers } from "next/headers";

import { db } from "@/db";
import { cartTable, shippingAddressTable } from "@/db/schema";
import { auth } from "@/lib/auth";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { id } = body;

    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user?.id)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const linkedCart = await db.query.cartTable.findFirst({
      where: and(
        eq(cartTable.userId, session.user.id),
        eq(cartTable.shippingAddressId, id),
      ),
      columns: { id: true },
    });

    // verify ownership
    const deleted = await db
      .delete(shippingAddressTable)
      .where(
        and(
          eq(shippingAddressTable.id, id),
          eq(shippingAddressTable.userId, session.user.id),
        ),
      )
      .returning();

    if (linkedCart && deleted.length > 0) {
      await db
        .update(cartTable)
        .set({ shippingAddressId: null, shippingFeeInCents: null })
        .where(eq(cartTable.id, linkedCart.id));
    }

    revalidatePath("/addreses");
    revalidatePath("/cart/identification");

    return NextResponse.json({ ok: true, deleted });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
