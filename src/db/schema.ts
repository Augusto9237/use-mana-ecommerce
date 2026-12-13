import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["user", "admin"]);

export const userTable = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified")
    .$defaultFn(() => false)
    .notNull(),
  image: text("image"),
  role: roleEnum("role").default("user").notNull(),
  // Campos exigidos pelo plugin admin():
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires"),
  createdAt: timestamp("created_at")
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
  updatedAt: timestamp("updated_at")
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
});

export type AdminNotificationData = {
  orderId: string;
  recipientName: string;
  totalPriceInCents: number;
};

export const notificationTable = pgTable(
  "notification",
  {
    id: uuid().primaryKey().defaultRandom(),
    type: text().notNull(),
    title: text().notNull(),
    message: text().notNull(),
    data: jsonb().$type<AdminNotificationData>().notNull(),
    eventKey: text("event_key").notNull(),
    targetRole: roleEnum("target_role").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("notification_event_key_unique").on(table.eventKey),
    index("notification_target_created_idx").on(
      table.targetRole,
      table.createdAt,
      table.id,
    ),
  ],
);

export const notificationReadTable = pgTable(
  "notification_read",
  {
    id: uuid().primaryKey().defaultRandom(),
    notificationId: uuid("notification_id")
      .notNull()
      .references(() => notificationTable.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => userTable.id, { onDelete: "cascade" }),
    readAt: timestamp("read_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("notification_read_notification_user_unique").on(
      table.notificationId,
      table.userId,
    ),
    index("notification_read_user_idx").on(table.userId),
  ],
);

export const notificationRelations = relations(
  notificationTable,
  ({ many }) => ({
    reads: many(notificationReadTable),
  }),
);

export const notificationReadRelations = relations(
  notificationReadTable,
  ({ one }) => ({
    notification: one(notificationTable, {
      fields: [notificationReadTable.notificationId],
      references: [notificationTable.id],
    }),
    user: one(userTable, {
      fields: [notificationReadTable.userId],
      references: [userTable.id],
    }),
  }),
);

export const userRelations = relations(userTable, ({ many, one }) => ({
  shippingAddresses: many(shippingAddressTable),
  notificationReads: many(notificationReadTable),
  cart: one(cartTable, {
    fields: [userTable.id],
    references: [cartTable.userId],
  }),
  orders: many(orderTable),
}));

export const sessionTable = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => userTable.id, { onDelete: "cascade" }),
  impersonatedBy: text("impersonated_by"),
});

export const accountTable = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  issuer: text("issuer"),
  userId: text("user_id")
    .notNull()
    .references(() => userTable.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
});

export const verificationTable = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").$defaultFn(
    () => /* @__PURE__ */ new Date(),
  ),
  updatedAt: timestamp("updated_at").$defaultFn(
    () => /* @__PURE__ */ new Date(),
  ),
});

export const categoryTable = pgTable("category", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  slug: text().notNull().unique(),
  imageUrl: text("image_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const collectionTable = pgTable("collection", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  slug: text().notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const genderTable = pgTable("gender", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  slug: text().notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const categoryRelations = relations(categoryTable, ({ many }) => ({
  products: many(productTable),
}));

export const collectionRelations = relations(collectionTable, ({ many }) => ({
  products: many(productTable),
}));

export const genderRelations = relations(genderTable, ({ many }) => ({
  products: many(productTable),
}));

export const productTable = pgTable("product", {
  id: uuid().primaryKey().defaultRandom(),
  categoryId: uuid("category_id")
    .notNull()
    .references(() => categoryTable.id, { onDelete: "set null" }),
  name: text().notNull(),
  slug: text().notNull().unique(),
  description: text().notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  collectionId: uuid("collection_id")
    .references(() => collectionTable.id, { onDelete: "set null" }),
  genderId: uuid("gender_id")
    .references(() => genderTable.id, { onDelete: "set null" }),
});

export const productRelations = relations(productTable, ({ one, many }) => ({
  category: one(categoryTable, {
    fields: [productTable.categoryId],
    references: [categoryTable.id],
  }),
  collection: one(collectionTable, {
    fields: [productTable.collectionId],
    references: [collectionTable.id],
  }),
  gender: one(genderTable, {
    fields: [productTable.genderId],
    references: [genderTable.id],
  }),
  variants: many(productVariantTable),
}));

export const productVariantTable = pgTable(
  "product_variant",
  {
    id: uuid().primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => productTable.id, { onDelete: "cascade" }),
    name: text().notNull(),
    slug: text().notNull().unique(),
    barcode: text(),
    color: text().notNull(),
    sizeInStock: jsonb("size_in_stock")
      .$type<Array<{ size: string; stock: number }>>()
      .notNull()
      .default([]),
    costInCents: integer("cost_in_cents").notNull(),
    priceInCents: integer("price_in_cents").notNull(),
    discountPriceInCents: integer("discount_price_in_cents"),
    imageUrl: text("image_url").array().notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("product_variant_barcode_unique").on(table.barcode),
  ],
);

export const productVariantRelations = relations(
  productVariantTable,
  ({ one, many }) => ({
    product: one(productTable, {
      fields: [productVariantTable.productId],
      references: [productTable.id],
    }),
    cartItems: many(cartItemTable),
    orderItems: many(orderItemTable),
  }),
);

export const shippingAddressTable = pgTable("shipping_address", {
  id: uuid().primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => userTable.id, { onDelete: "cascade" }),
  recipientName: text().notNull(),
  street: text().notNull(),
  number: text().notNull(),
  complement: text(),
  city: text().notNull(),
  state: text().notNull(),
  neighborhood: text().notNull(),
  zipCode: text().notNull(),
  country: text().notNull(),
  phone: text().notNull(),
  email: text().notNull(),
  cpfOrCnpj: text().notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const promotionTable = pgTable("promotion", {
  id: uuid().primaryKey().defaultRandom(),
  imageUrl: text("image_url").notNull(),
  title: text().notNull(),
  description: text().notNull(),
  linkUrl: text("link_url").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});


export const shippingAddressRelations = relations(
  shippingAddressTable,
  ({ one, many }) => ({
    user: one(userTable, {
      fields: [shippingAddressTable.userId],
      references: [userTable.id],
    }),
    cart: one(cartTable, {
      fields: [shippingAddressTable.id],
      references: [cartTable.shippingAddressId],
    }),
    orders: many(orderTable),
  }),
);

export const cartTable = pgTable("cart", {
  id: uuid().primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => userTable.id, { onDelete: "cascade" }),
  shippingAddressId: uuid("shipping_address_id").references(
    () => shippingAddressTable.id,
    { onDelete: "set null" },
  ),
  shippingFeeInCents: integer("shipping_fee_in_cents"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const cartRelations = relations(cartTable, ({ one, many }) => ({
  user: one(userTable, {
    fields: [cartTable.userId],
    references: [userTable.id],
  }),
  shippingAddress: one(shippingAddressTable, {
    fields: [cartTable.shippingAddressId],
    references: [shippingAddressTable.id],
  }),
  items: many(cartItemTable),
}));

export const cartItemTable = pgTable("cart_item", {
  id: uuid().primaryKey().defaultRandom(),
  cartId: uuid("cart_id")
    .notNull()
    .references(() => cartTable.id, { onDelete: "cascade" }),
  productVariantId: uuid("product_variant_id")
    .notNull()
    .references(() => productVariantTable.id, { onDelete: "cascade" }),
  size: text(),
  quantity: integer("quantity").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const cartItemRelations = relations(cartItemTable, ({ one }) => ({
  cart: one(cartTable, {
    fields: [cartItemTable.cartId],
    references: [cartTable.id],
  }),
  productVariant: one(productVariantTable, {
    fields: [cartItemTable.productVariantId],
    references: [productVariantTable.id],
  }),
}));

export const orderStatus = pgEnum("order_status", [
  "pending",
  "paid",
  "canceled",
]);

export const orderRefundStatus = pgEnum("order_refund_status", [
  "processing",
  "failed",
  "unknown",
  "succeeded",
]);

export const orderPaymentReviewStatus = pgEnum(
  "order_payment_review_status",
  ["not_required", "pending_review", "approved_for_fulfillment", "refunded"],
);

export const orderStockReviewStatus = pgEnum("order_stock_review_status", [
  "not_required",
  "insufficient_stock",
  "resolved",
]);

export type OrderStockShortfallItem = {
  productVariantId: string;
  size: string | null;
  quantity: number;
};

export const orderTable = pgTable("order", {
  id: uuid().primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => userTable.id, { onDelete: "cascade" }),
  shippingAddressId: uuid("shipping_address_id")
    .references(() => shippingAddressTable.id, { onDelete: "set null" }),
  recipientName: text().notNull(),
  street: text(),
  number: text(),
  complement: text(),
  city: text(),
  state: text(),
  neighborhood: text(),
  zipCode: text(),
  country: text(),
  phone: text(),
  email: text().notNull(),
  cpfOrCnpj: text(),
  totalPriceInCents: integer("total_price_in_cents").notNull(),
  shippingFeeInCents: integer("shipping_fee_in_cents").notNull().default(0),
  paymentId: text("payment_id").unique(),
  refundStatus: orderRefundStatus("refund_status"),
  refundIdempotencyKey: uuid("refund_idempotency_key").unique(),
  refundAttemptId: uuid("refund_attempt_id"),
  refundStartedAt: timestamp("refund_started_at"),
  refundProviderId: text("refund_provider_id"),
  paymentReviewStatus: orderPaymentReviewStatus("payment_review_status")
    .notNull()
    .default("not_required"),
  stockReviewStatus: orderStockReviewStatus("stock_review_status")
    .notNull()
    .default("not_required"),
  stockShortfall: integer("stock_shortfall").notNull().default(0),
  stockShortfallItems: jsonb("stock_shortfall_items")
    .$type<OrderStockShortfallItem[]>()
    .notNull()
    .default([]),
  status: orderStatus().notNull().default("pending"),
  canceledAt: timestamp("canceled_at"),
  latePaymentCheckedAt: timestamp("late_payment_checked_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const orderItemTable = pgTable("order_item", {
  id: uuid().primaryKey().defaultRandom(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orderTable.id, { onDelete: "cascade" }),
  productVariantId: uuid("product_variant_id")
    .notNull()
    .references(() => productVariantTable.id, { onDelete: "restrict" }),
  size: text(),
  quantity: integer("quantity").notNull(),
  priceInCents: integer("price_in_cents").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const orderRelations = relations(orderTable, ({ one, many }) => ({
  user: one(userTable, {
    fields: [orderTable.userId],
    references: [userTable.id],
  }),
  shippingAddress: one(shippingAddressTable, {
    fields: [orderTable.shippingAddressId],
    references: [shippingAddressTable.id],
  }),
  items: many(orderItemTable),
}));

export const orderItemRelations = relations(orderItemTable, ({ one }) => ({
  order: one(orderTable, {
    fields: [orderItemTable.orderId],
    references: [orderTable.id],
  }),
  productVariant: one(productVariantTable, {
    fields: [orderItemTable.productVariantId],
    references: [productVariantTable.id],
  }),
}));
