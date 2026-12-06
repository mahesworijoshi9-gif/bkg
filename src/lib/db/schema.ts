import {
  boolean, index, integer, numeric, pgEnum, pgTable, serial, text, timestamp, uniqueIndex,
} from 'drizzle-orm/pg-core'

/** All money columns hold paisa (1 NPR = 100 paisa) as integers, so totals never drift. */

export const orderTypeEnum = pgEnum('order_type', ['dine_in', 'takeaway'])
export const orderStatusEnum = pgEnum('order_status', ['open', 'settled', 'cancelled'])
export const orderSourceEnum = pgEnum('order_source', ['staff', 'qr'])
export const itemStatusEnum = pgEnum('item_status', ['new', 'preparing', 'ready', 'served', 'cancelled'])
export const paymentMethodEnum = pgEnum('payment_method', ['cash', 'card', 'fonepay', 'esewa', 'khalti', 'bank'])

export const settings = pgTable('settings', {
  id: integer('id').primaryKey().default(1),
  restaurantName: text('restaurant_name').notNull().default('Baje Khaja Ghar'),
  address: text('address').notNull().default(''),
  phone: text('phone').notNull().default(''),
  panNumber: text('pan_number').notNull().default(''),
  taxNumberType: text('tax_number_type').notNull().default('pan'),
  vatRate: numeric('vat_rate', { precision: 5, scale: 2 }).notNull().default('13'),
  serviceChargeRate: numeric('service_charge_rate', { precision: 5, scale: 2 }).notNull().default('10'),
  qrOrderingEnabled: boolean('qr_ordering_enabled').notNull().default(true),
  receiptFooter: text('receipt_footer').notNull().default('Dhanyabad! Please visit again.'),
  wifiSsid: text('wifi_ssid').notNull().default(''),
  wifiPassword: text('wifi_password').notNull().default(''),
  reviewUrl: text('review_url').notNull().default(''),
  facebookUrl: text('facebook_url').notNull().default(''),
  instagramUrl: text('instagram_url').notNull().default(''),
  tiktokUrl: text('tiktok_url').notNull().default(''),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const diningTables = pgTable('dining_tables', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  seats: integer('seats').notNull().default(4),
  area: text('area').notNull().default(''),
  qrToken: text('qr_token').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('dining_tables_name_idx').on(t.name),
  uniqueIndex('dining_tables_qr_token_idx').on(t.qrToken),
])

export const menuCategories = pgTable('menu_categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex('menu_categories_name_idx').on(t.name)])

export const menuItems = pgTable('menu_items', {
  id: serial('id').primaryKey(),
  categoryId: integer('category_id').notNull().references(() => menuCategories.id, { onDelete: 'restrict' }),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  price: integer('price').notNull(),
  isVeg: boolean('is_veg').notNull().default(false),
  isAvailable: boolean('is_available').notNull().default(true),
  discountPercent: integer('discount_percent').notNull().default(0),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('menu_items_category_idx').on(t.categoryId)])

export const menuItemVariants = pgTable('menu_item_variants', {
  id: serial('id').primaryKey(),
  menuItemId: integer('menu_item_id').notNull().references(() => menuItems.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  isVeg: boolean('is_veg').notNull().default(false),
  price: integer('price').notNull(),
  discountPercent: integer('discount_percent').notNull().default(0),
  isAvailable: boolean('is_available').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('menu_item_variants_item_idx').on(t.menuItemId)])

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  type: orderTypeEnum('type').notNull().default('dine_in'),
  tableId: integer('table_id').references(() => diningTables.id, { onDelete: 'set null' }),
  tableName: text('table_name'),
  customerName: text('customer_name').notNull().default(''),
  guestCount: integer('guest_count').notNull().default(1),
  notes: text('notes').notNull().default(''),
  status: orderStatusEnum('status').notNull().default('open'),
  source: orderSourceEnum('source').notNull().default('staff'),
  subtotal: integer('subtotal').notNull().default(0),
  discount: integer('discount').notNull().default(0),
  discountNote: text('discount_note').notNull().default(''),
  serviceCharge: integer('service_charge').notNull().default(0),
  vat: integer('vat').notNull().default(0),
  total: integer('total').notNull().default(0),
  paymentMethod: paymentMethodEnum('payment_method'),
  amountReceived: integer('amount_received'),
  changeDue: integer('change_due'),
  cancelReason: text('cancel_reason').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  settledAt: timestamp('settled_at', { withTimezone: true }),
}, (t) => [
  index('orders_status_idx').on(t.status),
  index('orders_table_idx').on(t.tableId),
  index('orders_settled_at_idx').on(t.settledAt),
])

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  menuItemId: integer('menu_item_id').references(() => menuItems.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  unitPrice: integer('unit_price').notNull(),
  originalUnitPrice: integer('original_unit_price').notNull().default(0),
  discountPercent: integer('discount_percent').notNull().default(0),
  variantId: integer('variant_id').references(() => menuItemVariants.id, { onDelete: 'set null' }),
  variantName: text('variant_name').notNull().default(''),
  quantity: integer('quantity').notNull().default(1),
  note: text('note').notNull().default(''),
  status: itemStatusEnum('status').notNull().default('new'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('order_items_order_idx').on(t.orderId),
  index('order_items_status_idx').on(t.status),
])

export const guestRequestTypeEnum = pgEnum('guest_request_type', ['waiter_call', 'bill_request'])

export const guestRequests = pgTable('guest_requests', {
  id: serial('id').primaryKey(),
  type: guestRequestTypeEnum('type').notNull(),
  tableId: integer('table_id').references(() => diningTables.id, { onDelete: 'set null' }),
  tableName: text('table_name').notNull(),
  orderId: integer('order_id').references(() => orders.id, { onDelete: 'set null' }),
  paymentMethod: paymentMethodEnum('payment_method'),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('guest_requests_resolved_idx').on(t.resolvedAt),
  index('guest_requests_table_idx').on(t.tableId),
])

export type GuestRequest = typeof guestRequests.$inferSelect
export type Settings = typeof settings.$inferSelect
export type MenuItemVariant = typeof menuItemVariants.$inferSelect
export type DiningTable = typeof diningTables.$inferSelect
export type MenuCategory = typeof menuCategories.$inferSelect
export type MenuItem = typeof menuItems.$inferSelect
export type Order = typeof orders.$inferSelect
export type OrderItem = typeof orderItems.$inferSelect
export type ItemStatus = OrderItem['status']
export type PaymentMethod = NonNullable<Order['paymentMethod']>
