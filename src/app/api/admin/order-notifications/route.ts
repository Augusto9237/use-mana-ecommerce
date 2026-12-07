import { and, asc, count, desc, eq, isNull, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";

import { db } from "@/db";
import { notificationReadTable, notificationTable } from "@/db/schema";
import {
  decodeNotificationCursor,
  encodeNotificationCursor,
} from "@/lib/admin-notification-cursor";
import { auth } from "@/lib/auth";

const querySchema = z.object({
  after: z.string().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  notificationId: z.uuid().optional(),
});

const readActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("mark-read"),
    notificationId: z.uuid(),
  }),
  z.object({
    action: z.literal("mark-all-read"),
  }),
]);

const noStoreHeaders = { "Cache-Control": "no-store" };

async function getUnreadCount(userId: string) {
  const [result] = await db
    .select({ unreadCount: count() })
    .from(notificationTable)
    .leftJoin(
      notificationReadTable,
      and(
        eq(notificationReadTable.notificationId, notificationTable.id),
        eq(notificationReadTable.userId, userId),
      ),
    )
    .where(
      and(
        eq(notificationTable.targetRole, "admin"),
        isNull(notificationReadTable.id),
      ),
    );

  return result?.unreadCount ?? 0;
}

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: noStoreHeaders },
    );
  }
  if (session.user.role !== "admin") {
    return NextResponse.json(
      { error: "Forbidden" },
      { status: 403, headers: noStoreHeaders },
    );
  }

  const searchParams = new URL(request.url).searchParams;
  const parsedQuery = querySchema.safeParse({
    after: searchParams.get("after") ?? undefined,
    limit: searchParams.get("limit") ?? undefined,
    notificationId: searchParams.get("notificationId") ?? undefined,
  });
  if (!parsedQuery.success) {
    return NextResponse.json(
      { error: "Invalid notification query" },
      { status: 400, headers: noStoreHeaders },
    );
  }

  const after = parsedQuery.data.after
    ? decodeNotificationCursor(parsedQuery.data.after)
    : null;
  if (parsedQuery.data.after && !after) {
    return NextResponse.json(
      { error: "Invalid notification cursor" },
      { status: 400, headers: noStoreHeaders },
    );
  }
  if (after && parsedQuery.data.notificationId) {
    return NextResponse.json(
      { error: "Cursor and notification ID cannot be combined" },
      { status: 400, headers: noStoreHeaders },
    );
  }

  if (parsedQuery.data.notificationId) {
    const [row] = await db
      .select({
        id: notificationTable.id,
        type: notificationTable.type,
        title: notificationTable.title,
        message: notificationTable.message,
        data: notificationTable.data,
        createdAt: notificationTable.createdAt,
        readAt: notificationReadTable.readAt,
      })
      .from(notificationTable)
      .leftJoin(
        notificationReadTable,
        and(
          eq(notificationReadTable.notificationId, notificationTable.id),
          eq(notificationReadTable.userId, session.user.id),
        ),
      )
      .where(
        and(
          eq(notificationTable.id, parsedQuery.data.notificationId),
          eq(notificationTable.targetRole, "admin"),
        ),
      )
      .limit(1);

    if (!row) {
      return NextResponse.json(
        { error: "Notification not found" },
        { status: 404, headers: noStoreHeaders },
      );
    }

    return NextResponse.json(
      {
        notification: {
          id: row.id,
          type: row.type,
          title: row.title,
          message: row.message,
          data: row.data,
          createdAt: row.createdAt.toISOString(),
          isRead: row.readAt !== null,
        },
        unreadCount: await getUnreadCount(session.user.id),
      },
      { headers: noStoreHeaders },
    );
  }

  const conditions = [
    eq(notificationTable.targetRole, "admin"),
    ...(after
      ? [
          sql`(${notificationTable.createdAt}, ${notificationTable.id}) > (${after.createdAt}::timestamp, ${after.id}::uuid)`,
        ]
      : []),
  ];

  const rows = await db
    .select({
      id: notificationTable.id,
      type: notificationTable.type,
      title: notificationTable.title,
      message: notificationTable.message,
      data: notificationTable.data,
      createdAt: notificationTable.createdAt,
      cursorCreatedAt: sql<string>`to_char(${notificationTable.createdAt}, 'YYYY-MM-DD HH24:MI:SS.US')`,
      readAt: notificationReadTable.readAt,
    })
    .from(notificationTable)
    .leftJoin(
      notificationReadTable,
      and(
        eq(notificationReadTable.notificationId, notificationTable.id),
        eq(notificationReadTable.userId, session.user.id),
      ),
    )
    .where(and(...conditions))
    .orderBy(
      after ? asc(notificationTable.createdAt) : desc(notificationTable.createdAt),
      after ? asc(notificationTable.id) : desc(notificationTable.id),
    )
    .limit(parsedQuery.data.limit);

  const notifications = rows.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.message,
    data: row.data,
    createdAt: row.createdAt.toISOString(),
    isRead: row.readAt !== null,
  }));
  const cursorRow = after ? rows.at(-1) : rows[0];
  const cursor = cursorRow
    ? encodeNotificationCursor({
        createdAt: cursorRow.cursorCreatedAt,
        id: cursorRow.id,
      })
    : parsedQuery.data.after ?? null;

  return NextResponse.json(
    {
      notifications,
      unreadCount: await getUnreadCount(session.user.id),
      cursor,
      hasMore: Boolean(after && rows.length === parsedQuery.data.limit),
    },
    { headers: noStoreHeaders },
  );
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: noStoreHeaders },
    );
  }
  if (session.user.role !== "admin") {
    return NextResponse.json(
      { error: "Forbidden" },
      { status: 403, headers: noStoreHeaders },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 400, headers: noStoreHeaders },
    );
  }

  const parsedAction = readActionSchema.safeParse(body);
  if (!parsedAction.success) {
    return NextResponse.json(
      { error: "Invalid notification action" },
      { status: 400, headers: noStoreHeaders },
    );
  }

  if (parsedAction.data.action === "mark-read") {
    const [notification] = await db
      .select({ id: notificationTable.id })
      .from(notificationTable)
      .where(
        and(
          eq(notificationTable.id, parsedAction.data.notificationId),
          eq(notificationTable.targetRole, "admin"),
        ),
      )
      .limit(1);

    if (!notification) {
      return NextResponse.json(
        { error: "Notification not found" },
        { status: 404, headers: noStoreHeaders },
      );
    }

    await db
      .insert(notificationReadTable)
      .values({
        notificationId: notification.id,
        userId: session.user.id,
      })
      .onConflictDoNothing();
  } else {
    await db.execute(sql`
      INSERT INTO "notification_read" ("notification_id", "user_id")
      SELECT n.id, ${session.user.id}
      FROM "notification" n
      LEFT JOIN "notification_read" nr
        ON nr.notification_id = n.id
        AND nr.user_id = ${session.user.id}
      WHERE n.target_role = 'admin'
        AND nr.id IS NULL
      ON CONFLICT ("notification_id", "user_id") DO NOTHING
    `);
  }

  return NextResponse.json(
    { unreadCount: await getUnreadCount(session.user.id) },
    { headers: noStoreHeaders },
  );
}
