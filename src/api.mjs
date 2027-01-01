
var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// netlify/functions/vault-api.mts
import { createHash as createHash3, randomBytes as randomBytes3, createHmac, randomInt } from "node:crypto";
import { and as and4, asc as asc4, desc as desc3, eq as eq8, gt as gt2, lt as lt2, inArray, isNull as isNull2, sql as sql3 } from "./d1orm.mjs";

// db/index.ts
import { D1Orm, ensureSchema as ensureSchemaD1, rowFromBackup as rowFromBackupD1, tableName as tableNameD1 } from "./d1orm.mjs";

// db/schema.ts
var schema_exports = {};
__export(schema_exports, {
  auditLogs: () => auditLogs,
  botMessages: () => botMessages,
  catalogItems: () => catalogItems,
  discountCodes: () => discountCodes,
  loginAttempts: () => loginAttempts,
  productInfo: () => productInfo,
  sessions: () => sessions,
  settings: () => settings,
  shopOrders: () => shopOrders,
  staffUsers: () => staffUsers,
  stockKeys: () => stockKeys,
  vouches: () => vouches,
  tickets: () => tickets,
  rewards: () => rewards,
  giveaways: () => giveaways,
  giveawayEntries: () => giveawayEntries,
  ticketFiles: () => ticketFiles,
  expenses: () => expenses
});
import { pgTable, serial, text, timestamp, integer, numeric, boolean, jsonb, uniqueIndex, index } from "./d1orm.mjs";
var catalogItems = pgTable(
  "catalog_items",
  {
    id: serial().primaryKey(),
    category: text().notNull(),
    product: text().notNull(),
    tier: text().notNull(),
    sort: integer().notNull().default(0),
    // Shop price for one unit of this tier, in PHP. Null = not shown.
    price: numeric({ precision: 12, scale: 2 }),
    // Hidden tiers stay in the Vault (and can be dispensed) but are left out of the shop and Discord.
    hidden: boolean().notNull().default(false),
    // auto = in stock while keys are available, in = always in stock, out = always sold out.
    stockMode: text("stock_mode").notNull().default("auto"),
    // false = Discord shows only the tier and price (no "In stock" / "Sold out"). The shop and Vault still show it.
    discordStock: boolean("discord_stock").notNull().default(true),
    // How stock shows: count | stock | restock | avail | price (see showLabel).
    webShow: text("web_show").notNull().default("stock"),
    discordShow: text("discord_show").notNull().default("stock"),
    bundleOf: text("bundle_of"),
    bundleQty: integer("bundle_qty"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [uniqueIndex("catalog_items_cat_prod_tier_uq").on(t.category, t.product, t.tier)]
);
var auditLogs = pgTable(
  "audit_logs",
  {
    id: serial().primaryKey(),
    type: text().notNull(),
    // DISPENSE | RESTOCK | CATALOG | IMPORT
    item: text().notNull(),
    qty: integer().notNull().default(0),
    recipient: text().notNull().default("\u2014"),
    note: text().notNull().default("None"),
    admin: text().notNull(),
    unit: numeric({ precision: 12, scale: 2 }),
    price: numeric({ precision: 12, scale: 2 }),
    channelId: text("channel_id"),
    discordOk: boolean("discord_ok"),
    // Random Transaction ID shown to the customer on orders, e.g. K7QM-4X2P-9HTA.
    code: text(),
    // Website order this delivery belongs to (one vouch reward per order).
    webOrderId: integer("web_order_id"),
    // Vouch reminder sent / warranty lapsed notice sent (each once per delivery).
    vouchNudgedAt: timestamp("vouch_nudged_at", { withTimezone: true }),
    warrantyVoidAt: timestamp("warranty_void_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [index("audit_logs_created_idx").on(t.createdAt), uniqueIndex("audit_logs_code_uq").on(t.code)]
);
var stockKeys = pgTable(
  "stock_keys",
  {
    id: serial().primaryKey(),
    itemId: integer("item_id").notNull().references(() => catalogItems.id, { onDelete: "cascade" }),
    value: text().notNull(),
    addedBy: text("added_by").notNull(),
    dispensedLogId: integer("dispensed_log_id").references(() => auditLogs.id, { onDelete: "set null" }),
    dispensedAt: timestamp("dispensed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    uniqueIndex("stock_keys_item_value_uq").on(t.itemId, t.value),
    index("stock_keys_available_idx").on(t.itemId, t.dispensedLogId)
  ]
);
var sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  username: text().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});
var loginAttempts = pgTable("login_attempts", {
  ip: text().primaryKey(),
  failures: integer().notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
});
var productInfo = pgTable(
  "product_info",
  {
    id: serial().primaryKey(),
    category: text().notNull(),
    product: text().notNull(),
    summary: text().notNull().default(""),
    features: text().notNull().default(""),
    // one per line
    hidden: boolean().notNull().default(false),
    warranty: text().notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [uniqueIndex("product_info_cat_prod_uq").on(t.category, t.product)]
);
var vouches = pgTable(
  "vouches",
  {
    id: serial().primaryKey(),
    orderLogId: integer("order_log_id").notNull().references(() => auditLogs.id, { onDelete: "cascade" }),
    discordUserId: text("discord_user_id").notNull(),
    customerName: text("customer_name").notNull(),
    avatarUrl: text("avatar_url"),
    stars: integer().notNull(),
    review: text().notNull().default(""),
    item: text().notNull(),
    messageId: text("message_id"),
    // Channel the vouch message was posted in (so it can be deleted later).
    channelId: text("channel_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [uniqueIndex("vouches_order_uq").on(t.orderLogId), index("vouches_created_idx").on(t.createdAt)]
);
var settings = pgTable("settings", {
  key: text().primaryKey(),
  value: text().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
});
var botMessages = pgTable(
  "bot_messages",
  {
    id: serial().primaryKey(),
    name: text().notNull(),
    kind: text().notNull().default("card"),
    // card | products
    channelId: text("channel_id").notNull(),
    guildId: text("guild_id"),
    // Current Discord message (changes every time a sticky is re-posted).
    messageId: text("message_id"),
    data: jsonb().notNull().default({}),
    sticky: boolean().notNull().default(false),
    postedAt: timestamp("posted_at", { withTimezone: true }),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [index("bot_messages_channel_idx").on(t.channelId)]
);
var staffUsers = pgTable(
  "staff_users",
  {
    id: serial().primaryKey(),
    username: text().notNull(),
    login: text().notNull(),
    // lower-case username, for sign-in
    passwordHash: text("password_hash").notNull(),
    canRestock: boolean("can_restock").notNull().default(false),
    perms: jsonb().notNull().default([]),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [uniqueIndex("staff_users_login_uq").on(t.login)]
);
var discountCodes = pgTable(
  "discount_codes",
  {
    id: serial().primaryKey(),
    code: text().notNull(),
    // upper-case
    kind: text().notNull().default("percent"),
    // percent | amount
    value: numeric({ precision: 12, scale: 2 }).notNull(),
    // Smallest order (of the products the code applies to) the code works on, in PHP.
    minPurchase: numeric("min_purchase", { precision: 12, scale: 2 }),
    // Largest discount a percent code can give, in PHP.
    maxDiscount: numeric("max_discount", { precision: 12, scale: 2 }),
    // Products the code applies to, as "category\nproduct". Empty = every product.
    products: jsonb().notNull().default([]),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    maxUses: integer("max_uses"),
    uses: integer().notNull().default(0),
    active: boolean().notNull().default(true),
    // Personal codes (rewards) only work for this Discord user.
    userId: text("user_id"),
    source: text().notNull().default("manual"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [uniqueIndex("discount_codes_code_uq").on(t.code)]
);
var tickets = pgTable(
  "tickets",
  {
    id: serial().primaryKey(),
    kind: text().notNull(),
    // checkout | inquiry | concern | giveaway
    threadId: text("thread_id"),
    parentId: text("parent_id"),
    userId: text("user_id").notNull(),
    userName: text("user_name").notNull(),
    subject: text().notNull().default(""),
    orderRef: text("order_ref"),
    status: text().notNull().default("open"),
    transcript: jsonb(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    closedBy: text("closed_by")
  },
  (t) => [index("tickets_created_idx").on(t.createdAt), index("tickets_user_idx").on(t.userId, t.kind, t.status)]
);
var rewards = pgTable(
  "rewards",
  {
    id: serial().primaryKey(),
    kind: text().notNull(),
    // vouch | boost
    userId: text("user_id").notNull(),
    sourceKey: text("source_key").notNull(),
    code: text().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [uniqueIndex("rewards_kind_user_source_uq").on(t.kind, t.userId, t.sourceKey), index("rewards_user_idx").on(t.userId, t.kind)]
);
var giveaways = pgTable("giveaways", {
  id: serial().primaryKey(),
  prize: text().notNull(),
  description: text().notNull().default(""),
  channelId: text("channel_id").notNull(),
  messageId: text("message_id"),
  winners: integer().notNull().default(1),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  status: text().notNull().default("running"),
  // running | ended | cancelled
  winnerIds: jsonb("winner_ids").notNull().default([]),
  requiredRoleId: text("required_role_id"),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  endedAt: timestamp("ended_at", { withTimezone: true })
});
var giveawayEntries = pgTable(
  "giveaway_entries",
  {
    id: serial().primaryKey(),
    giveawayId: integer("giveaway_id").notNull().references(() => giveaways.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    userName: text("user_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [uniqueIndex("giveaway_entries_uq").on(t.giveawayId, t.userId)]
);
var expenses = pgTable("expenses", {
  id: serial().primaryKey(),
  amount: numeric({ precision: 12, scale: 2 }).notNull(),
  // Where the money went, e.g. TOPUP, Supplier, Ads
  category: text().notNull(),
  note: text().notNull().default(""),
  spentOn: timestamp("spent_on", { withTimezone: true }).notNull(),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});
var ticketFiles = pgTable("ticket_files", {
  id: serial().primaryKey(),
  ticketId: integer("ticket_id").notNull(),
  name: text().notNull(),
  type: text().notNull(),
  // base64
  data: text().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});
var shopOrders = pgTable(
  "shop_orders",
  {
    id: serial().primaryKey(),
    ref: text().notNull(),
    // e.g. W7QM-4X2P
    discordName: text("discord_name").notNull(),
    discordUserId: text("discord_user_id"),
    note: text().notNull().default(""),
    // [{ category, product, tier, qty, unit, discount, delivered }]
    items: jsonb().notNull().default([]),
    subtotal: numeric({ precision: 12, scale: 2 }).notNull(),
    discount: numeric({ precision: 12, scale: 2 }).notNull().default("0"),
    total: numeric({ precision: 12, scale: 2 }).notNull(),
    discountCode: text("discount_code"),
    status: text().notNull().default("open"),
    // open | completed | cancelled
    // v90: where the order is (see orderPlaced), and how much of it was refunded.
    flow: jsonb("flow"),
    refund: numeric("refund", { precision: 12, scale: 2 }),
    channelId: text("channel_id"),
    ticketId: integer("ticket_id"),
    ipHash: text("ip_hash"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [uniqueIndex("shop_orders_ref_uq").on(t.ref), index("shop_orders_created_idx").on(t.createdAt)]
);

// db/index.ts
// The D1 database comes from the Worker's "DB" binding (see wrangler.jsonc).
import SEED_SQL from "./seed.mjs";
var db = new D1Orm(() => globalThis.__SEER_ENV && globalThis.__SEER_ENV.DB);
var ALL_TABLES = [catalogItems, auditLogs, stockKeys, sessions, loginAttempts, productInfo, vouches, settings, botMessages, staffUsers, discountCodes, tickets, rewards, giveaways, giveawayEntries, expenses, ticketFiles, shopOrders];
var schemaReady = null;
async function ensureDbSchema() {
  await prepareDb();
  await loadLogo();
}
function prepareDb() {
  if (!schemaReady) schemaReady = ensureSchemaD1(globalThis.__SEER_ENV.DB, ALL_TABLES, SEED_SQL).catch((e) => { schemaReady = null; throw e; });
  return schemaReady;
}

// server/common.ts
import { randomBytes } from "node:crypto";
var HttpError = class extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
  status;
};
var json = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });
function str(v, field, max = 120, required = true) {
  const s2 = typeof v === "string" ? v.trim() : "";
  if (!s2 && required) throw new HttpError(400, `${field} is required.`);
  if (s2.length > max) throw new HttpError(400, `${field} is too long (max ${max} characters).`);
  return s2;
}
function manilaTime(d) {
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  }).format(d);
}
var receipt = (id) => String(id).padStart(5, "0");
var CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function newOrderCode() {
  const bytes = randomBytes(12);
  let out = "";
  for (let i = 0; i < 12; i++) {
    let b = bytes[i];
    while (b >= 248) b = randomBytes(1)[0];
    out += CODE_CHARS[b % 31];
  }
  return `${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8)}`;
}
var orderRef = (o) => o.code || "#" + receipt(o.id);
function parseOrderRef(input) {
  const raw = input.trim().toUpperCase();
  const legacy = raw.replace(/^#/, "").match(/^0*(\d{1,9})$/);
  if (legacy) return { id: Number(legacy[1]) };
  const chars = raw.replace(/[^A-Z0-9]/g, "");
  if (chars.length !== 12) return null;
  return { code: `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8)}` };
}
var itemLabel = (c, p, t) => `${c} / ${p} / ${t}`;
function recipientId(recipient) {
  const m = recipient.match(/\((\d{17,20})\)\s*$/);
  return m ? m[1] : null;
}
var peso = (n) => "\u20B1" + n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
var pesoShort = (n) => "\u20B1" + n.toLocaleString("en-PH", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
var VOUCH_CHANNEL_ID = "1575026166061072445";
var DISCORD_API = "https://discord.com/api/v10";
var BRAND_COLOR = 7328767;
// How long after delivery a customer has to vouch (Warranty page). Refreshed each time the warranty settings load.
// The warranty used to need a vouch. Any saved sentence that still says so is left out wherever warranty text is shown.
var noVouchRule = (t) => String(t || "").split("\n").map((l) => /vouch/i.test(l) ? l.split(/(?<=[.!?])\s+/).filter((x) => !/vouch/i.test(x)).join(" ") : l).filter((l, i, a) => l.trim() || !/vouch/i.test(String(t).split("\n")[i] || "")).join("\n").trim();
function botToken() {
  return (Netlify.env.get("DISCORD_BOT_TOKEN") || "").trim();
}
async function discordGet(path) {
  const token = botToken();
  if (!token) throw new HttpError(503, "The Discord bot token isn't configured.");
  try {
    const r = await fetch(DISCORD_API + path, { headers: { Authorization: `Bot ${token}` }, signal: AbortSignal.timeout(6e3) });
    let data = null;
    try {
      data = await r.json();
    } catch {
    }
    return { status: r.status, data };
  } catch {
    throw new HttpError(502, "Couldn't reach Discord. Try again in a moment.");
  }
}
// v57: every message the bot posts is an embed with the shop header and footer, and buttons sit under it.
var SHOP_NAME = "seershop";
var shopIcon = () => siteUrl() + "/assets/logo-sm.png";
// The small logo in the line above every title is an emoji that belongs to the bot itself, so it uses no server emoji slot.
// The scheduled job uploads it once; until then the line is just the shop's name.
var LOGO_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAkbUlEQVR42u09d3hUVfbn3lemZGZenZlMknmTTAII9gWlrIpl3bWtbe2IvYA/C6zdVbD3RV0LdrEgoiICrtjXDlJURJESSkIoISSTnsybd+/5/TGZMQkBEgQU9X7f+zLfZN67755zT7mnEtg1B93M9xz+GDt0kLZrW///q1zQrvSuCACg61Y/TrDEJboQACDpJAnhuCKRqPi+82//QMB2BLzPFzEFt3gWAXKBIIhFzc1NCADg9eYQxpwyRP4Uk9nzjevWbdxVECHsArweAQAUI3YIFcm9oiCMAIBwTXWNuNtufSTT0KVVK1eJHq/HpFQ4FBjd3eP1r2ltri/r/Iw/ENBz4HNFialun3IZIXC3JMkDGhoaKSGAl112MUx4+jE4/9zh4DgOzJ4zD5NJW/B6PX0Yx8PcHr/gdZuLWlsTrb92JPxqBa2mRXdXDGuSHoql9FAhghhggw84nH/x5WzsPD79/Evcf/ChHMQA00OFqAdjtmJGX/Lpsb67qoD+RWWSZlpHq0Z0vpkbxxwlgq6cEL/uhpuxpaUVEREdx0HOOXLO0XEcRERsam7Gq6+9CWVvkOcoeWjmxlHVC+ZqZuzIXVTx+AV0+379ZNUouEQ1rTXBSDEKbp0VlezF//v2u9nd7jhsEwrIIAERcfqMmRiL78FFt86CkWJUTKtCM6IXQ79+8h9I2MLONwzDrxjRW1XTajRz4whCgB1+xPFYVr66w67f3GhPDStXleFhfz0WQQwwMzeOqmk1KEb0FsMw/H8goYud74tETEWPPqIFY7YeKkQiqeySy65E205tssO3NjK/tZM2jrhkFIKkMD1UiFowZitG9GF/Xp6xlRP172vnh0JFYdWwntNDhVw1LRTcOr/nvgezu5oxhj0djDHM0Mrd9z6AgkvnqmmhHirkqmE9GwoVhX/vlEAAAHy5JUHFsCbooUIM6AXc48/lzz0/sVssZ2ujPUt6dsJL6PGHeUAv4HqoEBXDmpATjod+r0hoUzPjimJa4/VQIQ/oBTxHifApU6cjImIqlcLtNTLPmjJ1OuYoeRkkcMW0nlCUmPp7QwIBAIjFYm7FsO7UgrGUYkTRE8jlU9+csd2B3xkJb057C72BCFeMKNeDsZSiW3fHYjH37wUJmcMQUXXrUtWMNWnBGEoeg098+dUdBvzOSJj0yusoeUyuBWOomrEm1bQubxPIv/nDWpr1mPlHKkZ0rREuQiKp/IGHHtvhwO+MhIcefhyJpHIjXISKEV2nmtYxv3UqIAAAppnfSzWiXwUjxQiiwq4Yfe1OA35nJPzzqhsQxAALRopRNa25hpHX57eKBAIApKCgwKOY1ngzN46i2+CH/e1YtJM2Og77WdrOtmlHDFOpFP7tyBNRdOvMzI1jwIg+FYlEvL9FVkQAAAJm9BQtGKvza/k8z+rDV64sy+rsO3tk5iwrW40FhX25X8vnWijWoJmx039rVEAAALymFVEM62MzN45U1vjLk15rYwcO/lIj1XZGePW1qSi4dG6Ei1A1ol/oen7BbwkJ6d1vREca4SJbcOn8H6cM5z01L+yokXmH04adx6mscSNc5ChmdPRvBQFtgteKaGbsM9W0UAtabNGPS34x1tOlyYJzXFa6HM3cIqYYFqqmNUfT8qI7w15EdzDwKQBQB+EwKggDauvq4YzTTyF9d+sNtp0CRASHMXAcJ3sxxoAxBpxvPwcW55h9bvu5HMYAESGVcqCkOA7nnn0mqaurA0EQ9kIiHNL+3LJLh45owditqmmhalh8ydJlPWYRDuuZlsQ5R4exHrO4VWXlaObGuWJEUQvGbt0ZIS/iDvBmYdq2H81LEXqQQNByueQDqqqq4fxzh0PvXiVQVlaO69ZXwrr1lVhbWweNDY2QtG2QZRlUNQDRgnxSHI8TyyoAQfjJbc0YA0opENI1HBAROOcgCAII7X5TvroCli9fiatXV2BdXT3YKRtcsgt8fh9oqgK5uWGSmxuGmBUlJ514HDz1zAQwzeDBummNQSSlFPjH1dWr13a1zl9LWEo2/MM0rYiD/EQgwumCIPzJcRxPY1MjUEJg4P4DgFIBlixdBg0NjWDbNnBE4Jyl7yYEKCUgiRJomgolxXF+4AGDyZFHHE6GDN4/i4zOiGgP+PT/Ocya/RXMfPcD/OyzL7G0dAWpqa0lqVQqzdoQAQgApQJQQsDlksHn80Hv3iXAGIO5c+cDRwRfjg9EUWxljM0HZC+LhE7duLF83fYMeSHbDfixmDvQxI8lSP5PFIU/M8aEurp6UFUFjz3mSLJo8RKYN+9rcLlcjizJXBCFekrpGgJkHaWwAQkkgUOQIxQiZ1GHMSOZtMG2bXC7XbjXnnvA6aedRIadfjKYptHG29ORiJSmRdnGjdUwcdJrMGny6/jdd99Da2uSyLIMLpcMoiDUECqUUwKrgEIVQXBzDiEEzOWc5zkOC6RSttCaTIpDBg2E3r2LYdr0t7G2tpYoigKCQB3G+OdI4LE6L5kBZWWt2wMJZHuwHL+Z15sCHU2pcAYlNFBbWwcBxc+HnXYyGTniAtKvbx88+LCjyeyv5jqapjxmJ9lnHLEKHFhFaX2ipqioBebP5+Fw2J1MekwUeDGldAAhcBChdAByHm5uboHW1laIFxXCJSMvgP8beQG43WkjZmtrKzw6/ml4bPzTsGLlKnC73eD1eoBQWomcz0OEzzjn8wijpS5Xy8bKyspW6N+faitWeNGlqOBAjBJqyjI9OFFbN3LIkIHiR+/NwEU/LiaPjX8aX37ldayvb6CqqgLnrJ4jm8gBH2jYuGbZ9mZJ2xi9YH1l5sbRp+Wj4NLYP04Zzr9b+P1Pwm1VGQ/n98KAXtCqB2MndncSXdcDqhk9UDVj9+qh2GIzN44+NQ9BCOB+gw/BufO+xvlff4v7Dz4UQQigT01HQuih2GLVjN2rmgUHaZqmdHu+oHVSQMtP5hb0wrLy1Vmpv2DBQjzhpDM5lTXm1/LT0RZGdJZmxo76JaIt0vQei7nVoHWZakTXBiPFKLp1nh/ry1946ZUs4JPJJDLGcNasr7g3kItaMLZBNQsPanuG2EnNa3/RTgsiOVp094AZvU8NWnXBSDFKHoN7lQjmKBGUPCYPRuKoBa1a1Yzep2nR3Tvf38nc3PkSAYAqRuxgLRirylEiOPureZwxhsmknV3P8y+8jPmx3bjoNngwUoyqEV2r6tZlUFLi2lYk0G3Y+VzT4orSxMYCkrsFUYxUbajihxx8EPn0o7fJ8GGnAuc8KxQppbBufSXadgoopWuIRFe1hZGzNrLt6uJtfzOAg6bE6h8EgLkAAI7jgEAFeGjc3fDv++4ASgg4DgNEwhHxi0Ri9Q/t1kc6PbOriwEAT7NEsjaZtGH9+kqklIIg0Ox6zhp+Onz84dvk4KEHkKqqKi5IYgQouVtJtI7VtLjS7p133M7PCcdDimk9rgdjjhaMIZFUNuqf12VNvO1tO5nPzzz3AqOyhmakaKaulwR6uFsIABAlHCtUjegsMzeORFL5Pfc+mJ3n1tvvQZAUbubGUTGsT9tOsaSHc4Cu6wEzN/4Oden43PMTWXt7Ufv1pFIpvHzUNUhklWnBGGrBWEoxCx735ZYEd9QBNxu9kHGgK0YUZY+ZdaZ0Fb2QQcoDDz3GQFQwFCmeADBU3AYEgGJGRxvhItbelpRKpbJzHH3sKVx0G9wIFzmqbl2+LXNA//5SKFLyAkgqPvzoE6wrPwVrdygc9+AjKHlMrhjRTLTFcz2NtqDdVTN9vohpM3a3INCzHcfBlOPghGfHk1GXjwTGWAd1sPOwk3ZaTSCkFeAT3lMV15ebG6SEHOc4DjUMDe+7+1YCiEApzc457v47iKoE0HGYQAQ43heJmD1mCfPnc0J4KyCCbdtdA6xtPsYYjL7i/+C5Zx4jqZSDjuMAFeg5NmN3+f15Rnfnpt0BgGEYfsEljqVtwGeMwcQXniKnn3ZSmh8LwmZPpwAALpcMQAgQxGBBQYGrp5RHbWkfgQp71dU3wNlnnUGKigqBcZ5FAGMMevcqgbOGn07q6utBoMI+QlLap6eCMRKJuDiHIBACkiRt/qUIAUEQwHEcGHb6yTDxhSdJ2s7EkAr0bCoLY4PBfr7uIIFuXdXsJzvgvYpSehFjnNh2Cl6c8AQ5/tijwXEcEEVxiy8KAKCqClBCgHFe2NyMRg8QgG3P2cdhTFMCATh7+BkEETshnAAiwrlnDyOK3w8OY6ogkj17qp+3tLiCHLCQUgKKonRYQ5d2HFEEx3Hg+OOOgReee4LYtg2cc0opvdjmDVcBbD0WdWsUgJrRcC6hZDQhRG5sbMTxj44jJxz/960Cv/3Iz88joiQCcrQ4leLd3JkZ7YVKoljU3NwC/f+0N+/Xt88m7E4Q0p93370v9P/T3tjc3EIIEaI9QAABAECBFyNHS5IkiBbkdYtyMkg48YS/w/hH/k0aGhqQECITSv6pmI3nbG1+uqXFB4IFR3BCbhIF0V9Tk+B33j6GnHPWGd0Gfmb39OpVTDRVAYcxg1Ac0A3AtNPR+wuUgs+2bRg8aCAQQoCxTcUI4xwIITBgwJ/Qtm2gAslpS0Dp6lzRJaVRSvdzHEfXVRV7lRSTrVFAZyScc/YwuOO2MaSmJsFFQfQDwJhAsOCILbEiujng63qsL0VyqyxJ+Rs3VvMRF51Hr7nqiizP75aEpxQQEQry86A4XsSTtk0IoQcGg8Gu+CPpUm8f6kPe9qw+fYo3TzuYxmc8XpQGGmbTVrs6V5BN11sSIAQOTCZtKCkpxry8CGCboO/OyMiEa68eBSMuOpdu3LiRy5KUTxFuM4zYbptDAu0K+JoWVxjl/xJFab9EopYfeshB9MFxd2cPV93ZFT+ZkNP3HPDnwSSZbAVKYP9W5t1j053eGVD9JRg6VITlyyXgQCilEPD7Nwv/zDv5fDlpoCES6NdPgv79JYD+Utdz/HRW4DS5N6Fkv6SdhIMOGkLSwr37CltGMHPO4cFxd8OhhwyliUQtF0V5gEP4jZs7qHXFRwgXUudTQk9ubW3FSCRMnn36UXC5ZOBtZN6jA0Tbz4868q/koYfHI+eYRwU4GgC+ak/+Pl9JUHA17wVE2EsUxSKBJBS+NAHAJSIIwiBKKbS0tlLEtHerMxVmTNTMcSilFKhADzSrW54C2go0AsCwqM5xnJWA7DuW9H7X2Fha1ZHy6DHIMeRxu/GoI/5K2r97T5CAiOByueDZpx6FAw85giQStShJ0slcSM0HgAe35JAhAICqGT2QALmCECInkzY+/uiDJGZFu1x099iQAIgIgwYOgN379cUfFy8lHrfr+ECw4Pn6qopSVc2NgSgdT4h9nEBdezuM6Y0NTWDbNhBCgAppu3+qeSMsWVIKhBCQZTnrB8gsPPPdstIVkGrZCIkE7MYRd+OMAyKCLMvg8bhBFF01lNoLVLf1Jjj2tNra9WU+PdaXUHJsc3ML7L3XHrjfgH0JIm7jetNqcSwWhccffYAc/49hKMuyTJGM0oLRuYmq1Z+3N2MLHQ48kYhJGL1PkuT9qqur8eorLycjR5zfI42nKwpgjIMsS9DQ0EDenvk+5PhyTM5Yo9vj14CK94uieD5jPF5bW+dxuWQY0H9fPOkfx+F55w7Hs4adiof/5RDYre+eZOqbM2Dt2vVQV1cPvXoVZ9mh4zjw5vS34aWJk+GNN2fAhRdeBOecfQYOP+M0PPzwQ7CkpBgJJbB+fSWpra3zyLJcJIri3ziQgW6PWk8Aj5ZE8dj6+ga49uor6OBB+2fPGdtks6EUHMeBPn16QWNjE/ngw/+hz+dXGedBSfG+bzc2NndmRWl7ixn9pxEqtF05Ib7f4EN4c3PzdolaYyx9//r1lRgt7Id+LR+1oJVQzWjCzI2j4NIxGClmo6+6gX/zzYLNPufqa2/CefO/wYULf0BExMrKDVhZuQEREb//YRHOm/8tXnPdmM3e//U3C3D0ldfzYKSYCS4dzdw4Kma0VgtatT41D4tK9sKNG6uRc/zZa85E3zU1N+N+gw7mrpwQN0KFtmZYV3W2U1EAAC1csIdqWou1YAy9gQifNXvOZhPifk78zR133Y8g+DEYKcaMMe+Ek4bxHxcv2dQZ33Ylk0l0HAdfmTwFv//hR0REvPDiyzA/1hfzY33xwhGXIyLiDz/8iJNffaPDPZmr/fjxxyV4wknDOJHSxjQzUoxAA3j/uIdxe8YrZWD35aw56A3kpqOxDWuJFi7Yoz3sKQCAakSPM8PxFhD8eM11Y7Z74FTaWMexvr4B99p3CLp9QS56DH7bHfd2sDZuKVaozQyCF424AgEkVIwoKkYUASS8eOQoZFuJhGCMdbDW3nbHvSh5DO7ymrz//kOxqampg7Fte268624Yy0EIoBGOt6hG9LhNEBDKKz7W4w837bnvEKyrq+Pb+0XaB2LNmj0HfYEQPjr+6Q6A3RoCERE3VFVhfmw3VNL5Xgk9VJhQDAvzY31xQ9XGDr/d0ntkAPPoY09hQM3F+V9/u0OCxTJW4vqGBr7XvkPQ4w83hfKKj82Ki47HQQSB0m0WuN0dkiSlNZctGLy2fGbdjnZ2StLaFtnBHkXcvF0uy4KMcFELCAEce8udO4gFMWxqbML++x+E7hyTy16T33XPuA7+gy2zoDRVXjxy1CYsaMQlo7KCb8ss6Cf7/h133Y+Sx+Qur8kHDDwYm5qadyALupmD4N88C1JD+XupprVMNS30a/k8Q5LbWwjf9+//dBTCsspOOf0cXLqstB2yuhbCr015ExcvXoqIiBeNuAILYn2xoLAvXjTyCkREXLRoMb425c0uhXB7mC5ZugxPPvVsnvFomZFiBMGP4x58dIcI4a/mzMMcJdKWEmUt7iyE4ae8rej1RrjIkb0mP2Do33hra3K7qKHpmg6IVVUbsbBkT/Sp+agGY3WqadWn1VANcwt6s2uvH8sXfr9os8+5/l+34LcLFuKiHxen1dANVVi5oSoN/B+X4DffLsDr/3XLZu9f8N33ePW1N/Fwfi8muDRsy6CvV4OxOp+ah/Hee2N1dU22BsX2UENbWlpw4J8P466cIDfChSnFiF3ZXg3tcBATqLEMKNvbm+MtWbx4CVBBIIcechAwtu2HkoylUqAUnnrmeXhl8hQIBALoOOw/SOBJ5Nzyer35yaRNPvr4E/LK5Cn4/gf/w8VLSnHduvVYvnoNzp3/DUx5YxqZOu0tSLUdCnv1KoGA3wc5OV5wHAe++GI2vP/BxzB9xtuwvnIDrFm7FsvLK/CrufNw0uQpeNc94/Cue8aRjz7+jAhUIDk5XnSYMwcBbiAc18ou15A1a9YRyyqA/ffrD5z/zDUzBqIowJhb7oRXJr8OmqYTx3HeYZJ9i93Y2NSVQEj7Xg3rUDUYW6OFCtGVE+IffPjxzyZLzjkmk0ncf/AhzO0LoxYqXORLWwhBCVtFihG7Ugtan5jheEI1LZS9QSSSioJLR8ljouwNIgDBm8be3gVlddypN918BwIQlL1BlDwmCi4diaSi7A2ialpohuM1WtD6WDGjo5WwVZQpgaaHYovdvjAOPuAvzLbtn0UBGVjNfPcDlL1BrocKUTWt1apZMLSzL6SzukPqqss/VvXoI0QUbhFFQbxo5BX42cfvkLxI7jbtiowNac7cr+G7hYuI1+sBzvn0xurypQBA6yrLVwLAv0OhopccntqbELJ3wO+LE4EGgAPhwIlIhf0TAPF+fXfLhpPLstTBMGjbNkiSBL17lYDkNUDT1FKHOXMpUAAKiAzrGHdWcEwtkKm0oLJyxYYMH66pKV+smrHpXq/n6gULvifzv/4WBg3cb5vsXxmL8erVFXDxyFEoSSIAoo3IH6qrrvh0S9bQjJ7EuRefwBa+r8fjObmsbDW/4KLLyPSpk4CQtH2/JxbRjMHs7ZnvYmuyleT4cioJ8hltZuGsbX7DhpWVAPBe20WhpEQCWcZIIiGmmOcJ5Dzucrs4IYRmPGCd7fFpkzDlnHPKGfu0WkxdCoEAA9smULo81amsJelY7pK9Rah0dnNLS+jtme/joIH7EcSeapqY3QznXngprF27DlVVoalUago4wtPtYIyb8wcgAJD6iooayvltqVRqga5rdObM9/jV190EgkCzERDdHYIgAGcMPv38S3TJLkDO51Le9F27+bALZwmH0tIkLFpkr+vd2wYKnHEOjQ2Nmz0KZIDV2NiUDtqlwKGiIgmLFtlQWppsA35npw9mvWHc/S1wnOdyueDTz77A9E6mPTqeZEzio6+6AT788H9c01TqOPZ8huT2urqy2q6CeelmnkUTiYqFBGBMyrbXG6ZBH3xoPD708ONZ91t3yZEQAhVr1kJp6UrqcsmICJ9WV1c3dPEyXXuuPqmitO1ZS5Yu3+phbMWKMsB0dg12EerYfo4Om66mprSeI37mcsmwdNlysm7deiCEZCOwt8pq25SD+8c9DI+NfxpN06R2KrWWgDCmsaZ80eYiqekWEEpqq1fPACR3MsabNU0lV197E7762hsgiiKkUk63SXLpsuWYqK0FURRrOMe53XDKt9udixzOoVGWZZj91RzAdk74jpSW/m7e/K+JLMvAGTa1C3/k3fBBA+c4VxTFRE0iQZaWLsf2a9jSyJjrX5w4Ga674WbUdY04DmukiLcnNpbN3FIYO93KgR8VP3kKOf6HADherwfOu/BS/O/b74EkbZ0SMu++umINOikHCCVllIvLu2lUyMok5jirvF4PzP/6W7p48dIOuQHtPy9evBTmf/1tWtAjX92DuKB0+AujpYSS8lQqBRWr13RLAmSAP23G2zDiklHo8+UQQEwh8gcT1a5ntzUqIguAsrKyVmDkHofz5wRBIJRSOH34+Tjznfe7wY7ScycSibR2QOgqt7u5uqeBWQxxgSiItbV1dfDCi5Mw4/prT2mEEHj+xUlpShOEWubw73samOVytWykQFZxjlBXXw9bo4AM8N/67ztw5lkXoiiKIAgCMoZPieC9F6A0ubUkDtqdXVhXV1bLBPEm5rCJsiwTQIRTzzgXp057K4uELb2obacyoYlV69ata+2p6Y1J9reMO98FAgF47vmJuKqsHCilHaKwV6xcBc9OeAmVQAAY5wuZKC7oqfmusvKgVkppFSBCKpXaImt1HAaiKMLrU6bB6Weej4QQEEWRMMZfZLJ8c3X1kobuZNDQbgKBNG1YWSkSuMZJOZMkSSaEEDhj+AX4xJPPZa2nmxNYGX8tQXQBDKU9RABpqqzcwDmfLosir9q4kVx7/VjMCMjMnFdecyNWV9cQURQ552xaU1qt7VkKUf8VlCO6gfz0zl0pFulYIAEeHf80nHn2hShQgUiSRJjDXpIpubZxfWlVd+emPQAEra5evVai5ErOUhNEUUS3y0UuuexKvP7GWzo4pDur2krAn44R4jxsGOs92xSdLdI3HObM0zWNvD7lTfj3A4+AKIogiiLcc/9DMG3af0HTVOI4zhwQhSnbEqevrUh4ETFEqQC+nJxNQhOdNjUTEeGa68fA5aOu4R6Phwgi5ZyxZ1MCvbqqqmz9jqzUSwEA/P48QzUKxqmm1WKEixBEhR1z3KlYni0vyTo4PV5/YxoT3Doa4aJvNC1u9YA3dwik0szoqWrQqtPMGHp8YT7hhYn41NMT0OMLcS0YQ820EkrQOqmre7sVAq/ECo1w4QLRbeC06f9l7Z1FGTP5qrJyPOrvJyGIAWaEi1A1rRbVjN4XCBTo25Il01NrEwcA0tCwttojsxsR4SbGWFUwaNKZ77zHDzr0KHzt9akgCD9FLXPOIZKbS1yyDJzzfBTswrZ5hW6kKGVVSL9R2IcD2ZcAoCiJ4DAGIy4ZDZdecTU4nKfZIAECCAPayhVvLiKuq0sAAAoiFHKGeS6XDLm5YcI5zxoiKaXwyqtTYOihR+G7733Eg8EgZczZgED+5XPjmPr6ipqdWaM6g2Wi6LETVCP6dbrEcB6KboMNG35BByf7ypWreDi/BAN6QVIPWv/o7iSGYfj9mjVECVp3aMHCH8zcOPq1fAQhgP0HDsXZs+firNlzsP/AoR2S9LRg4SLFtO70a9aQdoVaYetJekUnp5P0endI0vvhhx/x1DPO5aJbZ5k5FNOa1+ZYIT8nSY9sl7r+utWPUrxKIPQUSmlOorYWDE3jZ591Bhlx0XmkuLgID/7L0WT27LmOqqiPOMz5iHNWA45TTqm/tro6twXgE15QUOBqauImCnKcUBxACD2QENgfOUZaWlqgpaUVYlYURlx8Hlx+6cXg9XoBAKC5uQUeeexJGP/4M7CqrBw8Hjd4PB4glKxDhDmI/FPkbB7luKLGS6qhoiIJMJQGg1VuxupUFISYQAVNFMTDEnW1lw4ZPFD86P0ZuGTpMvL4E8/iixMnY21tbTpNFXkjY3wyB3p/Y3XZ4p+btL39ErUjEa9qSycCwZGiIA5KOQ6tq68H0zDw5JOOh4ULF5HPv5gFbrfLlmUXEwRaTyldA5SsE4BsAKCtADzEOC9CRMthzLSTNiSTSZBdMu7Rry+cduqJZPiw0yAcDnWZqF25oQpefOkVaAtfAdu2icvlApdLBkEQqigh5UDpSgq0CoC7ETCInEcYxwLGeMC2bSGZbJX/PGQQ9N2tD06ZOh0SiVoSCARAFAXGHTYLCHks4WZvQkVFyy+dqN0lNWhaXpQLwsmEkFMFKuyTchy5sbERREGA/n/aBwAIlC5fAY2NjWCnHOCcA7ZTX2lbUICqKlAcL+IHHDCIHPm3w8mfhwwCWZa6VarAtlPw+RezYOY77+PnX8zGFStX0traenAcp4OqTNp4uySK4PfnQElxHBzGYMG3C4FxDj6fD0RRSDLGvgaAVyjnU2pqKtb82koVdFmsQ9PiFif2YZSKvVxuaWjVho1DRow4Hx956D5YsWIVrF2/Htavq8REbS3U19VDMpUCSRRB1zWIRgtIr5I4KYxZHdTAnhTraK+3r1pVDqUrVuDq1WuwpiYBqVQKJEkCJRAATVMhNzdM8vJyoTheBBdcdBlMeOFlYprmJ7ad/BQ5LqPI/ldTs6ZiRxTr2Fnlam5TjCia4aJsnbgelavpYQnjTMninnrxlq9YiXqokKeLNsX+tTPK1eyIgk3t7fsCABDO2ApRFO2N1TXkkfFPYoZNtCW2dSyi5LCs+oqY9if0NCchE6svCEKWKrY0V8ZU8sijT2IikSCiKLZyhJXt19DedwC7Wml6TcuLqqb1lWJYaObGWenyFdtcFX1HVU9cvGQp6qFCppoWqqY1S9cL8nf1kmXZg1sisXY1Ak4SRYHV1CTI2JvvhM4WzV9qZN7hxjF3YG1dPREEwQGASW3ClvwWuvO1lQHIL1DN6JdGuAhFt87fmDoDO5cC2OllK9sCdSdNnoLUpXGjrdSBx4jm/SZrh6qGdaYWjDX61DweK96Tr1mz9hcv3LpqVTnmW7ulC7cGY3WaGT11ZwJ/Z7bwIC4xORU5f9XtdpOKijU44pLRbcIWdyo7Ss8HkEql4MIRl0PlhipwuVyEI07KceP032oBb5IJglKN6DfBSDGCEGA33HjrL1a8e9Q/r2tXvDs6xzTzev8uKqgreuwE1bQ2GOEipLLGn3x6Qrrpjr3zytc/+J/xHcrXa6Z19O+hiUPW3KwY1tVq0GpRTQvdvhB/c9pbO62Bw8uTXkPJY/zUwCFoXbarFmndZioIh8M5qmGN00OFLKAXcL+Wz9+e+f4Ob2Ey9c230BvITdf4Sbcwuev31MKkAxL8/jwjUwDKr+XzgF6Q7Zi3I5r4vP7GNMxRIu2b+DzelsH+++2kZJpWRNGjLxvhIvRr+dyn5vFJk6dkzwjbq43VM8+9uEkbq3YlxsjvuoueYUTzFD36UrYUmnfLpdC6XxU908htXKdGbtFnw7/jHmJdFwMMFYUDRvTJjsUAr8/u4G1qZWjbOOKS0Z1bGf6nraTYH60Mu4hKUBWz4C7VjDUZ4SIEIcCOPOYkXF2xptvNPFN/NPPcDgVhTety1YiuC0aKUXBprLjPPvzd9z7cxIzQVUIcIuKMt2ZirHgPLrS1s1X/aGfbcw+dakSPVY3oN2ZuHL2BCHp8YX7jmNsxmUxutqFzS0sLXnv9WHTlBHmOEvmjofPPbmkeKthTNaxX9VChowVjCGKAHXDwEThn7vxNKODLWV/hoAP+8lNL81DMVszoRF23+v3R0vznNP8JFOgBPXq9alprzNw4yl4TA3oBv2nsHbyhsZHX19fz664fy31qHpdzgmimWU65YlhXtdPx6a+e5H/FcoG3ZW8eBgDXiCL9C2Oc1iZqYZ999wZEDgu+XQiqrgElhDHG3gWg99VVl33c+Rl/IOBnhrx4vbFc0c3Po5ScKwhiQVNTIxJCwOvNIYw75cjhaSbZExrXr6/anqEjv3cEbIIINZi/N3Ba6HK5OABAMpmkRMAViQ0VC3cVwO/yWlJ3Q2J29QX9us8M0GUQwC41/h/nsQPB2/zdXQAAAABJRU5ErkJggg==";
// The bot's profile picture.
var AVATAR_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAYAAABccqhmAAArYUlEQVR42u2dd1hTZ/vHvyQn7KmCFbC2bhEVt+ICcaEgiqK4cI/W11E7rK1Va60dtlattWqVOnDvXXGLoyriRBEcdSugDBkJyUl+f+BzfgkbDElI7s91eb29XiDJOTn397mf+7mHmbW9iwoEQZgkIroFBEECQBAECQBBECQABEGQABAEQQJAEAQJAEEQJAAEQZAAEARBAkAQBAkAQRAkAARBkAAQBEECQBAECQBBECQABEGQABAEQQJAEAQJAEEQJAAEQZAAEARBAkAQBAkAQRAkAARBkAAQBEECQBAECQBBECQABEGQABAEQQJAEAQJAEEQJAAEQZAAEARBAkAQBAkAQRAkAARBkAAQBAkAQRAkAARBkAAQBEECQBAECQBBECQABEGQABAEQQJAEAQJAEEQJAAEQZAAEARBAkAQBAkAQRAkAIRhwXGc8N9d/HxxLeY8bt+8jJ7+3Qr8HcL4MbO2d1HRbTBylRfl6rxSqcR771XF7JlfYuiQUOH/B4CIDZsxe+58vHjxEiKRCCqVCioVPRrkARAVftVXKpVQKpUYHjYY56OOIWzYYA0jV6lUGDokFOdOH8XgQQOgVCqhUqkgFovpBpIHQFTIL9bMDCKRCDzP44Ma7+OXn+fDv0dXAIBCocjn6qv/f7v37scX07/B02fPIBaLBUEgyAMgKgBisRgqlQo8z2PwoAGIOhkJ/x5dwfM8VCpVgft8juOEv+nTOwBnTkViQP++wt+QN0AeAFFBXH6FQgFHR0f88tM8DAoNAQDwPF9iI1b/3bXrNmL6V7Pw5s0b4bUJEgDCgF3+dt5tsGzpb6hdqyZ4nodIJIKZmVmpXk+lUkGpVEIsFiMuLh4TJk7BpegY2hLQFoAwxCg/c98nTRyPg/t2oHatmlAoFBCLxaU2fiYoYrEYCoUC9evXReShvRg/dpSwJVA/QSDIAyD07PLbWFtj6ZJfMSAkWIjsa8tIlUql8FoRGzZj6qfTkZ0thVgsBs/z9CWQABD6NP7atWpi7d8r4NWk8Tut+sVtCXieB8dxiL58BSNGjceD/x5SXIC2AIQ+jd/XpyOORe4XjJ/jOK0bP9sSsPds0bwpjkXuR4f23gUeKRIkAEQ5BvvY3nx42GDs2bkZVapUFlZnXQgPz/OoWtUF+3ZvxZDBA8tVeIjyRSyxsJlDt6HiGL+ZmRmUSiVmTP8UP/3wHczMzHR+Ti8SiYQTgt4BPaFQKBB15hzlCpAAEOVp/Gwv/uuC+Zg2dRJ4nheO//T1eZRKJXx9OsLJyRGHI4/R6QAFAYnyOuYzMzPDqhVLMXBAP4PZe6sHBzdv2Y6xEyYJn1WpVNKXRzEAQhvGLxaLsXF9OAYO6Ae5XG4wgTcWHJTL5Qgd2B8b1q0W0orJGyABILRg/BzHYVPE3wgM8IdcLodEIjG4zyqRSCCXy9E7sCc2RfwNiYREgASAeOc9tkgkQsTaVejp381gjT+vCPj36IoN68KFoCCdDpAAEGXI61cqlQhf9ScCevUweOPPKwI9/bthTfhyIYuQRIAEgEDJy3l5nseSRQvQPziowhh/XhHoGxSIZb//JlQXkgjQMSCBkmX4zZr5JSZNnFDhjF9dxORyOZo184KFhTmOnzgldCciSACIIox/5PChmD9vNhQKRYU0fnURUCgUaN/OG8nJr3ApOoZEgPIAiKLcfp9OHbBv91Yhgl7R3WbWV0AkEqFPv0E4euwEVRGSABAoILW2xvvVEXUyEpUqORnVEZpSqYSZmRnS0tLQ0bcH7t1/IFwzQUFAyu83M4NEIsH6tatQuXIljfp7YxI4R0dHRKxbBQsLc+G6CRIAcv15Hj/9MBfNm3kJ9fzGeJ0KhQKNG3li4YIfS9WjkCABMFrjVygU6NM7AOPHjjL62noW5BwxfAgGhAQbrdhRDIAocZqvi4szLp0/BScnR40pPsYKa1f25s0btGrrg6fPnlPhEHkAprn3V6lUWLzwZ1SuXMlk8ubZdTs4OGDpkl+FykGCBMDk9v3BfXojMMDf5FxhtvXp2qUzBoWGUDyAtgCmF/W3sbFB9IXTcHOtZpJVc8zlT05+hWat2iMtLZ0GkpIHYDpn/p9+Mgnubq7C4A5TvQ8uLs74esbnRnf0SR4AUWjgz7VaNVy5fBZWlpYmfR7OVnyFgkcrbx/cvXuPAoLkARh/AGzqlI9hY20tZMiZ8v1QKpUwN5dgxhfTKCBIHoBprP4x0WdgY21dYLOMovbAFcE4itvDF3S9rK9gm/adERcXT2nC5AEYrwBMGD8KtjY2kMsV4HkeCoUCCoVCGLjJtgQF/QNyg2fsb9icPn03BFW/hqI+P/OA8l6DQsFDIpFg4kfjqIMQeQDG6/rb2triesx5VK3qgqJGc2dLpciR5UAulwPIbbBhYWkheA0oIKLOgmjlHUhj78UGlBREZlYWZFIZ5HK5UOcgMZfAytKyyOO+lJRUeHq1RmpqqnDPiPKFZjpBd+feYUMHoWpVF6SmpuL+g/8QH38XCXfv4fGTp3jy5ClSU9OQkZGBNxkZkMlywL+duSfmOFhbW8HBwR4uzs6oW6c2GjZsgCaNG6FB/bqwt7cXDJ+tytrswKP+muoi8+bNG9yOi8e16zcQG3sbd+ITkJiUhNTUNGRnS3M//9uuwRYW5rCztYWtrS2cnBzh7u6G6u5uqF2rJurWrY0PatSAk5MjBoeGYNnyv4R7RpAHUOHHeDEDatWyOSpVqoSYK1eRmJiklfeoWtUFzZt5oYufL/w6+6B2rZoa3sS7DA5h2xL1Vfve/Qc4fuIUjh47gejLV/DixUutXIezcxU09WqC169fI/ryFUHA9L3NIQEgyrTfZw9vcY0/1Sf+sAe9sAc+bzwgr3GYm0vQulVL9AkKQGCAP9xcXQs15KLIKxzPnj3HvgOHsGv3Ply8FA2ZLCefyKlfQ1GfX/061BuGFGXkTEQpMEgCUKEM387ODj39u+Ha9RuIi4sXBmYU98CXpYOwmZmZhsvs4OCAoN69MGrEMLRs0Uwj+64wjyDvzy9FxyB8zXrs2XsAaWlpGlV95X0dLZo3Rf369bBn7wG8efOGhIAEwPDbeDPDr1XzQ4waMQz9+/eFu5sr+g8cikP/HCn3VliFiUH3bl0wdfLH6NihnbDC5/U+2LBPADgddRaLlizD4cijGquwujdR3iXDQYG9sDEiHE+ePsO2bTsRvmY97j/4T/gs5f05SAAIlKawBwBqfvgB/jdxPIYOCRUi9qmpqWjUtA1ev07RaWRbfbYAe8+gwF74esbnaNiwQYErfmzsbXz/wwLs2Xeg0NfQ1YmJs3MVXI85D3t7ewBARmYm1kdswtI/VuC/h4/y3XuCBEDn7j4zIgcHB0ybOhETxo2Gra0tACAnRw6JhEPMlWvo6Ntdr8da6iumpaUFpk6eiOmfT4O5eW7HYblcjp8W/IbfFi+FVCrL59Ho69j0XNRRNG7kCblcIXzW9PR0LFu+CouWLMObN2+E/AryBigRSOcGpVQqEdKvD86ePoLPpk2Bra0tFArF2+q+3EBXfHyChgutD1iwUCwWQyqV4cefF6Jrj0DcuhWH27fvoJt/EH746VdIpTKNUwt9i+ud+Ltvxcjsbc2AAvb29vjyi2k4e/oI+vUNKnWAk6A8AK3s9d3dXPHTj9+hT+8AABBq+vO29Eq4e89gPj+L7ovFYkRfvoK2HfxgZmYGuVwuiJohuNQsNpGQcDffFGImTrVqfoh1a1YiKKgXvvxqNp49e06xAfIAyj+Vl+d5hPTrg6iTkejTOwA8z0OpVILjuAITbx49fgJD7NOvLgq6CO6VhcdPnhY6jpyJVb++QYg6cRjBfXoLng6VFZMAaD0yrVQqYWlpgUULf8Ka8BVwcXHWyI4rzI198vYhNhTjYkG9atXew9nTR3D6xD9wcXE2KMNh94rdu8LuL8sWfO+9qli/9i/8umA+zM0lGicaBAmAVo6lateqichDezF29AiNPXVx+9jU1DSDEQDmxTg5OWLfrq3wbOiBpl5NsHvHJiF4aQiFOOxepaSkFvuZ1LcFE8aNxuGDe1Dzww/A87xRd1gmAdCh8Xft0hnHjxzQ6Ntf1EPJHmC5XC4ksRhKKzKRSISItavQoEE9yOVyyOVyNGncCOF/LRNWTkOpxsvIyBDiFsWVSTNvoFXL5jh+5AD8OvsYfZt1EoByzuFXKBQYN2Ykdm3fiMqVK5V6VZFKpcjMyjIID4AFL+fNnQWfTh2EqcNslHevnt3xxWdToVAo9L4VYPcqIzMTUpmsVILN8zycnatg945NGD0yrESCTQJA5FspeZ7Ht7O/wm+//pgvU67kAiCDVCqDoSQrdfbthMn/m5Bv6jAznG++no4WzZsaTJdemUyGHLW6g9Ic0QLAkkULMGvml4IXQSJAAlDi5J4/lizEZ9OmQKFQlLqiTn0LwOu5pJW5z1ZWlli08KcCg33MMEQiEf74fSEkEolBtOeSyxVlKglWT4ee/vkn+H3xL8XWQZAAkPELgb2IdaswYvgQYQ9ZVkMwhBWHrYgfTxiHWjU/LLQLMdvyeDb0wNjRIwwmkl7WrRM7LlQoFBg1YhjW/r1S+I5JBEgACjR+iYTDpoi/0TcoEHK5vMwBJGb4EokEYj0GodhWxtHREVMmfVTsw8/uw2fTJsPW1lZwnaHHIOy7BvE4joNcLkf/4CBsivhbODUgESAB0DBWjss1/p7+3YQA2btiaWUJKytLva7+KpUKg0NDSjR2nOUIVK3qgtAB/fSeYmtlZQlLLdw/9UDnxvXhwjVRTMDEBUA9MBSxdhV6dO+qNeMHAGsrKzg4OOjtYWPBvOFhg0vlSqtUKowaOUxvBUHsXjk42MPK0lIr94+JQE//bli3ZqXgBZi6CIhMPa9fqVRi1YqlCOjVQ2vGz/rdi0QiOFeprBcBYKt/U6/G8GzoUeKCJPY7TRo3gleTxnrxAti9cq5SRauDQpgIBAX2wl/Lf9d670QSAFS8Ov5ffv4eAwf00+rKD/x/rX3t2rX0IgDs/Xr6d9fI+S+p55D7t930+tnr1a2jcS+1KQKDQkPw84/zTG4wKwmAWobfF59NxUfjx2jd+NVp6NEA+hy+2aG9d6mNmP1uO+82WjfA0uDp6VEur8tEYOJHY/H5p1NMOmNQZKrGPyg0BLO/mVFuXz4zoiaNPXVuRMxtdnR0hEeDeqU+/2a/W6d2LVhbWel8hBnzQJo0blRuHgh7DubM+gqhA/ubrAiITLE/fzvvNvhz6W/lugdkRuTZ0AMODg46NSL2PtXd3eDo6FhmI3J2rgIXF2edbgNY4lKVKpXLJF6lTffmeR7L/1gE77atTXI7IDKls36e51Hd3Q0b1q2GRCIp1/RQtgo7OTmiWdMmOs1CY9fEJhCVNpLPjJDjODg5OeklG7NVy+blnovAvn+JRIIN61ajurubyY1rF5nScZ+FhTk2rA+Hs3MVnXzRzO3v6uerl2BaYaPEUIoMPGtrK517AADQraufToqo2MLg4uKMDevDYWFhblJ1AyJTivgv+W2BRkmvrlaz7t266KWDrYJX6C0Vt6zGr1DkNgDt2qWzzrwmtjVs3swLixf+bDDFUCQAWgz2jB4ZhqFDQnUa7GGptfXq1UHjRp46P1NnzUjKspqxv8nM1F05M0vMadmiOT6o8X6xmYvl8ZwMGzoIo0YMM5mgoMgUgn5eTRrjl5/n60XZ2R62b58ArbvSLJlJLBYL/5gRmZmZISn5lVDKXJpTCJ7nhbHf6enpwvsU9l7aDgD2Cw7Sy/Hj/+eGzEeTxo1MIigoMvYcfxtra6xZ/SfMzSV62duxFaxfcB9YWJi/c1BLJBKB4zjBu2DNMdk/pVIptCZ/8eIlUlPThN8vbiVnP2PdjV+9eo3ExCShJXdB78VSatXf410Kl2xtbIROy/rIQGSxojWr/4S1lZXR1wyIJRY2c4zV9c/d9/+Mzr6d9Kbm7MGu5OSEK1ev4058gtBktLSlrczg2P/a2tigxgc10LhRQ3h6esDNzRX2dnbgOA5SqRTZ2dk4eeoMsrKyYW1tBRcX5yIfZvazm7G3sHX7LsycNRePnzyFubkEbq6u+OCDGmjo0QCenh5wrVYNEnNz5MhkkOXkaHQVZhV3ZWm82r9/XwwKDdFbNJ7FIZydnVHVxQX7Dxwq9fdFk4EMJOgX3Kc31q/9S+/7Obb1iDpzDj169RVqEEo7cxAAmjfzQtcundG+XVs0qF8PLi7O+QwlMysLz54+w+Cw0Xj08DFat26Jhw8fwcbGBmtW/4k6dWoLjU7Yys9xHOLi4jF2wiRkZmXBzbUaoi9fwfvvu2Pj+nC4ubrmq2xUKpV4+TIRcXfiEXXmHI4cPYGYK1cLnEhU0njJ6RP/oFlTL70H4tgzMzRsDHbt2We0Y8iMTgDYg+Ti4oxL50/BycnRIDrBsEQgHz9/XI65WmylnfoD5+joiIEhwRg8aABaNG9a4GuzDj5MXEQiEX5ZuBgnTkbhwN7tyMrOxo0bsahV80NUeVuglJekpGQ8fvIEHg0awNLSAgFBIejs2xHTpk4SXjPve+Ul+vIVbNi4BVu370JqamqJZvixn3fq2B4H9+3QafCvuCPc169T0LJtJyQnv9JrWjQJQClX/y0b1yKgVw+DOdJhn+PgoUiEhA4r0ijYzywtLTBh/BhMnDAWrq7VNFYndQPM69azOMPN2FsYOGg4Ll86I+xn2UN85ux53Iy9BZUKaOTpgfbt2moYXVZ2Nlq06oAtm9aioUeDAk8w2MrOREHdy3r67Bn++PMvrFi5Whg5Vtz1Htq/Ex07tDO472zf/kMIHTLCKL0AkTEaf+jA/gjo1cOgorjMHe7p3w3ebVsX+JCru/x+nX0QdSIS38+dBVfXakLQje2XWQpzQXt69rOGHg0gkUhw40asYKznzl9AB5/u8A8IxufTZ+KLL2fCPyAYHX174Py/FwXDvnnzFswtLODRoL6QNltY0Ex9JBoLQrq5umL+d7Nx+vhh+HX2yTeSPO931q2rn0EZv/opUmCAPwaEBBtlfoBReQAikQiVK1fC5QtRBuP6F7SiXIqOgW+XnhrbAPW4wNw5X+PTTyZrzBwsbSSauenn/72I6tXd4e7migsXo9EzMFhYkdVjADzPw8rKEof270LLFs3w9NkzPH78FG1atyxTg1D2mkwYflm4GLO/na9xrUzwzMzMcD7qGBo0qGdwU33Yd5KSkormrTvg1avXRrUNMKpTAJVKhcULf0LrVi0McjyUMFjU3Q2JiUmIvnxFMESlUglbGxtErFuN4WFDNKbevksiT3V3N9jb20Eul6PfwKF4/vwlJBKJcKzH3kcikUAmy8GlyzEYETYEjo6OcHd3e6dEIvWYQTvvtvBq0hiH/omELCdHyCngeR5TJ0/EwAHBBvmdse/GxsYGrtWqYfee/eQBGCq+Ph2xf882g3bV2Cz7rOxseLf3w737DwAADg4O2L1jE1q1bK7V/gQ5OXJIJByizpyDf0Bwifbi/xzYhfbt2uabH4B3avGde00XL11Gn36DkJ6eDpVKhYYNGyDqRCQ4TmzQLbrYMxUcMgSHI49SDMAQWfHnYoPv/c6y3WxtbPD36uXgOA6WlhbYu2uL1o0/917k7tOvXb9ZbCIU+3lJfhdlbMLRqmVz7Nu9FebmElhZWWJd+MoKUYDDTpd+X7yAgoCGioSTVIjZ8OxBV3/wWfNLmERx1v8/dmKuYgXVxCIxCYChMu2zGVptIlmeWwCpVIaRYz6CXC5HdrYUAX1CcONmrLBSanuwRpPGnsJ7F/fZSvK7Zd0CRF++goCgEOTk5F532IhxyMmRa/39UE55HBMmTiUBMFR27dmHAwcPG/R5LQt0fTf/J9y6FScU1SQmJsE/IBjHT5yCRCLROPZ7V9cbANq2aQUPj/rgeb7ALQZ7T8+GHmjbppXQKEMb18ve85/DRxAQFIKUlFQhvfn6jZuY/+MCjZl+hrr/37ptJ44cPQ4KAhqwa+3u5oroC6dhZWVlcEEldhYee+s2vDt00UiiYRFzsViMH77/FhM/Ggvg3Y8BY65chbubW25mZHQM/AP6IjtbWugx4D8HdqNF86Z4+TIRz54/R1OvJlo5BlyydDm+mjlH41rVqwz/PXMc9erVMbipPUyU0tPT0axVByQlJRvVMaDRJQI9fvIU38yeZ5BeANvvf/3NXOGzqWfTMcP44suZGDAoDHfv3RdmE7Jju9IKzviPp+DFy5dQqVRo2aIZ9u/ZLuTaKxS5wzd5nkezpl44sHcHWjRvCpVKhcdPnmLshEmlvocsEYit8AkJdxESOgwzvp6tcayWd4jqzNlzhQCpoXlsIpEIX349By9fJhpduzCjTQU+uG8HOnVsb3BppadOn0HPwH6FCpR6NqCtrS0m/28Cxo8dJeTvs5VVPYmmME/jZuwtDB46ChfPn9Io5FGpVEIqMJDbuLR9u7Yar5WZlYXWbX2wZeNaeHjUL/SMXr06Ud2rePkyESv+Cscfy1YiIzOzSEFmwhd5aA/aebcxuO/scORRBIcMMcpUYKMtBqrxfnVcOHcC1tbWBnHExFaSHr36IurMuRIXyACAi4szBoWGYHBoiDDlp6A22urGJBaLsXDR7zgddQ67d2yCQqHA7bg7cHdzE7Ikka+DUCoeP3mK+vXqQiKRICg4FJ19OmLK5I8FUVH3Qgoy0us3bmLjpq3YtGW7UEBT0mv16+yDvbu2GFQxUFpaOlp5++D58xcGH2AmAYBme6cRw4fgjyULDaYc+FJ0DHz8/MtcDiwSidC2TSt07+YH77ZtULdObVSuXAkFRdxfvExEyMBhePL0Kdp5t0HC3XuQcBKsDV+BevXqFFgOfPfefYSNGAepTIbatT7EufMXUeP96ti8cQ3eq1oV5ub5g4LJya8Qdyce585fwOHIo7hwMVqjsUhpyoEB4MypSDRp3MhgyoFHjvkIW7ftpHLgiioCEetWoW9QoF4fKPbe7GFin620Pezz/o2TkyPc3dxQvbob7OzskJWVhaSkZCQnv8Lz5y+QmZWFBg3qYUD/YPj6dERTr8bFCiHP87h67QZOnDyFLdt24tatOFhbWeG996qiSpXKcHauAhsbG2RkZODRoyd48vSZUPabtxlLafbz7J6EDRusMbNBn8a/afM2jBn/v1J/XyQABrIVAHInzP579gTc3Vz14lqy93z27Dm8mnsjKzu7zE021ff9JTEwW1tbXI85L8wHUD8dQBEnB4zExCQ0atoGGRkZJRIo9XhAWTMk7ezscOPKv3B2rlKm0wdtfV/37j+Ad4cuyMrKMvgcBToFKCJxIyUlFWPGTXynh1Mbe8mdu/chMytLMBSUMamHRe/Vm3KwclzWrJOdHFSr9h5cXJyFSH9xBsWMkL2Hs3MVVHuvqhDRV3999aagrGdgaVf9vNfGcRzevHmDPfsOlGmgCbSUpCWXyzFqzEfIyMgwyJMJEoBSuN4cl1sI882ceYJrqg9PZOeuPVpvr63eFJQZIDNClUqFKpUraYhESVZTtpqz37e3txNeT71bsHpTUG1ej5mZGbbv2K2Xmg627Zg+YxaiL1/Ry/NCAlBO+7nfFi3F3n0HdbqfY+7k3Xv3EXPlmuC66woW7S+Lkf7/ZCBr6NJbUqlUuHgpGo8ePylxsFSbz8nmLdux4q9wo973m9xkIHaENXbCJNy5k6AzZWcPb+SRY5DL5ToPamnj/XS5B2fbAJksB0ePndBZDz7mKV69dh0TJ08z2oi/yQoAW80yMjIwaNhIvHnzRierC3NhI48c1/mYLQDIysrWwmSgTL18Z6zmvrwFiOVMvHr1GkOGjYZUKjPqoJ/JTgdmX/SdOwkYPmqCkNRRXl80y2lPS0tD9OUYnXaUZdf04uXLMu2l2V6c53mkpKTqVLzYPbp46bKQQVie3xGLbQwJG43/Hj4y6KIkEgAtuXqHI4/i08+/KtetAHuIYm/FCdVvujIi9j5Pnz4XzujL8t5sMpCuBcDMzAyJiUmIi4svN+Fkhi8WizFx8qeIOnPOJIJ+Ji0A6sGe5StX47dFS8FxnFbr7/Ma4ZWr13U+5op5H6mpqbhdBiNiv5tw9x4yMjOF9Gpdxy6uXrtebuLDnoPvf1iA9RGbhD6JpobJCYC6JzBz9nfYuGmr1ptwqMMKbvSVCHXm7PlSGxH73X8vXNRri7XY2Nvl8rqsOcmq8LWY/+Mv5bYIkADAcIOCzP0b//EUHDwUqXURYKtYQsJdvQQA2fsd+iey1EbMfvfQP0f0+tnvxCdoXYCY8e/YtQdTPvnCpCL+JAAFBIBUKhWGDh+Nk6eitCYC6kE0Xe+h804HuhxzFXFx8SWuZGN78Dt3EnApOkbnuQvq9+plYqJWG4Qw4//n8BGMGvOxRttyEgAThD3sMlkOBoSGIerMOa16ApmZmUhNS9OLAKhPtlm7fkOpBWDN+g16n6yUnv4G2VKpVu4fM/6jx05g8LBR+RqykACYsAiIRCJkZmWhX8gQrYpAVlY2pNlSvcY6zMzMELFxC1JTU4s9UlMPHkZs2KyX1V/dKLOzsyGTyrS28h89dgIDBw+HTJZjlLX9JABaEIHg/oNx9NiJdxIB9gDzSh68ktfrNkckEuH16xT8/seKYg2aZUwuWrIMr1+n6Dz6j3yRev6dI/PM+A/9cwQDBoVBKpXpNMWYBKCCiUBWdjb6DxyGXXv2CUdDFdlNZNf1+9LlRSa6KJVKoYff738sNwgjeZdOTqxCUSKRYMvWHRg4eDhycuRk/CQAxRuLQqHA0LAxWLnqb3AcV+pAEXtoOTGn90ESLCCZmZVV6NwEVlUIAJOmfg6pVGYQZbBisQhcGQaHsOAux3FYumwlRo39WIhtkPGTAJQoCUYkEuGTT7/E7G/nC6Wxpd0PW1pawMLSAoaUAbl85ep8594sKebX35YYREYcE1BLS0uYW1iUKe4hEokwY+YcTJ/xjXCKQMZPAlCqFUQsFuOXhYsRNmKckJdemj2plZU1bG1sdF5VV1St+5dfzca58xeE7Q3bI588FYU5c38wqHNxW1tbWJZCANipRXp6OgYNHYklv/8JjuNMqriHBEDLyUIcx2HHrj3o1iMIcXHxQp14UQ8UM3Zzcwns7O0MStTkcjkGDxuFhLv3wHEcJBIJ7txJQNjIcRq5EQYhADY2QiCyKAFV/65uxt5Clx69NXo/kPGTAOBdc8avXb8B3669sGXrDqHlVlErJXM3HR0cDMIDUI9xJCUlI6jvQCQk3MXlmKsI6BOCV69eG8wemd2rSpWcij2rZy6/WCzGho1b4NctELGxt02moce7wtEtKJ1rOWrsxzhz9jzmz5sNOzu7Qkd3sYfWzc3VYARAXQQePnqMNu07Qy5XFNjz3xAEwN3dVeMzFxS4FIvFSE1NxYyZ32Ld+o1C/IaMnzyAckmqEYvFCF+zHh18e+D4iVMao7vUVyr23+9Xrw5DHE8GAFKpTPBiDGF4Sl6qu7sXerzHvovDkUfR0bcH1q3fKAgxBftIAMo9LpCQcBeBfQZg0pTP8OLFy0K3BXXr1IIhjU1j1+DVpDFOnziMk8cOCYM4WODTUDo41a5dK9+9Zx2Knzx9hgkTpyI4ZAju3X9QplkEBAlAmbcErCV2+Jr18O7YBctXroZMliMYkFKZG0yrV6+uXlpc5zV8NmGI4zhMmzoJxyL3o3kzL7Rs0QzHjxzAp59MFkaEsy7C+j6KrVun1ltXXyWs+FnZ2ViydDm8O/hhfcQmYbowufw0GESvw0gBoGHDBvhk8kSE9O8rTOBJSUlF42Zt8Pp1ik6Ta9hZuHoSU7eufvjm6y/QrKmXhiipN+CYN/9noQy4oNfQxedWqVSoUqUyrsech8PbIKpUKsPmLduxeOmfiH9bJmzqpbwkAAa0r1af4dfIsyHGjR2JvkGBcHJyREjoMBw8FFnuDyzbx+ddETt2aIcpkz5Cj+5dNXL+1WcDqk//PXL0OBYtWYaTp6KgPrqLCUF5igGL3gcF9sLGiHAkJiZh247dWP33Wty5k1DqmYMECYBOu/CoxwGqVnXBgP59cSk6Bv9euCQkpWjz4VUfF6Zu9NZWVujVsztGjxqODu2982U5FpcFCeR2E1q1eg0OHDwsjDRjRlre19G2TSt4NvTAjl178Pp1ikYMg4J8JAAVSgiKmsCTN1GnqHNvtsKzlVupVGoYg0gkQovmTREU2AtBQQH48IMaBa7wKOEcBfY+D/57iN2792H33v24HHNV4/OxPXjeJitFHe/lPXEoLnhHhk8CUGG3BuqR98aNPOHgYI/rN2KR9rZRyLtSqZITmno1QRc/X3Tp7AMPj/oahvUuDUkL+vvY2Ns4cvQ4jhw7gavXbuSbDFxW7O3t0aSxJ5JfvcLt23c06i/I1ScBgDGMKv/0k8mYO+drJCYm4d79B4iPv4uEe/fw+NFjPH32HGnp6UhPS0dGZhZyZDIoVUqhpt/S0hKODg5wcXFGnTq14dnQA15NGsGjQX1Urlwp33GZ+soMLUTlWbmwOsnJrxB76zauXbuBG7G3cO/efSQmJiElNQ0ymVRjS2FubgEbG2vY29vBwd4ertWq4f0a1VG7Vk3Ur1cXtWp+iKpVXTBx8jSsWbuBMvlIAIzLE2CR7RtX/oW9vX2hvyuVypCdnQ2pVAr+7R5bLBLBysoKtrY2kEgkhRqoNo2+ODEo7L3kcjkyMjKRlZ0FpTL30RKLRLCwsICVtRWsrawKfe2kpGR4erU2iam8lAoM00ogEovFSE5+hW07dmP0yLC3OQOifNF7S0sLWBZRQsxWePXAmS4Mv7A9v3ogUCwWQyKRwMnJURhMWtRUY6FzEq+EhYU5tm7fhYyMDFr9yQOAUQYGVSoVateqiYvnT4HjxAWm3xYWCFQPoFWEOYwl/fzs93Jy5GjRugMe/PeQ0nkpExBG220o4e49bNu+UyNvoLCzfPV/hpirX1wuQkk+P0vv3bxlO+4/+I9adpEHQF6AqTVekcly0KJ1Bzx89JhWf/IATMMLWLMuolAvACZUYSkSibBi5Wr89/ARrf7kAZiGFwDknt/HXDwjBMv0NX9P30NZnj9/geatOyIjI4Nad5EHYDoPfnLyK8z6dp7JrnrsPsz4ejbS09Pp2I8EwLRcX7FYjDVrN+B01FmTm0vPypIPHorE9p17qKqPtgCmGxD88IMaOH/2OKwsLTXy74297XpaWjpatu2EFy9eUuCPPADTDQjef/Afps/4xmRWQXbdUz75As+fv6DAHwmAaW8FOI7DmrUbsG3HbqPPgGMdlleFr8WOXXtMbutDWwCi0MQZa2trnDkViTq1awkxAmOMe1y9dh2+XXqC55XU1IM8AIIZQEZGBoaGjUFWdrbRRcSZ25+SkoqhYWOQkyOnIz8SAELdQMRiMW7G3sL4CZOFBCFjMBB1Qw8bOQ4P/ntY6IRiQveIJRY2c+g2GIahcByH2Fu3IZfL0dm3kzB0xBjiHFOnTad9PwkAUZwnwHEczpw9DxcXZ7Rs0RxyubzCigAbPLrg18VYuGgplfmCgoBEKToMb4wIR1BgL8GQKqLx/702Av+b/CkN7iABIEp7MsBxYmzfEgG/zj7CEVpFMv6du/di2PCx1MYbFAQkynAyIJcrEDp4BKLOnKsw7jMz/gMHD2Pk6I90PliEIAEwqmKZrOxs9B8wVBABuVxu8MZ/8FAkhoSNFoJ9ZPwkAMQ7nJ9nZGaiX8gQnDp9BhKJxCBFgBn/nn0HMGjoSGGCLx33kQAQWhCBzKwsBIcMxsFDkZBIJAazHWDjuiUSCTZt3oYhw0YLbb7I+EkACC2KgFQqw8DBw7Fx01YhJqBP95p19+U4Dn/8+RfGjP+fxtQiApQHQGjP2FgJ8d79B2FjbQ1v7zZCpp2uy4hZjEIkEmHO3Pn49rsfhClItOcnASDKSQTYuLGjx08iNTUN3bv5CSO0dNVWjBX2KBQKTJg4FStWhmtMDyZAeQAEdDJurKd/N6xe+Qfs7e11kivA3iMxMQlhI8dVqCNKgmIAMLba+oOHIuHXPRC3b98p17gAC/ZxHIfoy1fQuWsvMn4SAMIQRODWrTj4dQ/E7r37wXGc1kdps9fiOA4RGzajR68+QlUfGT/FAAjov5Q4OzsbO3fthUyWA1+fjhCJRFAoFO8cF2AViXK5Ap9Pn4k53/0gvC5F+ikGQBhY/YBSqYRPpw5YtvQ31Hi/umDApT0lYF6EWCxGfHwCJkycigsXoymvn7YABAz0hICdyZ88FYWOvt2F+nt2SoBSRPnZaUPEhs3o5NcTFy5GU0UfeQBEhdjXqXUYHj0yDPPmfiOcEhTlDaiv+q9evcb0r2Zh0+Zt+V6TIAEgKlBfgTq1a2HhLz+gs28njXP8gs72AeDgoUh89sVXePjoMbn8JAAEjCBfAAA+Gj8Gs7/5EnZ2dkImn7pgvH6dgllz5uHvtRH5/pYgASBQsacQqVQq1Kr5IebNnYXegT01fmfL1h2Y/e33ePzkqXByQFF+EgDCSL2BASHB+H7uLChVKnw+/Wvs3XeQVn0SAIIg6BiQIAgSAIIgSAAIgiABIAiCBIAgCBIAgiBIAAiCIAEgCIIEgCAIEgCCIEgACIIgASAIggSAIAgSAIIgSAAIgiABIAiCBIAgCBIAgiBIAAiCIAEgCIIEgCAIEgCCIEgACIIgASAIggSAIAgSAIIgSAAIgiABIAiCBIAgCBIAgiBIAAiCIAEgCIIEgCAIEgCCIAEgCIIEgCAIEgCCIEgACIIgASAIggSAIAgSAIIgSAAIgiABIAiCBIAgCBIAgiBIAAiCIAEgCIIEgCAIEgCCIEgACIIwNP4Pb1fQGfK8RzYAAAAASUVORK5CYII=";
var logoTag = "", logoAt = 0, logoPlace = "bottom";
async function loadLogo() {
  if (Date.now() - logoAt < 6e4) return;
  logoAt = Date.now();
  const [id, place] = await Promise.all([getSetting("logo_emoji95"), getSetting("logo_place")]).catch(() => [null, null]);
  if (/^\d{17,20}$/.test(String(id || ""))) logoTag = `<:seershop_logo:${id}>`;
  logoPlace = place === "top" ? "top" : "bottom";
}
// Every box from the bot carries one small "logo seershop" line: above the title, or in the small print at the bottom.
var BRAND_MARK = String.raw`(?:<a?:seershop\w*:\d+>\s*)?(?:\*\*)?(?:seer ?shop)(?:\*\*)?`;
var BRAND_TOP = new RegExp(String.raw`^${BRAND_MARK}(?:\n|$)`, "i"), BRAND_FOOT = new RegExp(String.raw`^-# (?:${BRAND_MARK}|<a?:seershop\w*:\d+>)[ \t]*(?:[\u00B7\u2022|][ \t]*|$)`, "gim"), BRAND_END = new RegExp(String.raw`^(-# .*?)[ \t]*[\u00B7\u2022|][ \t]*${BRAND_MARK}[ \t]*$`, "gim");
// Any shop name in the small print goes first, whoever wrote it, so the one line added below is always the only one.
var noBrand = (t) => { let x = String(t || ""), was; if (!/seer ?shop/i.test(x)) return x; do { was = x; x = x.replace(BRAND_FOOT, "-# ").replace(BRAND_END, "$1"); } while (x !== was); return x.split("\n").filter((l) => !/^-#\s*$/.test(l)).join("\n"); };
var isLogoPic = (u) => /\/assets\/logo(?:-sm|-md)?\.png(?:\?.*)?$/.test(String(u || ""));
function brandBoxes(components) {
  if (!Array.isArray(components) || !components.some((c) => c && c.type === 17)) return components;
  const line = `${logoTag ? logoTag + " " : ""}**${SHOP_NAME}**`, boxes = components.filter((c) => c && c.type === 17);
  const count = (l) => (l || []).reduce((n, c) => n + 1 + count(c.components) + (c.accessory ? 1 : 0), 0);
  return components.map((b) => {
    if (!b || b.type !== 17) return b;
    // A small logo picture next to the text would be a second logo.
    let inner = (b.components || []).flatMap((c) => c.type === 9 && c.accessory?.type === 11 && isLogoPic(c.accessory.media?.url) ? c.components : [c]).map((c, k) => {
      const clean = (t) => ({ ...t, content: noBrand(k === 0 || c.type === 9 ? t.content.replace(BRAND_TOP, "") : t.content) });
      return c.type === 10 ? clean(c) : c.type === 9 ? { ...c, components: c.components.map((t) => t.type === 10 ? clean(t) : t) } : c;
    }).filter((c) => c.type !== 10 || c.content.trim() && c.content.trim() !== "-#");
    // The same date line twice (left over from a doubled shop line), and lines with nothing between them.
    const dateOf = (c) => c?.type === 10 && /(?:^|\n)-# (<t:\d+:D> at <t:\d+:t>)$/.exec(c.content)?.[1];
    inner = inner.filter((c, k) => !(dateOf(c) && c.content === `-# ${dateOf(c)}` && inner.some((x, n) => n !== k && dateOf(x) === dateOf(c) && (n > k || x.content !== c.content))));
    inner = inner.filter((c, k) => !(c.type === 14 && inner[k + 1]?.type === 14));
    while (inner.length && inner[inner.length - 1].type === 14) inner.pop();
    while (inner.length && inner[0].type === 14) inner.shift();
    const room = count(components) <= 37;
    if (logoPlace === "top" && b === boxes[0]) {
      const f = inner[0], add = (t) => ({ ...t, content: `${line}\n${t.content}`.slice(0, 4e3) });
      if (f?.type === 10) inner[0] = add(f);
      else if (f?.type === 9 && f.components[0]?.type === 10) inner[0] = { ...f, components: [add(f.components[0]), ...f.components.slice(1)] };
      else if (room) inner.unshift({ type: 10, content: line });
    } else if (logoPlace === "bottom" && b === boxes[boxes.length - 1]) {
      const k = inner.length - 1, l = inner[k];
      if (l?.type === 10 && /(^|\n)-# <t:\d+:D> at <t:\d+:t>$/.test(l.content)) inner[k] = { ...l, content: l.content.replace(/-# (<t:\d+:D> at <t:\d+:t>)$/, `-# ${line} \u00B7 $1`) };
      else if (room) inner.push({ type: 14, divider: true, spacing: 1 }, { type: 10, content: `-# ${line}` });
    }
    return { ...b, components: inner.length ? inner : [{ type: 10, content: line }] };
  });
}
async function uploadLogo() {
  if (!botToken()) return;
  // The bot's own profile picture, once. Changing it yourself later is kept.
  if (!await getSetting("logo_avatar95")) {
    const r = await discordSend("PATCH", "/users/@me", { avatar: AVATAR_PNG });
    if (r.ok || r.status === 400) await setSetting("logo_avatar95", "1"); else console.error("bot picture", r.status, r.data?.message);
  }
  if (logoTag) return;
  const app = Buffer.from(botToken().split(".")[0], "base64").toString();
  if (!/^\d{17,20}$/.test(app)) return;
  const have = await discordGet(`/applications/${app}/emojis`);
  if (have.status !== 200) return;
  let id = (have.data?.items || []).find((e) => e.name === "seershop_logo")?.id;
  if (!id) { const r = await discordSend("POST", `/applications/${app}/emojis`, { name: "seershop_logo", image: LOGO_PNG }); if (r.ok) id = r.data?.id; else console.error("logo emoji", r.status, r.data?.message); }
  if (id) { await setSetting("logo_emoji95", String(id)); logoTag = `<:seershop_logo:${id}>`; }
}
// Classic embeds (very long messages, and keys sent as a file): the logo and shop name only at the bottom of the last one.
var bareShop = (t) => noBrand("-# " + String(t || "").split("\n").join("\n-# ")).replace(/^-# ?/gm, "").trim();
function oneBrand(embeds) {
  return embeds.map((e, k) => {
    const { author, footer, ...rest } = e, note = bareShop(footer?.text), who = bareShop(author?.name), last = k === embeds.length - 1;
    if (isLogoPic(rest.thumbnail?.url)) delete rest.thumbnail;
    if (rest.description) rest.description = noBrand(rest.description) || "\u200b";
    return { ...rest, ...who ? { author: { ...author, ...isLogoPic(author.icon_url) ? { icon_url: void 0 } : {} } } : {}, ...last ? { footer: { text: [note, SHOP_NAME].filter(Boolean).join(" \u00B7 "), icon_url: shopIcon() } } : note ? { footer: { text: note } } : {} };
  });
}
// An older classic post that still has both.
var twiceClassic = (m) => !((m.flags || 0) & COMPONENTS_V2) && (m.embeds || []).length > 0 && m.embeds.reduce((n, e) => n + (/^seer ?shop$/i.test(e.author?.name || "") ? 1 : 0) + (isLogoPic(e.footer?.icon_url) || /seer ?shop/i.test(e.footer?.text || "") ? 1 : 0), 0) > 1;
function brandEmbed(e) {
  if (!e || typeof e !== "object") return e;
  const out = { color: BRAND_COLOR, ...e };
  if (!out.author) out.author = { name: SHOP_NAME, icon_url: shopIcon() };
  if (!out.footer) out.footer = { text: SHOP_NAME, icon_url: shopIcon() };
  else if (out.footer.text && !out.footer.icon_url) out.footer = { ...out.footer, icon_url: shopIcon() };
  if (!out.timestamp) out.timestamp = (/* @__PURE__ */ new Date()).toISOString();
  return out;
}
// Components V2 boxes: buttons and menus move out of the box and sit under it.
function liftRows(d) {
  if (!Array.isArray(d.components) || !d.components.some((c) => c && c.type === 17)) return d;
  const top = [];
  for (const c of d.components) {
    if (!c || c.type !== 17) { top.push(c); continue; }
    // The products panel keeps its menus and buttons inside the box.
    if (c.keep) { const { keep, ...box } = c; top.push(box); continue; }
    const inner = (c.components || []).filter((x) => x.type !== 1), rows = (c.components || []).filter((x) => x.type === 1);
    while (inner.length && inner[inner.length - 1].type === 14) inner.pop();
    for (let k = inner.length - 1; k > 0; k--) if (inner[k].type === 14 && inner[k - 1].type === 14) inner.splice(k, 1);
    top.push({ ...c, components: inner.length ? inner : [{ type: 10, content: "\u200b" }] }, ...rows);
  }
  return { ...d, components: top };
}
function styleMsg(d, opt = {}) {
  const out = styleBase(d, opt);
  return out && typeof out === "object" && !Array.isArray(out) && (out.flags & COMPONENTS_V2) && !d.keepText ? { ...out, components: brandBoxes(out.components) } : out;
}
function styleBase(d, opt = {}) {
  if (!d || typeof d !== "object" || Array.isArray(d)) return d;
  if (d.keepText) { const { keepText, ...rest } = d; return rest; }
  if ((d.flags & COMPONENTS_V2) || (Array.isArray(d.components) && d.components.some((c) => c && [9, 10, 12, 14, 17].includes(c.type)))) return liftRows(d);
  const out = { ...d };
  let embeds = Array.isArray(out.embeds) ? out.embeds.slice() : null;
  if (typeof out.content === "string" && out.content.trim()) {
    const m = out.content.match(/^((?:\s*(?:<@[!&]?\d+>|@everyone))+)\s*/);
    const pings = m ? m[1].trim().replace(/\s+/g, " ") : "";
    const rest = out.content.slice(m ? m[0].length : 0).trim();
    if (rest) {
      // Text beside an embed that already says it is dropped; otherwise it becomes the embed's text.
      if (embeds && embeds.length) { if (!embeds[0].description) embeds[0] = { ...embeds[0], description: rest.slice(0, 4e3) }; }
      else embeds = [{ description: rest.slice(0, 4e3) }];
    }
    out.content = pings;
  }
  // Titles show big: a Discord header at the top of the text (# on posts, ## on private replies). Titles with a link stay as they are.
  if (embeds) out.embeds = embeds.slice(0, 10).map((e) => bigTitle(brandEmbed(e), (d.flags & 64) ? "## " : "# "));
  if (Array.isArray(out.components)) out.components = out.components.map(noEmojiComp);
  // Every bot message uses Discord's newer layout (a box with real solid dividers), unless it is too long for it.
  if (opt.v2 !== false && out.embeds && out.embeds.length && v2Fits(out)) return toLayoutV2(out);
  if (out.embeds) out.embeds = oneBrand(out.embeds.map((e) => e.description ? { ...e, description: e.description.replace(DIVIDER_LINES, EMBED_LINE) } : e));
  return out;
}
// The newer layout allows 4,000 characters of text per message and 40 parts; longer messages stay classic embeds.
function v2Fits(d) {
  const text = (d.content || "").length + d.embeds.reduce((n, e) => n + (e.description || "").length + (e.fields || []).reduce((m, f) => m + f.name.length + f.value.length + 6, 0) + (e.footer?.text || "").length + 10, 0);
  const parts = d.embeds.reduce((n, e) => n + 2 + ((e.description || "").match(DIVIDER_LINES) || []).length * 2 + (e.image ? 1 : 0) + (e.footer ? 2 : 0), 0) + (d.components || []).reduce((n, r) => n + 1 + (r.components || []).length, 0);
  return text <= 3750 && parts <= 38;
}
// "---" is a divider, and so is any typed line of dashes, underscores or line characters.
var DIVIDER_RE = /^[ \t]*(?:-{3,}|_{3,}|={3,}|[\u2500-\u2503\u2013\u2014\u2015\u2550\uFF3F]{3,})[ \t]*$/m, DIVIDER_LINES = new RegExp(DIVIDER_RE.source, "gm");
function toLayoutV2(d) {
  const { embeds, content, ...rest } = d;
  const priv = !!(rest.flags & 64);
  const top = [];
  if (content && content.trim()) top.push({ type: 10, content: content.trim() });
  for (const e of embeds) {
    // Short details read as "**Label:** value" lines; longer ones get their own block.
    const fl = e.fields || [], blocks = [];
    let run = [];
    for (const f of fl) {
      const v = String(f.value || "");
      if (f.inline && !v.includes("\n") && v.length <= 80) run.push(`**${f.name}:** ${v}`);
      else { if (run.length) blocks.push(run.join("\n")), run = []; blocks.push(`**${f.name}**\n${v}`); }
    }
    if (run.length) blocks.push(run.join("\n"));
    const head = [e.author?.name && e.author.name !== SHOP_NAME ? `-# ${e.author.name}` : "", e.title ? `# ${e.url ? `[${e.title}](${e.url})` : e.title}` : ""].filter(Boolean).join("\n");
    const body = [head, e.description || ""].filter(Boolean).join("\n");
    const parts = [body, ...blocks.length ? ["---", blocks.join("\n\n")] : []].join("\n").split(DIVIDER_LINES).map((x) => x.trim()).filter(Boolean);
    const inner = [];
    // Posts and DMs start with a small "logo seershop" line, so the text keeps the full width. Private replies stay compact.
    const pic = e.thumbnail?.url && !isLogoPic(e.thumbnail.url) ? e.thumbnail.url : "";
    parts.forEach((part, k) => {
      if (k) inner.push({ type: 14, divider: true, spacing: 1 });
      const text = part;
      if (k === 0 && pic) inner.push({ type: 9, components: [{ type: 10, content: text.slice(0, 4e3) }], accessory: { type: 11, media: { url: pic } } });
      else inner.push({ type: 10, content: text.slice(0, 4e3) });
    });
    if (e.image?.url) inner.push({ type: 12, items: [{ media: { url: e.image.url } }] });
    // Footer: the note (when there is one) above the date.
    const ts = e.timestamp ? Math.floor(Date.parse(e.timestamp) / 1e3) : 0;
    const note = e.footer?.text && e.footer.text !== SHOP_NAME ? e.footer.text : "";
    const foot = [note ? note.split("\n").filter(Boolean).map((x) => `-# ${x}`).join("\n") : "", !priv && ts ? `-# <t:${ts}:D> at <t:${ts}:t>` : ""].filter(Boolean).join("\n");
    if (foot) inner.push({ type: 14, divider: true, spacing: 1 }, { type: 10, content: foot });
    top.push({ type: 17, ...e.color != null ? { accent_color: e.color } : {}, components: inner.length ? inner : [{ type: 10, content: "\u200b" }] });
  }
  return { ...rest, flags: (rest.flags || 0) | COMPONENTS_V2, components: [...top, ...(rest.components || [])] };
}
function bigTitle(e, level) {
  if (!e || !e.title || e.url) return e;
  const { title, ...rest } = e;
  return { ...rest, description: `${level}${title}${e.description ? "\n" + e.description : ""}`.slice(0, 4096) };
}
// Buttons and menu options carry no emojis (status emojis live in ticket thread names and text only).
var EMOJI_RE = /<a?:\w+:\d+>\s*|(?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:\uFE0F|\u20E3|\u200D\p{Extended_Pictographic})*\uFE0F?\s*/gu;
function noEmojiComp(c) {
  if (!c || typeof c !== "object") return c;
  const out = { ...c };
  if (out.type === 2) {
    const label = typeof out.label === "string" ? out.label.replace(EMOJI_RE, "").trim() : "";
    if (label) { out.label = label; delete out.emoji; }
  }
  if (out.type === 3 && Array.isArray(out.options)) out.options = out.options.map((o) => { const { emoji, ...rest } = o; const label = String(rest.label || "").replace(EMOJI_RE, "").trim(); return { ...rest, label: label || rest.label }; });
  if (Array.isArray(out.components)) out.components = out.components.map(noEmojiComp);
  if (out.accessory) out.accessory = noEmojiComp(out.accessory);
  return out;
}
var MSG_PATH = /\/(messages(\/[^/]+)?|webhooks\/\d+\/[^/]+(\/messages\/[^/]+)?)$/;
async function discordSend(method, path, body, classic = false) {
  const raw = body;
  if (body && (method === "POST" || method === "PATCH") && MSG_PATH.test(path)) body = styleMsg(body, { v2: !classic });
  const wasV2 = !classic && body !== raw && body && (body.flags & COMPONENTS_V2) && !(raw.flags & COMPONENTS_V2);
  // An older message only switches to the newer layout if its old text and embeds are cleared in the same edit.
  if (method === "PATCH" && body && (body.flags & COMPONENTS_V2)) body = { ...body, content: null, embeds: [] };
  const token = botToken();
  if (!token) return { ok: false, status: 0, data: { message: "Bot token is not configured" } };
  try {
    const r = await fetch(DISCORD_API + path, {
      method,
      headers: { Authorization: `Bot ${token}`, ...body !== void 0 ? { "Content-Type": "application/json" } : {} },
      body: body !== void 0 ? JSON.stringify(body) : void 0,
      signal: AbortSignal.timeout(8e3)
    });
    let data = null;
    try {
      data = await r.json();
    } catch {
    }
    // Discord can refuse the newer layout (for example when editing an older message): send it the classic way instead.
    if (!r.ok && r.status === 400 && wasV2) return await discordSend(method, path, raw, true);
    return { ok: r.ok, status: r.status, data };
  } catch {
    return { ok: false, status: 0, data: { message: "Couldn't reach Discord" } };
  }
}
var stars = (n) => "\u2605".repeat(n) + "\u2606".repeat(5 - n);
async function vouchPanelMessage() {
  return {
    embeds: [
      {
        title: "Leave a vouch",
        color: BRAND_COLOR,
        description: [
          "Share how your order went.",
          "",
          "**1.**  Click **Leave a vouch**",
          "**2.**  In the form, enter your Transaction ID (like `K7QM-4X2P-9HTA`)",
          "**3.**  Choose your star rating and write a short review"
        ].join("\n"),
        fields: [
          {
            name: "Why vouch?",
            value: await tx("vouch_note")
          }
        ],
        footer: { text: "Your Transaction ID only verifies your purchase. It is never shown in the vouch." }
      }
    ],
    components: [
      {
        type: 1,
        components: [{ type: 2, style: 1, label: "Leave a vouch", custom_id: "vouch:open:0" }]
      }
    ]
  };
}

// server/public.ts
import { createPublicKey, verify } from "node:crypto";
import { eq as eq5 } from "./d1orm.mjs";

// server/catalog.ts
import { asc, eq, sql } from "./d1orm.mjs";

// server/optimization.ts
var OPTI_CATEGORY = "PC Optimization";
// PC Optimization work is tracked in Orders only: its records (kept for vouches and support) never count as sales or show in the log.
var optiLog = () => sql3`(${auditLogs.type} = 'DISPENSE' and ${auditLogs.item} like ${OPTI_CATEGORY + " / %"})`;
var salesOnly = () => and4(eq8(auditLogs.type, "DISPENSE"), sql3`${auditLogs.item} not like ${OPTI_CATEGORY + " / %"}`);
// From January 1, 2027: four packages. Their order, names and prices here are used by the website, checkout and Discord.
var OPTI_PACKAGES = [
  {
    "product": "Basic Optimization",
    "summary": "Manual system optimization, application installation and 3 days of seertweaks.",
    "tier": "Basic",
    "price": 800,
    "groups": [
      {
        "name": "Package",
        "items": [
          "Manual System Optimization",
          "Application Installation",
          "seertweaks (3-Day Access)",
          "Laptops & desktops"
        ]
      },
      {
        "name": "Manual optimization",
        "items": [
          "Remove Bloatware",
          "RAM Tweaks",
          "Registry Tweaks",
          "Services Tweaks",
          "Task Scheduler Optimization",
          "Device Manager Optimization",
          "Input Responsiveness",
          "Disable Telemetry & Data Collection",
          "Unparking CPU Cores",
          "CPU Affinity",
          "Power Plan Boost (Intel & AMD)",
          "Remove Unnecessary Apps"
        ]
      },
      {
        "name": "GPU tweaks",
        "items": [
          "NVIDIA Inspector Profile (NVIDIA only)",
          "Updated / Optimized NVIDIA Driver",
          "AMD Radeon tweaks (RX GPUs)"
        ]
      },
      {
        "name": "Optional add-ons",
        "items": [
          "Discord Optimization (less RAM)",
          "Steam Optimization (less RAM)",
          "Remove Xbox 360",
          "Remove Windows Defender (risky)",
          "Internet Optimization (slow internet only)",
          "GPU Tuning with MSI Afterburner (risky)"
        ]
      },
      {
        "name": "Warranty",
        "items": [
          "1-day warranty",
          "100% money-back while tweaks stay unchanged",
          "Rollback to your previous Windows 10/11 on claim"
        ]
      },
      {
        "name": "Not supported",
        "items": [
          "Cloud Sync",
          "Windows Update (disabled)",
          "Printers (some custom OS only)"
        ]
      }
    ]
  },
  {
    "product": "Regular Optimization",
    "summary": "Reformat with Playbook OS or a custom OS, 50+ Windows tweaks and 20+ BIOS tweaks.",
    "tier": "Regular",
    "price": 1000,
    "groups": [
      {
        "name": "Package",
        "items": [
          "Reformat with Playbook OS / Custom OS",
          "50+ Windows Tweaks",
          "20+ BIOS Tweaks",
          "Laptops & desktops"
        ]
      },
      {
        "name": "Manual optimization",
        "items": [
          "Remove Bloatware",
          "RAM Tweaks",
          "Registry Tweaks",
          "Services Tweaks",
          "Task Scheduler Optimization",
          "Device Manager Optimization",
          "Input Responsiveness",
          "Disable Telemetry & Data Collection",
          "Unparking CPU Cores",
          "CPU Affinity",
          "Power Plan Boost (Intel & AMD)",
          "Remove Unnecessary Apps"
        ]
      },
      {
        "name": "GPU tweaks",
        "items": [
          "NVIDIA Inspector Profile (NVIDIA only)",
          "Updated / Optimized NVIDIA Driver",
          "AMD Radeon tweaks (RX GPUs)"
        ]
      },
      {
        "name": "Optional add-ons",
        "items": [
          "Discord Optimization (less RAM)",
          "Steam Optimization (less RAM)",
          "Remove Xbox 360",
          "Remove Windows Defender (risky)",
          "Internet Optimization (slow internet only)",
          "GPU Tuning with MSI Afterburner (risky)"
        ]
      },
      {
        "name": "Warranty",
        "items": [
          "2-day warranty",
          "100% money-back while tweaks stay unchanged",
          "Rollback to your previous Windows 10/11 on claim"
        ]
      },
      {
        "name": "Not supported",
        "items": [
          "Cloud Sync",
          "Windows Update (disabled)",
          "Printers (some custom OS only)"
        ]
      }
    ]
  },
  {
    "product": "Advanced Optimization",
    "summary": "Reformat with Playbook OS or a custom OS, plus Windows and BIOS optimization.",
    "tier": "Advanced",
    "price": 1200,
    "groups": [
      {
        "name": "Package",
        "items": [
          "Reformat with Playbook OS / Custom OS",
          "Windows Optimization",
          "BIOS Optimization",
          "Laptops & desktops"
        ]
      },
      {
        "name": "Manual optimization",
        "items": [
          "Remove Bloatware",
          "RAM Tweaks",
          "Registry Tweaks",
          "Services Tweaks",
          "Task Scheduler Optimization",
          "Device Manager Optimization",
          "Input Responsiveness",
          "Disable Telemetry & Data Collection",
          "Unparking CPU Cores",
          "CPU Affinity",
          "Power Plan Boost (Intel & AMD)",
          "Remove Unnecessary Apps"
        ]
      },
      {
        "name": "GPU tweaks",
        "items": [
          "NVIDIA Inspector Profile (NVIDIA only)",
          "Updated / Optimized NVIDIA Driver",
          "AMD Radeon tweaks (RX GPUs)"
        ]
      },
      {
        "name": "Optional add-ons",
        "items": [
          "Discord Optimization (less RAM)",
          "Steam Optimization (less RAM)",
          "Remove Xbox 360",
          "Remove Windows Defender (risky)",
          "Internet Optimization (slow internet only)",
          "GPU Tuning with MSI Afterburner (risky)"
        ]
      },
      {
        "name": "Warranty",
        "items": [
          "3-day warranty",
          "100% money-back while tweaks stay unchanged",
          "Rollback to your previous Windows 10/11 on claim"
        ]
      },
      {
        "name": "Not supported",
        "items": [
          "Cloud Sync",
          "Windows Update (disabled)",
          "Printers (some custom OS only)"
        ]
      }
    ]
  },
  {
    "product": "Premium Optimization",
    "summary": "Reformat with Playbook OS or a custom OS, full system optimization and 7 days of seertweaks.",
    "tier": "Premium",
    "price": 1500,
    "groups": [
      {
        "name": "Package",
        "items": [
          "Reformat with Playbook OS / Custom OS",
          "Full System Optimization",
          "seertweaks (7-Day Access)",
          "Laptops & desktops"
        ]
      },
      {
        "name": "Manual optimization",
        "items": [
          "Remove Bloatware",
          "RAM Tweaks",
          "Registry Tweaks",
          "Services Tweaks",
          "Task Scheduler Optimization",
          "Device Manager Optimization",
          "Input Responsiveness",
          "Disable Telemetry & Data Collection",
          "Unparking CPU Cores",
          "CPU Affinity",
          "Power Plan Boost (Intel & AMD)",
          "Remove Unnecessary Apps"
        ]
      },
      {
        "name": "GPU tweaks",
        "items": [
          "NVIDIA Inspector Profile (NVIDIA only)",
          "Updated / Optimized NVIDIA Driver",
          "AMD Radeon tweaks (RX GPUs)"
        ]
      },
      {
        "name": "Optional add-ons",
        "items": [
          "Discord Optimization (less RAM)",
          "Steam Optimization (less RAM)",
          "Remove Xbox 360",
          "Remove Windows Defender (risky)",
          "Internet Optimization (slow internet only)",
          "GPU Tuning with MSI Afterburner (risky)"
        ]
      },
      {
        "name": "Warranty",
        "items": [
          "3-day warranty",
          "100% money-back while tweaks stay unchanged",
          "Rollback to your previous Windows 10/11 on claim"
        ]
      },
      {
        "name": "Not supported",
        "items": [
          "Cloud Sync",
          "Windows Update (disabled)",
          "Printers (some custom OS only)"
        ]
      }
    ]
  }
];

// server/catalog.ts
var STOCK_MODES = ["auto", "in", "out"];
// Bundle tiers have no keys of their own: they sell bundleQty keys at a time from the base tier
// (bundleOf) of the same product, so their stock is base keys / bundleQty.
var isBundle = (it) => !!it.bundleOf && Number(it.bundleQty) > 1;
function applyBundles(items) {
  const byName = new Map(items.map((it) => [it.category + "\0" + it.product + "\0" + it.tier, it]));
  for (const it of items) {
    if (!isBundle(it)) continue;
    const base = byName.get(it.category + "\0" + it.product + "\0" + it.bundleOf);
    it.baseAvailable = base && !isBundle(base) ? base.available : 0;
    it.available = Math.floor(it.baseAvailable / Number(it.bundleQty));
    // Every tier of a bundle group shows the one shared count (e.g. "150 in stock").
    it.shared = it.baseAvailable;
    if (base && !isBundle(base)) base.shared = base.available;
  }
  return items;
}
// Stock label, with the shared count for bundle groups ("150 in stock").
function stockLabel(mode, it, inStock) {
  const label = showLabel(mode, inStock, it.available, it.stockMode);
  if (it.shared == null || it.stockMode !== "auto" || !inStock) return label;
  return ["instock", "stock", "count", "restock"].includes(mode || "stock") ? `${it.shared} in stock` : label;
}
function tierInStock(mode, available) {
  if (mode === "in") return true;
  if (mode === "out") return false;
  return available > 0;
}
function parseFeatures(text3) {
  const groups = [];
  let cur = null;
  for (const raw of (text3 || "").split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("# ")) {
      cur = { name: line.slice(2).trim(), items: [] };
      groups.push(cur);
      continue;
    }
    if (!cur) groups.push(cur = { name: "", items: [] });
    cur.items.push(line);
  }
  return groups.filter((g) => g.items.length);
}
async function loadProducts() {
  const items = await db.select({
    id: catalogItems.id,
    category: catalogItems.category,
    product: catalogItems.product,
    tier: catalogItems.tier,
    price: catalogItems.price,
    hidden: catalogItems.hidden,
    stockMode: catalogItems.stockMode,
    discordStock: catalogItems.discordStock,
    webShow: catalogItems.webShow,
    discordShow: catalogItems.discordShow,
    bundleOf: catalogItems.bundleOf,
    bundleQty: catalogItems.bundleQty,
    available: sql`count(${stockKeys.id}) filter (where ${stockKeys.dispensedLogId} is null and ${stockKeys.dispensedAt} is null)`.mapWith(Number)
  }).from(catalogItems).leftJoin(stockKeys, eq(stockKeys.itemId, catalogItems.id)).groupBy(catalogItems.id).orderBy(asc(catalogItems.sort), asc(catalogItems.id));
  applyHolds(items, await heldUnits());
  applyBundles(items);
  const infos = await db.select().from(productInfo);
  const infoMap = new Map(infos.map((i) => [i.category + "\0" + i.product, i]));
  const products = /* @__PURE__ */ new Map();
  for (const it of items) {
    if (it.hidden) continue;
    const k = it.category + "\0" + it.product;
    let p = products.get(k);
    if (!p) {
      const info = infoMap.get(k);
      if (info?.hidden) continue;
      const groups = parseFeatures(info?.features || "");
      products.set(k, p = {
        id: it.id,
        category: it.category,
        product: it.product,
        summary: info?.summary || "",
        warranty: noVouchRule(info?.warranty),
        // Saved in the Vault (even if left empty on purpose), so the website mustn't fill in its built-in text.
        own: !!info,
        features: groups.flatMap((g) => g.items),
        groups,
        tiers: []
      });
    }
    const inStock = tierInStock(it.stockMode, it.available);
    p.tiers.push({
      id: it.id, tier: it.tier, price: it.price != null ? Number(it.price) : null, inStock,
      webBuy: inStock && !showBlocks(it.webShow),
      bundleOf: isBundle(it) ? it.bundleOf : null, bundleQty: isBundle(it) ? Number(it.bundleQty) : null,
      // Cart limits: keys on hand (shared by a bundle group). Null = no limit (Always in stock).
      stock: it.stockMode === "auto" ? (isBundle(it) ? it.baseAvailable : it.available) : null,
      size: isBundle(it) ? Number(it.bundleQty) : 1,
      group: isBundle(it) ? it.bundleOf : it.tier,
      showStock: it.discordShow !== "price", discordShow: it.discordShow,
      webStatus: stockLabel(it.webShow, it, inStock), discordStatus: stockLabel(it.discordShow, it, inStock)
    });
    // Exact counts are for the live stock channel only: not enumerable, so they never reach the website's data.
    Object.defineProperty(p.tiers[p.tiers.length - 1], "live", { value: { mode: it.stockMode, n: it.available, over: !!it.over }, enumerable: false });
  }
  const hidden = infos.filter((i) => i.hidden).map((i) => ({ category: i.category, product: i.product }));
  const hiddenKeys = new Set(hidden.map((h) => h.category + "\0" + h.product));
  for (const it of items) {
    const k = it.category + "\0" + it.product;
    if (!products.has(k) && !hiddenKeys.has(k)) {
      hiddenKeys.add(k);
      hidden.push({ category: it.category, product: it.product });
    }
  }
  return { products: groupByCategory([...products.values()], (p) => p.category), hidden };
}
var OWN_ORDER = "PC Optimization has to be a separate order. Remove it or the other items first.";
// PC Optimization customers write their own review, so these orders never ask for a vouch.
var isOpti = (item) => String(item || "").startsWith(OPTI_CATEGORY + " /");
// Days promised on the package itself ("2-day warranty"), used unless the Vault's Warranty page has its own rule for it.
function optiDays(prod) {
  const w = OPTI_PACKAGES.find((o) => o.product === prod)?.groups.find((g) => g.name === "Warranty");
  return Number((/(\d+)-day/.exec((w?.items || []).join(" ")) || [])[1]) || 0;
}
function optimizationProducts() {
  return OPTI_PACKAGES.map((o, i) => ({
    id: -(i + 1),
    category: OPTI_CATEGORY,
    product: o.product,
    summary: o.summary,
    warranty: (o.groups.find((g) => g.name === "Warranty")?.items || []).join("\n"),
    features: o.groups.flatMap((g) => g.items),
    groups: o.groups,
    tiers: [{ id: -(i + 1), tier: o.tier, price: o.price, inStock: true, showStock: true, discordShow: "avail", webStatus: "Available", discordStatus: "Available" }]
  }));
}
function groupByCategory(list, cat) {
  const order = /* @__PURE__ */ new Map();
  for (const x of list) if (!order.has(cat(x))) order.set(cat(x), order.size);
  return list.map((x, i) => ({ x, i })).sort((a, b) => order.get(cat(a.x)) - order.get(cat(b.x)) || a.i - b.i).map((r) => r.x);
}

// server/settings.ts
import { eq as eq2 } from "./d1orm.mjs";
import { AsyncLocalStorage } from "node:async_hooks";
var requestStore = new AsyncLocalStorage();
var CFG_KEYS = new Set(["checkout_enabled", "checkout_category_id", "checkout_staff_role_id", "checkout_welcome", "order_channel_id", "verify_channel_id", "verify_role_id", "vouch_channel_id", "vouch_role_customer", "vouch_role_optimized", "ticket_forms", ...["checkout", "inquiry", "concern", "giveaway", "warranty", "reseller", "partner"].flatMap((k) => [`ticket_channel_${k}`, `ticket_welcome_${k}`]),
  "panel_texts", "chat_channel_id", "staff_orders_channel_id", "mig_status96", "mig_ping97", "mig_status107", "mig_opti110", "mention_rule", "guard", "mod_alerts_channel_id", "trap_channel_id", "partner_role_id", "partner_badge_id", "staff_people", "stock_channel_id", "stock_role_id", "stock_sold", "restock_channel_id", "restock_role_id", "boost_panel_channel_id", "boost_channel_id", "reward_vouch", "reward_boost", "pay_info", "pay_hours", "dm_delivery", "dm_ticket", "report_channel_id", "report_hour", "remind_hours", "resellers", "blocklist", "warranty_cfg", "bot_texts", "logo_place", "lowstock_channel_id", "lowstock_threshold", "ticket_quiet_hours", "ticket_done_hours", "ticket_notes", "staff_thread", "mig_v90", "mig_boost_v72", "boost_check", "discord_invite", "staff_ids_cache", "tos_text", "role_buttons"]);
async function cfgAll() {
  const st = requestStore.getStore();
  if (!st) return null;
  return st.cfg ||= db.select().from(settings).where(inArray(settings.key, [...CFG_KEYS])).then((r) => new Map(r.map((x) => [x.key, x.value])), (e) => { st.cfg = null; throw e; });
}
async function getSetting(key) {
  if (CFG_KEYS.has(key)) { const m = await cfgAll(); if (m) return m.has(key) ? m.get(key) : null; }
  const [row] = await db.select().from(settings).where(eq2(settings.key, key)).limit(1);
  return row ? row.value : null;
}
async function setSetting(key, value) {
  await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: /* @__PURE__ */ new Date() } });
  const st = requestStore.getStore();
  if (st?.cfg && CFG_KEYS.has(key)) (await st.cfg).set(key, value);
}
var isId = (v) => !!v && /^\d{17,20}$/.test(v);
async function getVouchChannelId() {
  const v = await getSetting("vouch_channel_id");
  return isId(v) ? v : VOUCH_CHANNEL_ID;
}
async function setVouchChannelId(id) {
  await setSetting("vouch_channel_id", id);
}
async function getOrderChannelId() {
  const v = await getSetting("order_channel_id");
  return isId(v) ? v : null;
}
// Website settings the owner can change in the Vault (Discord tab).
var INVITE_RE = /^https:\/\/(discord\.gg|discord\.com\/invite)\/[A-Za-z0-9-]{2,40}$/;
async function getDiscordInvite() {
  const v = await getSetting("discord_invite");
  return v && INVITE_RE.test(v) ? v : null;
}
async function handleSiteSettings(req, me) {
  const b = await req.json().catch(() => ({}));
  let invite = typeof b.discordInvite === "string" ? b.discordInvite.trim() : "";
  if (invite && !/^https?:\/\//i.test(invite)) invite = "https://" + invite.replace(/^\/+/, "");
  invite = invite.replace(/^http:/i, "https:").replace(/\/+$/, "");
  if (invite && !INVITE_RE.test(invite)) throw new HttpError(400, "Paste a Discord invite link like https://discord.gg/abc123.");
  await setSetting("discord_invite", invite);
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Website settings", admin: me, note: invite ? `Discord invite set to ${invite}` : "Discord invite reset to the default" });
  return json({ ok: true, discordInvite: invite || null });
}

// server/discord-messages.ts
import { and, desc, eq as eq3, isNotNull } from "./d1orm.mjs";
var COMPONENTS_V2 = 1 << 15;
var EPHEMERAL = 64;
var BUTTON_STYLES = { primary: 1, secondary: 2, success: 3, danger: 4 };
var DEFAULT_PANEL = {
  title: "Products",
  intro: "Choose a product to see its details, or press **Order here** to buy. Only you can see what you open.",
  footer: "",
  color: "",
  perPage: 12,
  showCount: true,
  showRange: true,
  catPlaceholder: "Choose a category",
  allLabel: "All products",
  prodPlaceholder: "Choose a product to see its details",
  menuPrices: true,
  markSoldOut: true,
  soldOut: "Out of stock",
  empty: "No products are listed right now. Check back soon.",
  prevLabel: "Previous",
  nextLabel: "Next",
  pricesHeading: "Prices",
  showStock: true,
  inStockLabel: "In stock",
  showNoPrice: true,
  noPrice: "Ask staff",
  featuresHeading: "Features",
  orderText: "Press **Order here** to buy, or open a ticket in {channel}.",
  orderButton: true,
  orderLabel: "Order here",
  siteLabel: "Open website",
  backLabel: "Back to Products",
  shopButton: true,
  shopLabel: "View in shop",
  optiPlace: "top",
  exclude: []
};
// Wording the panel used to come with. A saved panel that still has it gets the new wording.
var OLD_PANEL = { intro: "Filter by category, then choose a product to view its prices and details privately.", catPlaceholder: "Filter by category", prodPlaceholder: "Choose a product \xB7 prices & details", pricesHeading: "Tiers & prices", orderText: "To order, open a ticket in {channel}." };
var productKey = (category, product) => `${category}
${product}`;
var s = (v, max) => (typeof v === "string" ? v.trim() : "").slice(0, max);
function cleanColor(v) {
  const c = s(v, 7);
  if (!c) return "";
  if (!/^#[0-9a-f]{6}$/i.test(c)) throw new HttpError(400, "Accent colour must look like #6fd3ff.");
  return c.toLowerCase();
}
function cleanUrl(v, field, required = false) {
  const u = s(v, 1e3);
  if (!u) {
    if (required) throw new HttpError(400, `${field} is required.`);
    return "";
  }
  try {
    const p = new URL(u);
    if (p.protocol !== "https:" && p.protocol !== "http:") throw 0;
  } catch {
    throw new HttpError(400, `${field} must be a full link starting with https://`);
  }
  return u;
}
function cleanCard(d) {
  d = d && typeof d === "object" ? d : {};
  const card = {
    title: s(d.title, 200),
    body: s(d.body, 3e3),
    footer: s(d.footer, 200),
    color: cleanColor(d.color),
    image: cleanUrl(d.image, "Image link"),
    thumbnail: cleanUrl(d.thumbnail, "Thumbnail link"),
    inside: d.inside === true,
    imageTop: d.imageTop === true,
    buttons: []
  };
  if (!card.title && !card.body) throw new HttpError(400, "Add a title or some text.");
  const buttons = Array.isArray(d.buttons) ? d.buttons : [];
  if (buttons.length > 5) throw new HttpError(400, "A message can have at most 5 buttons.");
  for (const [i, b] of buttons.entries()) {
    const label = s(b?.label, 80);
    if (!label) throw new HttpError(400, `Button ${i + 1} needs a label.`);
    const type = b?.type;
    if (type === "link") card.buttons.push({ type, label, url: cleanUrl(b.url, `Button ${i + 1} link`, true) });
    else if (type === "channel") {
      const channelId = s(b.channelId, 20);
      if (!/^\d{17,20}$/.test(channelId)) throw new HttpError(400, `Choose a channel for button ${i + 1}.`);
      card.buttons.push({ type, label, channelId });
    } else if (type === "vouch" || type === "products" || type === "boost") {
      const style = BUTTON_STYLES[b.style] ? b.style : "primary";
      card.buttons.push({ type, label, style });
    } else if (type === "ticket") {
      const style = BUTTON_STYLES[b.style] ? b.style : "primary";
      const kind = TICKET_KINDS[b.kind] || b.kind === "opti" ? b.kind : "inquiry";
      card.buttons.push({ type, label, style, kind });
    } else throw new HttpError(400, `Button ${i + 1} has an unknown action.`);
  }
  return card;
}
function cleanPanel(d) {
  d = d && typeof d === "object" ? d : {};
  const D = DEFAULT_PANEL;
  const t = (k, max) => { const v = s(d[k], max); return v && v !== OLD_PANEL[k] ? v : D[k]; };
  const on = (k) => typeof d[k] === "boolean" ? d[k] : D[k];
  const per = Math.floor(Number(d.perPage));
  const exclude = Array.isArray(d.exclude) ? [...new Set(d.exclude.filter((x) => typeof x === "string" && x.includes("\n")).map((x) => x.slice(0, 200)))].slice(0, 1e3) : [];
  return {
    title: t("title", 100),
    intro: t("intro", 400),
    footer: s(d.footer, 150),
    color: cleanColor(d.color),
    perPage: Number.isFinite(per) ? Math.min(25, Math.max(3, per)) : D.perPage,
    showCount: on("showCount"),
    showRange: on("showRange"),
    catPlaceholder: t("catPlaceholder", 150),
    allLabel: t("allLabel", 80),
    prodPlaceholder: t("prodPlaceholder", 150),
    menuPrices: on("menuPrices"),
    markSoldOut: on("markSoldOut"),
    soldOut: t("soldOut", 40),
    empty: t("empty", 300),
    prevLabel: t("prevLabel", 80),
    nextLabel: t("nextLabel", 80),
    pricesHeading: t("pricesHeading", 80),
    showStock: on("showStock"),
    inStockLabel: t("inStockLabel", 40),
    showNoPrice: on("showNoPrice"),
    noPrice: t("noPrice", 60),
    featuresHeading: t("featuresHeading", 80),
    orderText: t("orderText", 300),
    orderButton: on("orderButton"),
    orderLabel: t("orderLabel", 80),
    siteLabel: t("siteLabel", 80),
    backLabel: t("backLabel", 80),
    shopButton: on("shopButton"),
    shopLabel: t("shopLabel", 80),
    optiPlace: d.optiPlace === "bottom" ? "bottom" : "top",
    exclude
  };
}
function panelProducts(products, panel) {
  const opti = optimizationProducts();
  const all = panel.optiPlace === "bottom" ? [...products, ...opti] : [...opti, ...products];
  if (!panel.exclude.length) return all;
  const out = new Set(panel.exclude);
  return all.filter((p) => !out.has(productKey(p.category, p.product)));
}
var text2 = (content) => ({ type: 10, content });
var divider = (big = false) => ({ type: 14, divider: true, spacing: big ? 2 : 1 });
// Classic embeds can't draw a real line, so "---" becomes one unbroken heavy line of box characters.
var EMBED_LINE = "\u2501".repeat(22);
var accent = (c) => c ? { accent_color: parseInt(c.slice(1), 16) } : {};
var md = (v) => v.replace(/([\\*_~`|>#\[\]])/g, "\\$1");
var cut = (v, n) => v.length > n ? v.slice(0, n - 1) + "\u2026" : v;
var navId = (prefix, pid, page, cat) => {
  const id = `${prefix}:${pid}:${page}:${cat}`;
  return id.length <= 100 ? id : `${prefix}:${pid}:${page}:*`;
};
function parseNav(rest) {
  const k = rest.indexOf(":");
  if (k < 0) return { page: Number(rest) || 1, cat: "*" };
  return { page: Number(rest.slice(0, k)) || 1, cat: rest.slice(k + 1) || "*" };
}
function buildCard(card, guildId) {
  const parts = [card.title ? `## ${card.title}` : "", card.body].filter(Boolean).join("\n").split(/^\s*---\s*$/m).map((x) => x.trim()).filter(Boolean);
  const top = parts.shift() || "\u200B";
  const inner = [];
  if (card.thumbnail) {
    inner.push({ type: 9, components: [text2(top)], accessory: { type: 11, media: { url: card.thumbnail } } });
  } else inner.push(text2(top));
  for (const part of parts) inner.push(divider(), text2(part));
  if (card.image) { const pic = { type: 12, items: [{ media: { url: card.image } }] }; card.imageTop ? inner.unshift(pic) : inner.push(pic); }
  if (card.buttons.length) {
    inner.push({
      type: 1,
      components: card.buttons.map((b, i) => {
        if (b.type === "link") return { type: 2, style: 5, label: b.label, url: b.url };
        if (b.type === "channel")
          return { type: 2, style: 5, label: b.label, url: `https://discord.com/channels/${guildId || "@me"}/${b.channelId}` };
        const style = BUTTON_STYLES[b.style || "primary"] || 1;
        if (b.type === "vouch") return { type: 2, style, label: b.label, custom_id: `vouch:open:0:${i}` };
        if (b.type === "ticket") return { type: 2, style, label: b.label, custom_id: `tk:open:${b.kind}:${i}` };
        if (b.type === "boost") return { type: 2, style, label: b.label, custom_id: `boost:claim:${i}` };
        return { type: 2, style, label: b.label, custom_id: `shop:browse:${i}` };
      })
    });
  }
  if (card.footer) inner.push(divider(), text2(`-# ${card.footer}`));
  return {
    flags: COMPONENTS_V2,
    allowed_mentions: { parse: [] },
    components: [{ type: 17, ...card.inside ? { keep: true } : {}, ...accent(card.color), components: inner }]
  };
}
function buildPanel(all, panel, cat = "*", page = 1, pid = 0) {
  const products = panelProducts(all, panel);
  const per = panel.perPage;
  const cats = [];
  for (const p of products) if (!cats.includes(p.category)) cats.push(p.category);
  if (cat !== "*" && !cats.includes(cat)) cat = "*";
  const list = cat === "*" ? products : products.filter((p) => p.category === cat);
  const pages = Math.max(1, Math.ceil(list.length / per));
  page = Math.min(pages, Math.max(1, Math.floor(page) || 1));
  const slice = list.slice((page - 1) * per, page * per);
  const from = list.length ? (page - 1) * per + 1 : 0;
  const to = (page - 1) * per + slice.length;
  const head = [`# ${panel.title}${panel.showCount && list.length ? ` (${list.length})` : ""}`];
  if (panel.intro) head.push(panel.intro);
  const inner = [text2(head.join("\n"))];
  if (cats.length > 1) {
    const options = [{ label: cut(`${panel.allLabel} (${products.length})`, 100), value: "*", default: cat === "*" }].concat(
      cats.slice(0, 24).map((c) => ({ label: cut(`${c} (${products.filter((p) => p.category === c).length})`, 100), value: c, default: c === cat }))
    );
    inner.push({ type: 1, components: [{ type: 3, custom_id: `shop:c:${pid}`, placeholder: panel.catPlaceholder, options }] });
  }
  inner.push(divider());
  const priceOf = (p) => {
    const n = p.tiers.map((t) => t.price).filter((x) => x != null);
    if (!n.length) return panel.showNoPrice ? panel.noPrice : "";
    const lo = Math.min(...n), hi = Math.max(...n);
    return lo === hi ? pesoShort(lo) : `${pesoShort(lo)} to ${pesoShort(hi)}`;
  };
  const isOut = (p) => { const shown = p.tiers.filter((t) => t.showStock !== false); return panel.markSoldOut && shown.length > 0 && shown.every((t) => !t.inStock); };
  if (!slice.length) inner.push(text2(panel.empty));
  else {
    // One section per category: the name on the left, then its price range, or that it's sold out.
    const groups = [];
    for (const p of slice) {
      if (!groups.length || groups[groups.length - 1].cat !== p.category) groups.push({ cat: p.category, lines: [] });
      const note = isOut(p) ? panel.soldOut : panel.menuPrices ? priceOf(p) : "";
      groups[groups.length - 1].lines.push(`**${md(p.product)}**${note ? ` \xB7 ${note}` : ""}`);
    }
    const blocks = groups.map((g) => `### ${md(g.cat)}\n${g.lines.join("\n")}`);
    if (blocks.length <= 9) blocks.forEach((b, k) => { if (k) inner.push(divider()); inner.push(text2(b)); });
    else inner.push(text2(blocks.join("\n")));
    inner.push(divider(), {
      type: 1,
      components: [{
        type: 3,
        custom_id: navId("shop:p", pid, page, cat),
        placeholder: panel.prodPlaceholder,
        options: slice.map((p) => ({ label: cut(p.product, 100), value: String(p.id), description: cut([p.category, isOut(p) ? panel.soldOut : panel.menuPrices ? priceOf(p) : ""].filter(Boolean).join(" \xB7 "), 100) }))
      }]
    });
  }
  const row = [];
  if (panel.orderButton && products.length) row.push({ type: 2, style: 3, label: panel.orderLabel, custom_id: "cart:open" });
  if (panel.shopButton) row.push({ type: 2, style: 5, label: panel.siteLabel, url: `${siteUrl()}/shop` });
  // Page buttons only when there is more than one page.
  if (pages > 1) row.push(
    { type: 2, style: 2, label: panel.prevLabel, custom_id: navId("shop:n", pid, page - 1, cat), disabled: page <= 1 },
    { type: 2, style: 2, label: panel.nextLabel, custom_id: navId("shop:n", pid, page + 1, cat), disabled: page >= pages }
  );
  if (row.length) inner.push({ type: 1, components: row });
  const foot = [pages > 1 ? `Page ${page} of ${pages}${panel.showRange ? ` \xB7 Showing ${from}\u2013${to} of ${list.length}` : ""}` : "", panel.footer].filter(Boolean).join(" \xB7 ");
  if (foot) inner.push(text2(`-# ${foot}`));
  return {
    flags: COMPONENTS_V2,
    allowed_mentions: { parse: [] },
    components: [{ type: 17, keep: true, ...accent(panel.color || "#6fd3ff"), components: inner }]
  };
}
function siteUrl() {
  return (Netlify.env.get("URL") || "https://www.seerlight.shop").replace(/\/+$/, "");
}
function tierLine(t, panel) {
  const parts = [`**${md(t.tier)}**`];
  if (t.price != null) parts.push(pesoShort(t.price));
  else if (panel.showNoPrice) parts.push(panel.noPrice);
  if (panel.showStock && t.showStock !== false) parts.push(t.discordShow && t.discordShow !== "stock" && t.discordStatus ? t.discordStatus : t.inStock ? panel.inStockLabel : panel.soldOut);
  return "\u2022 " + parts.join(" \xB7 ");
}
var FEATURE_BUDGET = 3e3;
function buildProductDetails(p, orderChannelId, panel, back = { page: 1, cat: "*" }, pid = 0, guildId = null) {
  const head = [`## ${md(p.product)}`, `-# ${md(p.category)}`];
  if (p.summary) head.push(p.summary);
  const inner = [text2(head.join("\n")), divider()];
  inner.push(text2(`**${panel.pricesHeading}**
` + p.tiers.map((t) => tierLine(t, panel)).join("\n")));
  if (p.groups.length) {
    let used = 0, left = 0;
    const blocks = [];
    for (const g of p.groups) {
      const lines = [];
      for (const f of g.items) {
        if (used + f.length + 4 > FEATURE_BUDGET) {
          left++;
          continue;
        }
        used += f.length + 4;
        lines.push(`\u2022 ${f}`);
      }
      if (lines.length) blocks.push(`**${g.name ? md(g.name) : panel.featuresHeading}**
${lines.join("\n")}`);
    }
    if (left) blocks.push(`-# \u2026and ${left} more in the shop.`);
    if (blocks.length) inner.push(divider(), text2(blocks.join("\n\n")));
  }
  if (p.warranty) inner.push(divider(), text2(`**Warranty**\n${cut(p.warranty, 900)}`));
  inner.push(divider());
  const channel = orderChannelId ? `<#${orderChannelId}>` : "our server";
  inner.push(text2(`-# ${panel.orderText.replaceAll("{channel}", channel)}`));
  const buttons = [{ type: 2, style: 2, label: panel.backLabel, custom_id: navId("shop:n", pid, back.page, back.cat) }];
  if (orderChannelId && guildId) buttons.push({ type: 2, style: 5, label: "Open a ticket", url: `https://discord.com/channels/${guildId}/${orderChannelId}` });
  if (panel.shopButton) {
    const url = p.id < 0 ? `${siteUrl()}/optimization` : `${siteUrl()}/shop?q=${encodeURIComponent(p.product)}`;
    buttons.push({ type: 2, style: 5, label: panel.shopLabel, url });
  }
  inner.push({ type: 1, components: buttons });
  return {
    flags: COMPONENTS_V2,
    allowed_mentions: { parse: [] },
    components: [{ type: 17, keep: true, ...accent(panel.color), components: inner }]
  };
}
// Product details as a classic embed: price tiers 3 per row, features in 2 columns (desktop).
// Phones always show embed fields in one column, so every part is kept short.
var BLANK = "\u200b";
function tierStock(t, panel) {
  if (!panel.showStock || t.showStock === false) return "";
  return t.discordShow && t.discordShow !== "stock" && t.discordStatus ? t.discordStatus : t.inStock ? panel.inStockLabel : panel.soldOut;
}
function padRow(fields, start) {
  const n = fields.length - start;
  for (let k = n % 3 ? 3 - n % 3 : 0; k > 0; k--) fields.push({ name: BLANK, value: BLANK, inline: true });
}
// The product view in Discord: one clean card (name, prices, each feature group in its own section,
// warranty, Buy buttons) with a Back button, so browsing always stays in the same message.
function buildProductView(p, orderChannelId, panel, guildId, checkoutOn, nav) {
  const inner = [], TEXT_MAX = 3400;
  let used = 0;
  const add = (t) => { used += t.length; inner.push(text2(t)); };
  add(`# ${md(p.product)}\n-# ${md(p.category)}${p.summary ? `\n${cut(p.summary, 500)}` : ""}`);
  inner.push(divider());
  const tiers = p.tiers.slice(0, 15).map((t) => {
    const price = t.price != null ? `**${pesoShort(t.price)}**` : panel.showNoPrice ? panel.noPrice : "—";
    const stock = tierStock(t, panel);
    const bun = t.bundleQty > 1 ? `\n-# ${t.bundleQty} \xD7 ${md(t.bundleOf)}${t.price != null ? ` \xB7 ${pesoShort(Math.round(t.price / t.bundleQty * 100) / 100)} each` : ""}` : "";
    return `**${md(t.tier)}** \xB7 ${price}${stock ? ` \xB7 ${stock}` : ""}${bun}`;
  });
  add(`### ${panel.pricesHeading}\n${tiers.join("\n")}`);
  const groups = p.groups.filter((g) => g.items.length);
  let more = 0;
  for (const g of groups) {
    const lines = [];
    for (const it of g.items) {
      const l = `- ${cut(it, 220)}`;
      if (used + lines.join("\n").length + l.length > TEXT_MAX - 400) { more++; continue; }
      lines.push(l);
    }
    if (!lines.length) continue;
    inner.push(divider());
    add(`### ${md(g.name || panel.featuresHeading)}\n${lines.join("\n")}`);
  }
  if (p.warranty || p.warrantyLine) {
    const lines = String(p.warranty || "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 4).map((x) => `- ${cut(x, 160)}`);
    for (const [t, w] of Object.entries(p.tierWarranty || {}).slice(0, 8)) lines.push(`- **${md(t)}**: ${w.none ? "no warranty" : cut(w.line || "", 120)}`);
    inner.push(divider());
    add(`### Warranty${p.warrantyLine ? `\n-# ${p.warrantyLine}` : ""}${lines.length ? "\n" + lines.join("\n") : ""}`);
  }
  inner.push(divider(true));
  const channel = orderChannelId ? `<#${orderChannelId}>` : "our server";
  add(`-# ${more ? `…and ${more} more feature${more === 1 ? "" : "s"} on the website. ` : ""}${panel.orderText.replaceAll("{channel}", channel)}`);
  const row = [];
  if (checkoutOn && p.tiers.some((t) => (t.webBuy ?? t.inStock) && t.price != null)) row.push({ type: 2, style: 3, label: "Order here", custom_id: `cart:p:${p.id}` });
  if (nav) row.push({ type: 2, style: 2, label: "Back to products", custom_id: navId("shop:n", nav.pid, nav.page, nav.cat) });
  if (orderChannelId && guildId) row.push({ type: 2, style: 5, label: "Open a ticket", url: `https://discord.com/channels/${guildId}/${orderChannelId}` });
  if (panel.shopButton) row.push({ type: 2, style: 5, label: panel.shopLabel, url: p.id < 0 ? `${siteUrl()}/optimization` : `${siteUrl()}/shop?q=${encodeURIComponent(p.product)}` });
  if (row.length) inner.push({ type: 1, components: row });
  return { components: [{ type: 17, keep: true, ...accent(panel.color || "#6fd3ff"), components: inner }], allowed_mentions: { parse: [] } };
}
function buildProductEmbed(p, orderChannelId, panel, guildId = null, checkoutOn = false) {
  const fields = [];
  const tiers = p.tiers.slice(0, 12);
  for (const t of tiers) {
    const price = t.price != null ? `**${pesoShort(t.price)}**` : panel.showNoPrice ? panel.noPrice : "\u2014";
    const stock = tierStock(t, panel);
    const bun = t.bundleQty > 1 ? `\n-# ${t.bundleQty} \xD7 ${md(t.bundleOf)}${t.price != null ? ` \xB7 ${pesoShort(Math.round(t.price / t.bundleQty * 100) / 100)} each` : ""}` : "";
    fields.push({ name: cut(t.tier, 100), value: (stock ? `${price}\n${stock}` : price) + bun, inline: true });
  }
  padRow(fields, 0);
  const groups = p.groups.filter((g) => g.items.length);
  const MAX_ITEMS = 6, line = (f) => `\u2022 ${cut(f, 300)}`;
  // A group with long features (sentences) is shown full width so its text isn't squeezed or cut.
  const wideGroup = (g) => g.items.some((x) => x.length > 40);
  let more = 0;
  if (groups.length === 1 && !wideGroup(groups[0])) {
    const all = groups[0].items, shown = all.slice(0, MAX_ITEMS * 2);
    more += all.length - shown.length;
    const half = Math.ceil(shown.length / 2);
    const start = fields.length;
    fields.push({ name: cut(groups[0].name || panel.featuresHeading, 100), value: shown.slice(0, half).map(line).join("\n") || BLANK, inline: true });
    if (shown.length > half) fields.push({ name: BLANK, value: shown.slice(half).map(line).join("\n"), inline: true });
    padRow(fields, start);
  } else if (groups.length) {
    // One column per group, three groups per row, so groups line up in a clean grid with space between rows.
    // Room left in Discord's 25 fields, keeping 2 for the warranty and the note at the end.
    if (fields.length) fields.push({ name: BLANK, value: BLANK, inline: false });
    const wides = groups.filter(wideGroup);
    let room = 23 - fields.length - Math.min(wides.length, 4), kept = [];
    for (const g of groups.filter((x) => !wideGroup(x))) {
      const need = 1 + (kept.length && kept.length % 3 === 0 ? 1 : 0) + 2;
      if (kept.length < 9 && room >= need) { kept.push(g); room -= need - 2; } else more += g.items.length;
    }
    kept.forEach((g, i) => {
      if (i && i % 3 === 0) fields.push({ name: BLANK, value: BLANK, inline: false });
      const shown = g.items.slice(0, MAX_ITEMS);
      more += g.items.length - shown.length;
      const start = fields.length;
      fields.push({ name: cut(g.name || panel.featuresHeading, 100), value: cut(shown.map(line).join("\n"), 1024) || BLANK, inline: true });
      if (i === kept.length - 1) padRow(fields, start - (i % 3));
    });
    wides.forEach((g, i) => {
      if (i >= 4) { more += g.items.length; return; }
      const shown = g.items.slice(0, MAX_ITEMS);
      more += g.items.length - shown.length;
      fields.push({ name: cut(g.name || panel.featuresHeading, 100), value: cut(shown.map(line).join("\n"), 1024), inline: false });
    });
  }
  if (p.warranty) {
    const lines = p.warranty.split("\n").map((x) => x.trim()).filter(Boolean);
    const shown = lines.slice(0, 3).map((x) => cut(x, 140));
    if (lines.length > 3) shown.push("\u2026full warranty on the website.");
    fields.push({ name: "Warranty", value: cut(shown.join("\n"), 600), inline: false });
  }
  const channel = orderChannelId ? `<#${orderChannelId}>` : "our server";
  const notes = [];
  if (more) notes.push(`\u2026and ${more} more feature${more === 1 ? "" : "s"} on the website.`);
  notes.push(panel.orderText.replaceAll("{channel}", channel));
  fields.push({ name: BLANK, value: cut(notes.join("\n"), 1000), inline: false });
  const embed = {
    title: cut(p.product, 250),
    description: cut([`**${p.category}**`, p.summary || ""].filter(Boolean).join("\n"), 1000),
    fields: fields.slice(0, 25)
  };
  if (panel.color) embed.color = parseInt(panel.color.slice(1), 16);
  // Buy now: one link per tier that can be bought, straight to website checkout with only that item.
  const rows = [];
  if (checkoutOn) {
    const buy = p.tiers.filter((t) => (t.webBuy ?? t.inStock) && t.price != null).slice(0, 15)
      .map((t) => ({ type: 2, style: 5, label: cut(`Buy ${t.tier} \xB7 ${pesoShort(t.price)}`, 80), url: buyUrl(p.category, p.product, t.tier) }));
    for (let i = 0; i < buy.length; i += 5) rows.push({ type: 1, components: buy.slice(i, i + 5) });
  }
  const buttons = [];
  if (orderChannelId && guildId) buttons.push({ type: 2, style: 5, label: "Open a ticket", url: `https://discord.com/channels/${guildId}/${orderChannelId}` });
  if (panel.shopButton) {
    const url = p.id < 0 ? `${siteUrl()}/optimization` : `${siteUrl()}/shop?q=${encodeURIComponent(p.product)}`;
    buttons.push({ type: 2, style: 5, label: panel.shopLabel, url });
  }
  if (buttons.length) rows.push({ type: 1, components: buttons });
  return { embeds: [embed], components: rows, allowed_mentions: { parse: [] } };
}
async function renderMessage(row) {
  if (row.kind === "products") {
    const { products } = await loadProducts();
    return buildPanel(products, cleanPanel(row.data), "*", 1, row.id);
  }
  return buildCard(cleanCard(row.data), row.guildId);
}
function discordError(r) {
  if (r.status === 403) return "The bot can't send messages in that channel. Check its permissions there.";
  if (r.status === 404) return "The bot can't see that channel.";
  if (r.status === 0) return "Couldn't reach Discord. Try again in a moment.";
  const errors = r.data?.errors ? " " + JSON.stringify(r.data.errors).slice(0, 300) : "";
  return (r.data?.message || "Discord rejected the message.") + errors;
}
async function publishMessage(row) {
  const payload = await renderMessage(row);
  if (row.messageId) {
    const r2 = await discordSend("PATCH", `/channels/${row.channelId}/messages/${row.messageId}`, payload);
    if (r2.ok) return row.messageId;
    if (r2.status !== 404) throw new HttpError(502, discordError(r2));
  }
  const r = await discordSend("POST", `/channels/${row.channelId}/messages`, payload);
  if (!r.ok || !r.data?.id) throw new HttpError(502, discordError(r));
  const id = String(r.data.id);
  await db.update(botMessages).set({ messageId: id, postedAt: /* @__PURE__ */ new Date() }).where(eq3(botMessages.id, row.id));
  return id;
}
async function repostMessage(row) {
  const payload = await renderMessage(row);
  const r = await discordSend("POST", `/channels/${row.channelId}/messages`, payload);
  if (!r.ok || !r.data?.id) throw new HttpError(502, discordError(r));
  const id = String(r.data.id);
  const swapped = await db.update(botMessages).set({ messageId: id, postedAt: /* @__PURE__ */ new Date() }).where(row.messageId ? and(eq3(botMessages.id, row.id), eq3(botMessages.messageId, row.messageId)) : eq3(botMessages.id, row.id)).returning({ id: botMessages.id });
  const stale = swapped.length ? row.messageId : id;
  if (stale) await discordSend("DELETE", `/channels/${row.channelId}/messages/${stale}`);
  return id;
}
async function restickAll() {
  const rows = await db.select({ channelId: botMessages.channelId }).from(botMessages).where(and(eq3(botMessages.sticky, true), isNotNull(botMessages.messageId)));
  // The boost and stock panels are already kept last in their channels. Another sticky there would push them back and forth forever.
  const own = new Set((await getMany(["boost_panel_channel_id", "stock_channel_id", "staff_orders_channel_id"]).then(Object.values)).filter(Boolean).map(String));
  const channels = [...new Set(rows.map((r) => r.channelId))].filter((c) => !own.has(String(c)));
  const results = await Promise.allSettled(channels.map((c) => restickChannel(c)));
  results.forEach((r, i) => { if (r.status === "rejected") console.error("sticky", channels[i], r.reason?.message || r.reason); });
}
async function restickChannel(channelId) {
  const [row] = await db.select().from(botMessages).where(and(eq3(botMessages.channelId, channelId), eq3(botMessages.sticky, true), isNotNull(botMessages.messageId))).limit(1);
  if (!row) return false;
  const latest = await discordSend("GET", `/channels/${channelId}/messages?limit=1`);
  if (!latest.ok || !Array.isArray(latest.data)) return false;
  if (latest.data[0]?.id === row.messageId) return false;
  await repostMessage(row);
  return true;
}
async function refreshProductsPanels() {
  try {
    const rows = await db.select().from(botMessages).where(and(eq3(botMessages.kind, "products"), isNotNull(botMessages.messageId)));
    if (!rows.length) return;
    const { products } = await loadProducts();
    await Promise.allSettled(rows.map((row) => discordSend("PATCH", `/channels/${row.channelId}/messages/${row.messageId}`, buildPanel(products, cleanPanel(row.data), "*", 1, row.id))));
  } catch (e) {
    console.error("products panel refresh", e);
  }
}
async function renameInPanels(from, to) {
  const rows = await db.select().from(botMessages).where(eq3(botMessages.kind, "products"));
  for (const row of rows) {
    const d = row.data || {};
    if (!Array.isArray(d.exclude) || !d.exclude.length) continue;
    let changed = false;
    const exclude = d.exclude.map((k) => {
      const [c, ...rest] = String(k).split("\n");
      const p = rest.join("\n");
      if (c !== from.category || from.product !== void 0 && p !== from.product) return k;
      changed = true;
      return productKey(to.category, from.product !== void 0 ? to.product : p);
    });
    if (changed) await db.update(botMessages).set({ data: { ...d, exclude } }).where(eq3(botMessages.id, row.id));
  }
}
async function panelFor(pid, messageId) {
  let row;
  if (pid > 0) [row] = await db.select().from(botMessages).where(and(eq3(botMessages.id, pid), eq3(botMessages.kind, "products"))).limit(1);
  if (!row && messageId) [row] = await db.select().from(botMessages).where(and(eq3(botMessages.messageId, messageId), eq3(botMessages.kind, "products"))).limit(1);
  if (!row) [row] = await db.select().from(botMessages).where(eq3(botMessages.kind, "products")).orderBy(desc(botMessages.updatedAt)).limit(1);
  return row ? { panel: cleanPanel(row.data), pid: row.id } : { panel: DEFAULT_PANEL, pid: 0 };
}
function parsePanelNav(rest) {
  const k = rest.indexOf(":");
  const pid = Number(k < 0 ? rest : rest.slice(0, k)) || 0;
  return { pid, ...k < 0 ? { page: 1, cat: "*" } : parseNav(rest.slice(k + 1)) };
}
async function handleShopInteraction(i) {
  const id = i.data?.custom_id || "";
  if (i.type !== 3 || !id.startsWith("shop:")) return null;
  const inPrivateCopy = ((i.message?.flags || 0) & EPHEMERAL) !== 0;
  const show = (payload) => inPrivateCopy ? Response.json({ type: 7, data: { components: payload.components, flags: COMPONENTS_V2, allowed_mentions: { parse: [] } } }) : Response.json({ type: 4, data: { ...payload, flags: COMPONENTS_V2 | EPHEMERAL } });
  let action = "list";
  let pid = 0, page = 1, cat = "*";
  if (id.startsWith("shop:c:")) {
    pid = Number(id.slice(7)) || 0;
    cat = String(i.data?.values?.[0] || "*");
  } else if (id.startsWith("shop:p:")) {
    action = "product";
    ({ pid, page, cat } = parsePanelNav(id.slice(7)));
  } else if (id.startsWith("shop:n:")) ({ pid, page, cat } = parsePanelNav(id.slice(7)));
  else if (id === "shop:cat") cat = String(i.data?.values?.[0] || "*");
  else if (id === "shop:prod") action = "product";
  else if (id.startsWith("shop:prod:")) {
    action = "product";
    ({ page, cat } = parseNav(id.slice(10)));
  } else if (id.startsWith("shop:pg:")) ({ page, cat } = parseNav(id.slice(8)));
  const [{ products }, found] = await Promise.all([loadProducts(), panelFor(pid, inPrivateCopy ? void 0 : i.message?.id)]);
  const { panel } = found;
  pid = found.pid;
  if (action === "product") {
    const pidValue = Number(i.data?.values?.[0]);
    let p = panelProducts(products, panel).find((x) => x.id === pidValue);
    if (p) {
      // Warranty shown as set in the Vault (hidden for this product or category = left out).
      const wcfg = await warrantySettings().catch(() => null);
      if (wcfg) { const w = warrantyFor(wcfg, p.category, p.product); p = { ...p, warranty: w.hide ? "" : p.warranty, warrantyLine: w.hide ? null : warrantyLine(w), tierWarranty: w.hide ? {} : tierWarranties(wcfg, p) }; }
      // In the private copy: replace what's there. From the public panel: one private message to browse in.
      return show(buildProductView(p, await getOrderChannelId(), panel, i.guild_id || null, await checkoutOpen(), { pid, page, cat }));
    }
  }
  return show(buildPanel(products, panel, cat, page, pid));
}

// server/checkout.ts
import { createHash } from "node:crypto";
import { and as and2, desc as desc2, eq as eq4, gt, isNull, lt, or, sql as sql2 } from "./d1orm.mjs";

// server/members.ts
var toMember = (m) => ({
  roles: Array.isArray(m.roles) ? m.roles.map(String) : [],
  id: String(m.user.id),
  username: String(m.user.username),
  display: String(m.nick || m.user.global_name || m.user.username),
  avatar: m.user.avatar ? `https://cdn.discordapp.com/avatars/${m.user.id}/${m.user.avatar}.png?size=64` : null
});
async function resolveCustomer(input, guildId) {
  const raw = input.trim();
  const idMatch = raw.match(/^<@!?(\d{17,20})>$/) || raw.match(/^(\d{17,20})$/);
  if (idMatch) {
    const r2 = await discordGet(`/guilds/${guildId}/members/${idMatch[1]}`);
    if (r2.status === 200 && r2.data?.user) return toMember(r2.data);
    if (r2.status === 404) throw new HttpError(400, "No member with that user ID is in the server.");
    throw new HttpError(400, "Couldn't look up that user in Discord.");
  }
  const name = raw.replace(/^@+/, "").replace(/#0$/, "").trim();
  if (!name) throw new HttpError(400, "Enter the customer's Discord username or user ID.");
  const r = await discordGet(`/guilds/${guildId}/members/search?query=${encodeURIComponent(name)}&limit=25`);
  if (r.status !== 200 || !Array.isArray(r.data))
    throw new HttpError(400, "Couldn't search server members. Paste the customer's Discord user ID instead.");
  const lc = name.toLowerCase();
  const byUsername = r.data.filter((m) => String(m.user?.username || "").toLowerCase() === lc);
  const byDisplay = r.data.filter((m) => [m.nick, m.user?.global_name].some((v) => typeof v === "string" && v.toLowerCase() === lc));
  const hits = byUsername.length ? byUsername : byDisplay;
  if (hits.length === 1) return toMember(hits[0]);
  if (hits.length > 1) throw new HttpError(400, `More than one member is called "${name}". Paste their Discord user ID instead.`);
  throw new HttpError(400, `No server member named "${name}". Check the spelling or paste their Discord user ID.`);
}

// server/checkout.ts
var MAX_LINES = 20;
var MAX_QTY = 50;
var ORDERS_PER_IP = 3;
var VIEW = 1n << 10n;
var MEMBER_ALLOW = 1n << 10n | 1n << 11n | 1n << 14n | 1n << 15n | 1n << 16n;
var BOT_ALLOW = MEMBER_ALLOW | 1n << 4n;
var MANAGE_CHANNELS = 1n << 4n;
var ADMINISTRATOR = 1n << 3n;
var round2 = (n) => Math.round(n * 100) / 100;
var pkey = (category, product) => `${category}
${product}`;
var isId2 = (v) => typeof v === "string" && /^\d{17,20}$/.test(v);
var DEFAULT_WELCOME = "Thanks for your order! A staff member will be with you shortly to arrange payment and delivery.";
async function getCheckoutSettings() {
  const [enabled, categoryId, staffRoleId, welcome] = await Promise.all([
    getSetting("checkout_enabled"),
    getSetting("checkout_category_id"),
    getSetting("checkout_staff_role_id"),
    getSetting("checkout_welcome")
  ]);
  return {
    enabled: enabled === "1",
    categoryId: isId2(categoryId) ? categoryId : null,
    staffRoleId: isId2(staffRoleId) ? staffRoleId : null,
    welcome: welcome || DEFAULT_WELCOME
  };
}
async function shopProducts() {
  const { products } = await loadProducts();
  return [...products, ...optimizationProducts()];
}
async function priceCart(raw) {
  if (!Array.isArray(raw) || !raw.length) throw new HttpError(400, "Your cart is empty.");
  if (raw.length > MAX_LINES) throw new HttpError(400, `Order at most ${MAX_LINES} different items at a time.`);
  const products = await shopProducts();
  const merged = /* @__PURE__ */ new Map();
  for (const r of raw) {
    const category = typeof r?.category === "string" ? r.category : "";
    const product = typeof r?.product === "string" ? r.product : "";
    const tier = typeof r?.tier === "string" ? r.tier : "";
    const qty = Math.floor(Number(r?.qty));
    if (!Number.isFinite(qty) || qty < 1 || qty > MAX_QTY) throw new HttpError(400, `Quantity must be between 1 and ${MAX_QTY}.`);
    const p = products.find((x) => x.category === category && x.product === product);
    const t = p?.tiers.find((x) => x.tier === tier);
    if (!p || !t) throw new HttpError(409, `${product || "An item"} ${tier ? `(${tier}) ` : ""}is no longer available. Remove it from your cart.`);
    if (t.price == null) throw new HttpError(409, `${product} (${tier}) has no fixed price. Ask in our Discord.`);
    if (!(t.webBuy ?? t.inStock)) throw new HttpError(409, `${product} (${tier}) is ${String(t.webStatus || "out of stock").toLowerCase()}. Remove it from your cart.`);
    const k = `${category}\0${product}\0${tier}`;
    const prev = merged.get(k);
    const q = Math.min(MAX_QTY, (prev?.qty || 0) + qty);
    merged.set(k, { category, product, tier, qty: q, unit: t.price, line: round2(t.price * q), discount: 0 });
  }
  const lines = [...merged.values()];
  if (lines.some((l) => l.category === OPTI_CATEGORY) && lines.some((l) => l.category !== OPTI_CATEGORY)) throw new HttpError(409, OWN_ORDER);
  checkStock(lines, products);
  volumePrice(lines, products);
  return lines;
}
// Nobody can order more than is in stock. Bundle groups share their keys: 2 × "10 Accounts" + 5 × "1 Account" needs 25.
function checkStock(lines, products) {
  const need = new Map();
  for (const l of lines) {
    const p = products.find((x) => x.category === l.category && x.product === l.product);
    const t = p?.tiers.find((x) => x.tier === l.tier);
    if (!t || t.stock == null) continue;
    const k = `${l.category}\0${l.product}\0${t.group}`;
    const g = need.get(k) || { units: 0, stock: t.stock, product: l.product, tier: t.group, grouped: false };
    g.units += l.qty * (t.size || 1);
    if (t.size > 1) g.grouped = true;
    need.set(k, g);
  }
  for (const g of need.values()) {
    if (g.units <= g.stock) continue;
    throw new HttpError(409, g.grouped
      ? `Only ${g.stock} of ${g.product} left (your cart needs ${g.units}). Lower the quantity.`
      : `Only ${g.stock} of ${g.product} (${g.tier}) left. Lower the quantity.`);
  }
}
// Bundle groups are priced on the total they add up to: 10 × "10 Accounts" = 100 accounts,
// so every line in the group gets the per-account price of the biggest bundle reached.
function volumePrice(lines, products) {
  const groups = new Map();
  for (const l of lines) {
    const p = products.find((x) => x.category === l.category && x.product === l.product);
    const t = p?.tiers.find((x) => x.tier === l.tier);
    if (!p || !t) continue;
    const baseName = t.bundleQty > 1 ? t.bundleOf : t.tier;
    if (!p.tiers.some((x) => x.bundleQty > 1 && x.bundleOf === baseName)) continue;
    l.size = t.bundleQty > 1 ? t.bundleQty : 1;
    const key = `${l.category}\0${l.product}\0${baseName}`;
    if (!groups.has(key)) groups.set(key, { p, baseName, lines: [] });
    groups.get(key).lines.push(l);
  }
  for (const { p, baseName, lines: gl } of groups.values()) {
    const units = gl.reduce((a, l) => a + l.qty * l.size, 0);
    const breaks = p.tiers.filter((x) => x.price != null && (x.tier === baseName || x.bundleOf === baseName))
      .map((x) => ({ size: x.bundleQty > 1 ? x.bundleQty : 1, each: x.price / (x.bundleQty > 1 ? x.bundleQty : 1) }))
      .filter((b) => b.size <= units);
    if (!breaks.length) continue;
    const each = Math.min(...breaks.map((b) => b.each));
    for (const l of gl) {
      const own = l.unit / l.size;
      if (each >= own - 1e-9) continue;
      l.unit = round2(each * l.size);
      l.line = round2(each * l.size * l.qty);
      l.bulk = `${units} total \xB7 ${pesoShort(round2(each))} each`;
    }
  }
  for (const l of lines) delete l.size;
}
var cleanCodeText = (v) => typeof v === "string" ? v.trim().toUpperCase().replace(/\s+/g, "") : "";
function codeProblem(c, now = /* @__PURE__ */ new Date()) {
  if (!c.active) return "This code isn't active.";
  if (c.startsAt && c.startsAt > now) return `This code starts on ${manilaTime(c.startsAt)}.`;
  if (c.expiresAt && c.expiresAt <= now) return "This code has expired.";
  if (c.maxUses != null && c.uses >= c.maxUses) return "This code has been fully used.";
  return null;
}
function codeLabel(c) {
  const v = Number(c.value);
  const parts = [c.kind === "percent" ? `${v}% off` : `${peso(v).replace(".00", "")} off`];
  if (c.kind === "percent" && c.maxDiscount != null) parts.push(`up to ${peso(Number(c.maxDiscount)).replace(".00", "")}`);
  if (c.minPurchase != null) parts.push(`min ${peso(Number(c.minPurchase)).replace(".00", "")}`);
  const ex = (Array.isArray(c.products) ? c.products : []).filter((a) => String(a).startsWith("!")).map((a) => { const [cat, pr] = a.slice(1).split("\n"); return pr === "*" ? cat : pr; });
  if (ex.length) parts.push(`not for ${ex.join(", ")}`);
  return parts.join(" \xB7 ");
}
// A code's "products" list can hold "Category\nProduct" (every tier), "Category\nProduct\nTier" (one tier)
// and "*\n*\nTier" (that tier name on every product, e.g. every "7 Days").
var tierName = (t) => String(t || "").trim().toLowerCase();
function codeCovers(allowed, l) {
  // "!Category\n*" or "!Category\nProduct" entries exclude; the rest (if any) is the list the code is limited to.
  const ex = [...allowed].filter((a) => a.startsWith("!"));
  for (const e of ex) { const [c, pr] = e.slice(1).split("\n"); if (c === l.category && (pr === "*" || pr === l.product)) return false; }
  if (ex.length) allowed = new Set([...allowed].filter((a) => !a.startsWith("!")));
  if (!allowed.size) return true;
  const k = pkey(l.category, l.product);
  if (allowed.has(k) || allowed.has(`${k}\n${l.tier}`)) return true;
  for (const a of allowed) if (a.startsWith("*\n*\n") && tierName(a.slice(4)) === tierName(l.tier)) return true;
  return false;
}
function applyCode(lines, c) {
  const allowed = new Set(Array.isArray(c.products) ? c.products : []);
  const eligible = lines.filter((l) => codeCovers(allowed, l));
  if (!eligible.length) return "This code doesn't apply to the products in your cart.";
  const base = round2(eligible.reduce((a, l) => a + l.line, 0));
  if (c.minPurchase != null && base < Number(c.minPurchase))
    return `Spend at least ${peso(Number(c.minPurchase))}${allowed.size ? " on the products this code covers" : ""} to use this code.`;
  let discount = c.kind === "percent" ? base * (Number(c.value) / 100) : Number(c.value);
  if (c.kind === "percent" && c.maxDiscount != null) discount = Math.min(discount, Number(c.maxDiscount));
  discount = round2(Math.min(discount, base));
  let left = discount;
  eligible.forEach((l, i) => {
    const share = i === eligible.length - 1 ? left : round2(discount * l.line / base);
    l.discount = round2(Math.min(share, l.line));
    left = round2(left - l.discount);
  });
  return discount;
}
async function findCode(text3) {
  if (!text3) return null;
  const [c] = await db.select().from(discountCodes).where(eq4(discountCodes.code, text3)).limit(1);
  return c || null;
}
// ---------- Resellers: approved members get their own price per tier at checkout ----------
// Settings "resellers": { on, roleId, users: [usernames or IDs], minQty, prices: { "Category\nProduct\nTier": price } }
var RESELLER_DEFAULT = { on: false, roleId: null, users: [], minQty: 1, prices: {} };
var resellerSettings = () => getJsonSetting("resellers", RESELLER_DEFAULT);
function isReseller(member, cfg) {
  if (!cfg.on || !member) return false;
  if (cfg.roleId && (member.roles || []).includes(cfg.roleId)) return true;
  const who = new Set((cfg.users || []).map((u) => String(u).trim().toLowerCase().replace(/^@+/, "")));
  return who.has(String(member.id)) || who.has(String(member.username).toLowerCase());
}
function applyReseller(lines, cfg) {
  let any = false;
  for (const l of lines) {
    const rp = Number(cfg.prices?.[`${l.category}\n${l.product}\n${l.tier}`]);
    if (!(rp > 0) || l.qty < (Number(cfg.minQty) || 1) || rp >= l.unit - 1e-9) continue;
    l.unit = round2(rp); l.line = round2(rp * l.qty); l.bulk = "Reseller price"; l.reseller = true; any = true;
  }
  return any;
}
// Who's checking out, looked up once a minute at most (the quote is asked for several times per checkout).
var memberCache = /* @__PURE__ */ new Map();
async function checkoutMember(name) {
  const k = String(name || "").trim().toLowerCase();
  if (!k) return null;
  const hit = memberCache.get(k);
  if (hit && Date.now() - hit.at < 6e4) return hit.m;
  let m = null;
  try { m = await resolveCustomer(k, await shopGuildId()); } catch {}
  memberCache.set(k, { at: Date.now(), m });
  if (memberCache.size > 2e3) memberCache.clear();
  return m;
}
async function buildQuote(items, codeText, member = null) {
  const lines = await priceCart(items);
  let reseller = false;
  if (member) { const rc = await resellerSettings(); if (isReseller(member, rc)) reseller = applyReseller(lines, rc) || true; }
  const subtotal = round2(lines.reduce((a, l) => a + l.line, 0));
  let discount = 0, code = null, codeError = null;
  if (codeText) {
    // One coupon per order: a list of codes is refused instead of guessing which one to use.
    const several = /[,;+&|/]/.test(codeText);
    code = several ? null : await findCode(codeText);
    if (several) codeError = "Only one coupon can be used per order. Enter one code.";
    else if (!code) codeError = "That code doesn't exist.";
    else {
      const problem = codeProblem(code);
      if (problem) codeError = problem;
      else {
        const r = applyCode(lines, code);
        if (typeof r === "string") codeError = r;
        else discount = r;
      }
    }
    if (codeError) {
      lines.forEach((l) => l.discount = 0);
      discount = 0;
    }
  }
  return { lines, subtotal, discount, total: round2(subtotal - discount), code: codeError ? null : code, codeError, reseller };
}
var quoteView = (q) => ({
  lines: q.lines.map(({ delivered, ...l }) => l),
  subtotal: q.subtotal,
  discount: q.discount,
  total: q.total,
  code: q.code ? { code: q.code.code, personal: !!q.code.userId, label: codeLabel(q.code), expiresAt: q.code.expiresAt ? q.code.expiresAt.toISOString() : null, usesLeft: q.code.maxUses != null ? Math.max(0, q.code.maxUses - q.code.uses) : null } : null,
  codeError: q.codeError,
  reseller: !!q.reseller
});

// ---------- "Continue with Discord" (customer login on the website) ----------
// Website forms that open tickets or orders use the Discord account the customer logged in with,
// so nobody can type someone else's username or ID and open things in their name.
// Turned on by adding DISCORD_CLIENT_SECRET in Netlify (Discord Developer Portal → OAuth2).
var WHO_COOKIE = "ss_who", STATE_COOKIE = "ss_oauth", WHO_DAYS = 30;
var oauthReady = () => !!(Netlify.env.get("DISCORD_CLIENT_SECRET") || "").trim();
var appIdCache = null;
async function oauthClientId() {
  const env = (Netlify.env.get("DISCORD_CLIENT_ID") || "").trim();
  if (env) return env;
  if (appIdCache) return appIdCache;
  const r = await discordGet("/oauth2/applications/@me");
  if (r.status !== 200 || !r.data?.id) throw new HttpError(503, "Discord login isn't available right now. Please try again in a minute.");
  return appIdCache = String(r.data.id);
}
// The domain the visitor is actually on (www or not), so the Discord redirect matches exactly
// and the login cookie lands on the same domain. DISCORD_REDIRECT_URI in Netlify overrides it.
function siteOrigin(req) {
  const forced = (Netlify.env.get("DISCORD_REDIRECT_URI") || "").trim();
  if (forced) { try { return new URL(forced).origin; } catch {} }
  const h = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  if (/^[a-z0-9.-]+(:\d+)?$/i.test(h)) return (/^(localhost|127\.)/.test(h) ? "http://" : "https://") + h.toLowerCase();
  return new URL(req.url).origin;
}
var b64u = (buf) => Buffer.from(buf).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
var unb64u = (t) => Buffer.from(String(t).replace(/-/g, "+").replace(/_/g, "/"), "base64");
var whoSig = (payload) => b64u(createHmac("sha256", secretFor("who")).update(payload).digest());
function readCookie(req, name) {
  const m = (req.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(name + "="));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : "";
}
function cookieLine(name, value, maxAge) {
  return `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}
// The logged-in customer, or null. The cookie is signed, so it can't be edited to become someone else.
function readWho(req) {
  const raw = readCookie(req, WHO_COOKIE);
  const dot = raw.lastIndexOf(".");
  if (dot < 1 || !botToken()) return null;
  const payload = raw.slice(0, dot), sig = raw.slice(dot + 1), want = whoSig(payload);
  if (sig.length !== want.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
  try {
    const w = JSON.parse(unb64u(payload).toString("utf8"));
    if (!w?.id || !(w.exp > Date.now())) return null;
    return w;
  } catch { return null; }
}
function safeNext(n) {
  n = typeof n === "string" ? n : "";
  return /^\/(?!\/)[\w\-./?=&#%]*$/.test(n) ? n.slice(0, 200) : "/";
}
async function handleAuthStart(req) {
  if (!oauthReady()) return Response.redirect(siteOrigin(req) + "/", 302);
  const url = new URL(req.url), state = randomBytes3(16).toString("hex"), next = safeNext(url.searchParams.get("next"));
  const q = new URLSearchParams({ client_id: await oauthClientId(), response_type: "code", scope: "identify", redirect_uri: siteOrigin(req) + "/api/auth/discord/callback", state, prompt: "none" });
  return new Response(null, { status: 302, headers: [["Location", "https://discord.com/oauth2/authorize?" + q], ["Set-Cookie", cookieLine(STATE_COOKIE, state + "|" + next, 600)], ["Cache-Control", "no-store"]] });
}
async function handleAuthCallback(req) {
  const url = new URL(req.url), origin = siteOrigin(req);
  const [state, next = "/"] = readCookie(req, STATE_COOKIE).split("|");
  const back = (to, extra = []) => new Response(null, { status: 302, headers: [["Location", origin + to], ["Set-Cookie", cookieLine(STATE_COOKIE, "", 0)], ["Cache-Control", "no-store"], ...extra] });
  const fail = (why) => back(safeNext(next).replace(/#.*$/, "") + (safeNext(next).includes("?") ? "&" : "?") + "login=" + why);
  if (url.searchParams.get("error")) return fail("cancelled");
  const code = url.searchParams.get("code") || "";
  if (!state || url.searchParams.get("state") !== state || !code) return fail("expired");
  try {
    const tok = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST", signal: AbortSignal.timeout(8e3),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: await oauthClientId(), client_secret: Netlify.env.get("DISCORD_CLIENT_SECRET").trim(), grant_type: "authorization_code", code, redirect_uri: origin + "/api/auth/discord/callback" })
    }).then((r) => r.json());
    if (!tok?.access_token) { console.error("oauth token", tok?.error || tok); return fail("failed"); }
    const me = await fetch(DISCORD_API + "/users/@me", { headers: { Authorization: `Bearer ${tok.access_token}` }, signal: AbortSignal.timeout(6e3) }).then((r) => r.json());
    if (!me?.id) return fail("failed");
    const who = { id: String(me.id), username: String(me.username || ""), display: String(me.global_name || me.username || ""), avatar: me.avatar ? `https://cdn.discordapp.com/avatars/${me.id}/${me.avatar}.png?size=64` : null, exp: Date.now() + WHO_DAYS * 864e5 };
    const payload = b64u(JSON.stringify(who));
    return back(safeNext(next), [["Set-Cookie", cookieLine(WHO_COOKIE, payload + "." + whoSig(payload), WHO_DAYS * 86400)]]);
  } catch (e) {
    console.error("oauth callback", e);
    return fail("failed");
  }
}
async function handleMe(req) {
  const w = oauthReady() ? readWho(req) : null;
  return new Response(JSON.stringify({ login: oauthReady(), user: w ? { username: w.username, display: w.display, avatar: w.avatar } : null }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
function handleAuthLogout() {
  return new Response(JSON.stringify({ ok: true }), { headers: [["Content-Type", "application/json"], ["Set-Cookie", cookieLine(WHO_COOKIE, "", 0)], ["Cache-Control", "no-store"]] });
}
// Who a website form is for: the logged-in Discord account when login is on, otherwise the typed username.
function needLogin(req) {
  if (oauthReady() && !readWho(req)) throw new HttpError(401, "Please continue with Discord first, so we know it's really you.");
}
async function formCustomer(req, typed, guildId) {
  if (oauthReady()) {
    const w = readWho(req);
    if (!w) throw new HttpError(401, "Please continue with Discord first, so we know it's really you.");
    try { return await resolveCustomer(w.id, await guildId); }
    catch { throw new HttpError(400, `Your Discord account (@${w.username}) isn't in our server yet. Join our Discord first, then try again.`); }
  }
  const name = str(typed, "Discord username", 40);
  try { return await resolveCustomer(name, await guildId); }
  catch { throw new HttpError(400, `We couldn't find "${name.replace(/^@+/, "")}" in our Discord server. Join the server first, and enter your username (not your display name).`); }
}

// Checkout step 2: confirm the buyer's Discord account before they place the order.
var memberHits = new Map();
async function handleCheckoutMember(req, context) {
  const b = await req.json().catch(() => ({}));
  const key = createHash("sha256").update("member:" + (context.ip || "unknown")).digest("hex");
  const now = Date.now(), list = (memberHits.get(key) || []).filter((t) => now - t < 10 * 6e4);
  if (list.length >= 20) throw new HttpError(429, "Too many lookups. Please wait a few minutes.");
  list.push(now); memberHits.set(key, list);
  if (memberHits.size > 5e3) memberHits.clear();
  needLogin(req);
  const member = await formCustomer(req, b.discord, shopGuildId());
  let codeError = null;
  const c = cleanCodeText(b.code);
  if (c) {
    const q = await buildQuote(b.items, c);
    if (q.code?.userId && q.code.userId !== member.id) codeError = `The code ${q.code.code} is a personal reward and only works for the Discord account it was given to.`;
  }
  await assertNotBlocked(member);
  const reseller = isReseller(member, await resellerSettings());
  return json({ username: member.username, display: member.display, avatar: member.avatar, codeError, reseller });
}
// FAQ "Ask a question": opens a private Inquiries ticket in Discord with the question in it.
var askHits = /* @__PURE__ */ new Map();
async function handleAsk(req, context) {
  const b = await req.json().catch(() => ({}));
  const key = createHash("sha256").update("ask:" + (context.ip || "unknown")).digest("hex");
  const now = Date.now(), list = (askHits.get(key) || []).filter((t) => now - t < 30 * 6e4);
  if (list.length >= 5) throw new HttpError(429, "You've sent a few questions already. Please wait a bit, or ask in our Discord.");
  needLogin(req);
  const subject = str(b.subject, "Subject", 120), question = str(b.question, "Question", 1500);
  if (question.length < 5) throw new HttpError(400, "Please write your question.");
  const member = await formCustomer(req, b.discord, shopGuildId());
  await assertNotBlocked(member);
  const [open] = await db.select({ id: tickets.id, threadId: tickets.threadId }).from(tickets).where(and4(eq8(tickets.userId, String(member.id)), eq8(tickets.kind, "inquiry"), eq8(tickets.status, "open"))).limit(1);
  const guild = await shopGuildId();
  if (open?.threadId) {
    // Already has an open question: add this one to it instead of opening another.
    await discordSend("POST", `/channels/${open.threadId}/messages`, { allowed_mentions: { parse: [] }, embeds: [ticketEmbed({ id: open.id, kind: "inquiry", subject, userId: String(member.id) }, question, "New question")] });
    list.push(now); askHits.set(key, list);
    return json({ ok: true, existing: true, url: `https://discord.com/channels/${guild}/${open.threadId}` });
  }
  const th = await openThreadTicket("inquiry", { id: String(member.id), username: String(member.username) }, subject, null);
  if (!th) throw new HttpError(503, "Questions aren't set up in Discord yet. Please ask in our Discord.");
  await discordSend("POST", `/channels/${th.threadId}/messages`, ticketOpenMessage(th.ticket, th.cfg, null, [{ name: "About", value: cut(subject, 200), inline: true }, { name: "Question", value: cut(question, 1024), inline: false }]));
  list.push(now); askHits.set(key, list);
  if (askHits.size > 5e3) askHits.clear();
  return json({ ok: true, url: `https://discord.com/channels/${guild}/${th.threadId}` });
}
async function handleQuote(req) {
  const b = await req.json().catch(() => ({}));
  const w = oauthReady() ? readWho(req) : null;
  const member = w ? await checkoutMember(w.id).catch(() => null) : !oauthReady() && typeof b.discord === "string" && b.discord.trim() ? await checkoutMember(b.discord) : null;
  return json(quoteView(await buildQuote(b.items, cleanCodeText(b.code), member)));
}
var botIdCache = null;
async function botUserId() {
  if (botIdCache) return botIdCache;
  const r = await discordGet("/users/@me");
  if (r.status !== 200 || !r.data?.id) throw new HttpError(503, "Ordering is unavailable right now. Please order in our Discord.");
  return botIdCache = String(r.data.id);
}
// The shop's Discord server: found through the vouch channel, or else the server the bot is in.
async function shopGuildId() {
  const r = await discordGet(`/channels/${await getVouchChannelId()}`);
  if (r.status === 200 && r.data?.guild_id) return String(r.data.guild_id);
  const g = await discordGet(`/users/@me/guilds`);
  if (g.status === 200 && Array.isArray(g.data) && g.data.length) return String(g.data[0].id);
  throw new HttpError(503, "Ordering is unavailable right now. Please order in our Discord.");
}
async function openTicket(opts) {
  const botId = await botUserId();
  const extra = [
    { id: opts.customerId, type: 1, allow: String(MEMBER_ALLOW), deny: "0" },
    { id: botId, type: 1, allow: String(BOT_ALLOW), deny: "0" }
  ];
  if (opts.settings.staffRoleId) extra.push({ id: opts.settings.staffRoleId, type: 0, allow: String(MEMBER_ALLOW), deny: "0" });
  const hideEveryone = { id: opts.guildId, type: 0, allow: "0", deny: String(VIEW) };
  let inherited = [];
  if (opts.settings.categoryId) {
    const cat = await discordGet(`/channels/${opts.settings.categoryId}`);
    if (cat.status === 200 && Array.isArray(cat.data?.permission_overwrites)) inherited = cat.data.permission_overwrites;
  }
  const mine = new Set(extra.map((o) => o.id));
  const full = inherited.filter((o) => !mine.has(String(o.id))).map((o) => {
    const ow = { id: String(o.id), type: Number(o.type), allow: String(o.allow || "0"), deny: String(o.deny || "0") };
    if (ow.id === opts.guildId) {
      ow.deny = String(BigInt(ow.deny) | VIEW);
      ow.allow = String(BigInt(ow.allow) & ~VIEW);
    }
    return ow;
  });
  if (!full.some((o) => o.id === opts.guildId)) full.push(hideEveryone);
  full.push(...extra);
  const name = `order-${opts.customerName.toLowerCase().replace(/[^a-z0-9_-]+/g, "").slice(0, 40) || "web"}-${opts.ref.slice(0, 4).toLowerCase()}`;
  const body = (overwrites) => ({
    name,
    type: 0,
    topic: `Website order ${opts.ref}`,
    ...opts.settings.categoryId ? { parent_id: opts.settings.categoryId } : {},
    permission_overwrites: overwrites
  });
  let r = await discordSend("POST", `/guilds/${opts.guildId}/channels`, body(full));
  if (!r.ok && r.status === 403 && inherited.length) r = await discordSend("POST", `/guilds/${opts.guildId}/channels`, body([hideEveryone, ...extra]));
  if (!r.ok || !r.data?.id) {
    console.error("checkout: ticket channel failed", r.status, r.data?.message);
    return null;
  }
  return String(r.data.id);
}
async function freshRef() {
  for (let i = 0; i < 5; i++) {
    const ref = newOrderCode().slice(0, 9);
    const [hit] = await db.select({ id: shopOrders.id }).from(shopOrders).where(eq4(shopOrders.ref, ref)).limit(1);
    if (!hit) return ref;
  }
  throw new HttpError(500, "Couldn't create an order number. Please try again.");
}
async function handlePlaceOrder(req, context) {
  const b = await req.json().catch(() => ({}));
  if (b.website) throw new HttpError(400, "Couldn't place the order.");
  const settings2 = await getCheckoutSettings();
  if (!settings2.enabled) throw new HttpError(503, "Website ordering is paused right now. Please order in our Discord.");
  needLogin(req);
  if (!oauthReady()) str(b.discord, "Discord username", 40);
  const note = str(b.note, "Note", 300, false);
  const tos = await getSetting("tos_text");
  if (tos && b.tos !== true) throw new HttpError(400, "Please read and accept the Terms of Service and warranty.");
  const ipHash = createHash("sha256").update("checkout:" + (context.ip || "unknown")).digest("hex");
  const [{ n }] = await db.select({ n: sql2`count(*)`.mapWith(Number) }).from(shopOrders).where(and2(eq4(shopOrders.ipHash, ipHash), gt(shopOrders.createdAt, new Date(Date.now() - 15 * 6e4))));
  if (n >= ORDERS_PER_IP) throw new HttpError(429, "You've placed several orders in a few minutes. Please wait a little, or continue in your open ticket.");
  await buildQuote(b.items, null); // checks the cart and stock before looking the member up
  const guildId = await shopGuildId();
  const member = await formCustomer(req, b.discord, guildId);
  await assertNotBlocked(member);
  const r = await placeOrder({ items: b.items, codeText: cleanCodeText(b.code), note, member, guildId, ipHash, settings: settings2 });
  if (b.ref) await referralNote(String(b.ref), member, r.id).catch((e) => console.error("referral note", e));
  return json({ ok: true, ref: r.ref, total: r.total, ticketUrl: r.ticketUrl });
}
// Creates an order and its private ticket. The website checkout and the Discord order panel both use this,
// so codes, stock, Orders and Sales work the same wherever the order was placed.
async function placeOrder({ items, codeText, note, payment, member, guildId, ipHash, settings: settings2, source, hereId, answers }) {
  const q = await buildQuote(items, codeText, member);
  if (q.codeError) throw new HttpError(409, q.codeError);
  if (q.code?.userId && q.code.userId !== member.id) throw new HttpError(409, `The code ${q.code.code} is a personal reward and only works for the Discord account it was given to.`);
  const booking = q.lines.some((l) => l.category === OPTI_CATEGORY), hours = booking || q.total <= 0 ? 0 : await payHours();
  const waiting = await openOrderOf(member.id, booking);
  if (waiting) throw new HttpError(409, `You already have an order that isn't paid yet (${waiting.ref}). Please finish it in your ticket first, or ask staff there to cancel it.`);
  // Boost codes only work while the member is boosting.
  if (q.code?.source === "boost" && !(member.boosting ?? !!(await memberNow(member.id))?.premium_since)) throw new HttpError(409, `The code ${q.code.code} only works while you're boosting the server.`);
  if (q.code) {
    const [used] = await db.update(discountCodes).set({ uses: sql2`${discountCodes.uses} + 1` }).where(and2(eq4(discountCodes.id, q.code.id), eq4(discountCodes.active, true), or(isNull(discountCodes.maxUses), lt(discountCodes.uses, discountCodes.maxUses)))).returning({ id: discountCodes.id });
    if (!used) throw new HttpError(409, "This code has just been fully used.");
  }
  const ref = await freshRef();
  // Save the order first, so it's in the Vault even if Discord is slow or the ticket step fails part-way.
  const [saved] = await db.insert(shopOrders).values({
    ref,
    discordName: "@" + member.username,
    discordUserId: member.id,
    note: [payment ? `Pays with ${payment}` : "", note, answers?.length ? answers.map(([a, b]) => `${a.replace(/[?:]\s*$/, "")}: ${b}`).join(", ") : ""].filter(Boolean).join(" \xB7 "),
    flow: { v: 1, stage: "new", pay: payment || null, note: note || "", hours, due: hours ? Date.now() + hours * 36e5 : 0, ...answers?.length ? { answers } : {}, source: source || "website" },
    items: q.lines,
    subtotal: q.subtotal.toFixed(2),
    discount: q.discount.toFixed(2),
    total: q.total.toFixed(2),
    discountCode: q.code?.code || null,
    ipHash
  }).returning({ id: shopOrders.id });
  const undoCode = async () => {
    if (q.code) await db.update(discountCodes).set({ uses: sql2`max(${discountCodes.uses} - 1, 0)` }).where(eq4(discountCodes.id, q.code.id));
    await db.delete(shopOrders).where(eq4(shopOrders.id, saved.id)).catch(() => {});
  };
  // A private thread in the checkout ticket channel when one is set; otherwise a ticket channel as before.
  let channelId = null, ticketId = null;
  try {
    const th = await openThreadTicket("checkout", member, booking ? `PC Optimization ${ref}` : `${source === "discord" ? "Discord" : "Website"} order ${ref}`, ref, hereId, { order: true, booking });
    if (th) { channelId = th.threadId; ticketId = th.ticket.id; }
  } catch (e) {
    await undoCode();
    throw e;
  }
  if (!channelId) channelId = await openTicket({ guildId, settings: settings2, customerId: member.id, customerName: member.username, ref }).catch(() => null);
  if (!channelId) {
    await undoCode();
    throw new HttpError(502, "We couldn't open your ticket in Discord. Please open a ticket in our Discord instead.");
  }
  const [order] = await db.update(shopOrders).set({ channelId, ticketId }).where(eq4(shopOrders.id, saved.id)).returning();
  // Two people taking the last key at the same moment: the later order is taken back.
  const units = (await loadProducts()).products, over = q.lines.some((l) => units.find((p) => p.category === l.category && p.product === l.product)?.tiers.some((t) => t.tier === l.tier && t.live.mode === "auto" && t.live.over));
  const posted = !over && await orderPlaced(order, { guildId, welcome: settings2.welcome && settings2.welcome !== DEFAULT_WELCOME ? settings2.welcome : "" });
  if (!posted) {
    await discordSend("DELETE", `/channels/${channelId}`);
    if (ticketId) await db.delete(tickets).where(eq4(tickets.id, ticketId));
    await undoCode();
    throw over ? new HttpError(409, "Someone just took the last one. Please choose another tier.") : new HttpError(502, "We couldn't post your order in Discord. Please open a ticket in our Discord instead.");
  }
  return { id: saved.id, ref, total: q.total, channelId, ticketId, dm: (await opsSettings()).dmTicket, ticketUrl: `https://discord.com/channels/${guildId}/${channelId}` };
}
async function handleTicketInteraction(i, context) {
  const id = i.data?.custom_id || "";
  if (i.type !== 3 || !id.startsWith("ticket:")) return null;
  const eph = (content, components = []) => Response.json({ type: 4, data: { content, flags: 64, components, allowed_mentions: { parse: [] } } });
  const perms = BigInt(i.member?.permissions || "0");
  const settings2 = await getCheckoutSettings();
  const roles = Array.isArray(i.member?.roles) ? i.member.roles : [];
  const staff = (perms & ADMINISTRATOR) !== 0n || (perms & MANAGE_CHANNELS) !== 0n || !!settings2.staffRoleId && roles.includes(settings2.staffRoleId);
  if (!staff) return eph("Only staff can close this ticket.");
  const ref = id.split(":")[2] || "";
  if (id.startsWith("ticket:close:"))
    return eph("Close and delete this ticket channel? The order stays in the Vault.", [
      { type: 1, components: [{ type: 2, style: 4, label: "Yes, close it", custom_id: `ticket:closeok:${ref}` }] }
    ]);
  if (id.startsWith("ticket:closeok:")) {
    const channelId = String(i.channel_id || i.channel?.id || "");
    context.waitUntil((async () => {
      await new Promise((r) => setTimeout(r, 1500));
      try {
        const transcript = await fetchMessages(channelId);
        const [o] = ref ? await db.select().from(shopOrders).where(eq4(shopOrders.ref, ref)).limit(1) : [];
        await db.insert(tickets).values({ kind: "checkout", threadId: null, parentId: null, userId: o?.discordUserId || "", userName: (o?.discordName || "customer").replace(/^@/, ""), subject: ref ? `Website order ${ref}` : "Ticket", orderRef: ref || null, status: "closed", transcript, closedAt: /* @__PURE__ */ new Date(), closedBy: String(i.member?.user?.username || "staff") });
      } catch (e) {
        console.error("transcript", e);
      }
      await discordSend("DELETE", `/channels/${channelId}`);
      if (ref) await db.update(shopOrders).set({ channelId: null }).where(and2(eq4(shopOrders.ref, ref), eq4(shopOrders.channelId, channelId)));
    })());
    return Response.json({ type: 4, data: { content: await tx("tk_closing"), allowed_mentions: { parse: [] } } });
  }
  return null;
}
var orderView = (o) => ({
  id: o.id,
  ref: o.ref,
  discordName: o.discordName,
  discordUserId: o.discordUserId,
  note: o.note,
  items: o.items,
  subtotal: Number(o.subtotal),
  discount: Number(o.discount),
  total: Number(o.total),
  discountCode: o.discountCode,
  status: o.status,
  refund: Number(o.refund || 0),
  flow: flowOf(o) ? { stage: o.flow.stage, label: STAGE_TEXT[o.flow.stage] || "", pay: o.flow.pay || "", due: o.flow.due ? manilaTime(new Date(o.flow.due)) : "", answers: o.flow.answers || [], when: o.flow.when || "", opti: optiOrder(o) } : null,
  channelId: o.channelId,
  ticketId: o.ticketId || null,
  time: manilaTime(o.createdAt)
});
var codeView = (c) => {
  const problem = codeProblem(c);
  return {
    id: c.id,
    code: c.code,
    kind: c.kind,
    value: Number(c.value),
    minPurchase: c.minPurchase != null ? Number(c.minPurchase) : null,
    maxDiscount: c.maxDiscount != null ? Number(c.maxDiscount) : null,
    products: c.products,
    startsAt: c.startsAt?.toISOString() || null,
    expiresAt: c.expiresAt?.toISOString() || null,
    startsText: c.startsAt ? manilaTime(c.startsAt) : null,
    expiresText: c.expiresAt ? manilaTime(c.expiresAt) : null,
    maxUses: c.maxUses,
    uses: c.uses,
    active: c.active,
    userId: c.userId || null,
    source: c.source || "manual",
    label: codeLabel(c),
    status: !c.active ? "off" : problem ? c.startsAt && c.startsAt > /* @__PURE__ */ new Date() ? "scheduled" : "ended" : "live",
    createdBy: c.createdBy,
    createdAt: manilaTime(c.createdAt)
  };
};
async function vaultCheckout() {
  const orders = await db.select().from(shopOrders).orderBy(desc2(shopOrders.id)).limit(300);
  const codes = await db.select().from(discountCodes).orderBy(desc2(discountCodes.id));
  const settings2 = await getCheckoutSettings();
  const products = (await shopProducts()).map((p) => ({ category: p.category, product: p.product, tiers: p.tiers.map((t) => t.tier) }));
  const guildId = await shopGuildId().catch(() => null);
  return json({ orders: orders.map(orderView), codes: codes.map(codeView), settings: settings2, products, guildId });
}
async function vaultCheckoutOptions() {
  const guildId = await shopGuildId();
  const [ch, ro] = await Promise.all([discordGet(`/guilds/${guildId}/channels`), discordGet(`/guilds/${guildId}/roles`)]);
  const categories = Array.isArray(ch.data) ? ch.data.filter((c) => c.type === 4).sort((a, b) => a.position - b.position).map((c) => ({ id: String(c.id), name: String(c.name) })) : [];
  const roles = Array.isArray(ro.data) ? ro.data.filter((r) => r.id !== guildId && !r.managed).sort((a, b) => b.position - a.position).map((r) => ({ id: String(r.id), name: String(r.name) })) : [];
  return json({ categories, roles });
}
async function saveCheckoutSettings(req, me) {
  const b = await req.json().catch(() => ({}));
  const categoryId = typeof b.categoryId === "string" ? b.categoryId.trim() : "";
  const staffRoleId = typeof b.staffRoleId === "string" ? b.staffRoleId.trim() : "";
  if (categoryId && !isId2(categoryId)) throw new HttpError(400, "Choose a ticket category.");
  if (staffRoleId && !isId2(staffRoleId)) throw new HttpError(400, "Choose a staff role.");
  if (categoryId) {
    const r = await discordGet(`/channels/${categoryId}`);
    if (r.status !== 200 || r.data?.type !== 4) throw new HttpError(400, "The bot can't see that category.");
  }
  const welcome = str(b.welcome, "Ticket message", 600, false);
  await setSetting("checkout_enabled", b.enabled ? "1" : "0");
  await setSetting("checkout_category_id", categoryId);
  await setSetting("checkout_staff_role_id", staffRoleId);
  await setSetting("checkout_welcome", welcome);
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Website checkout", admin: me, note: b.enabled ? "Checkout on, settings saved" : "Checkout paused, settings saved" });
  return json({ ok: true, settings: await getCheckoutSettings() });
}
var money = (v, field, required = false) => {
  if (v === null || v === void 0 || v === "") {
    if (required) throw new HttpError(400, `${field} is required.`);
    return null;
  }
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 1e7) throw new HttpError(400, `${field} must be a valid amount.`);
  return (Math.round(n * 100) / 100).toFixed(2);
};
var when = (v, field) => {
  if (!v) return null;
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) throw new HttpError(400, `${field} isn't a valid date.`);
  return d;
};
async function saveCode(req, me) {
  const b = await req.json().catch(() => ({}));
  const code = cleanCodeText(b.code);
  if (!/^[A-Z0-9_-]{3,24}$/.test(code)) throw new HttpError(400, "Codes are 3\u201324 letters, numbers, - or _.");
  const kind = b.kind === "amount" ? "amount" : "percent";
  const value = money(b.value, "Discount", true);
  if (Number(value) <= 0) throw new HttpError(400, "The discount must be more than 0.");
  if (kind === "percent" && Number(value) > 100) throw new HttpError(400, "A percent discount can be at most 100%.");
  const products = Array.isArray(b.products) ? [...new Set(b.products.filter((x) => typeof x === "string" && x.includes("\n")).map((x) => x.slice(0, 200)))].slice(0, 500) : [];
  const maxUsesN = b.maxUses === null || b.maxUses === void 0 || b.maxUses === "" ? null : Math.floor(Number(b.maxUses));
  if (maxUsesN !== null && (!Number.isFinite(maxUsesN) || maxUsesN < 1 || maxUsesN > 1e6)) throw new HttpError(400, "Usage limit must be 1 or more, or left empty.");
  const startsAt = when(b.startsAt, "Start");
  const expiresAt = when(b.expiresAt, "End");
  if (startsAt && expiresAt && expiresAt <= startsAt) throw new HttpError(400, "The end must be after the start.");
  const values = {
    code,
    kind,
    value,
    products,
    startsAt,
    expiresAt,
    maxUses: maxUsesN,
    active: b.active !== false,
    minPurchase: money(b.minPurchase, "Minimum purchase"),
    maxDiscount: kind === "percent" ? money(b.maxDiscount, "Discount cap") : null
  };
  const id = Number(b.id) || 0;
  const [clash] = await db.select({ id: discountCodes.id }).from(discountCodes).where(eq4(discountCodes.code, code)).limit(1);
  if (clash && clash.id !== id) throw new HttpError(409, `The code ${code} already exists.`);
  if (id) {
    const [old] = await db.select({ source: discountCodes.source }).from(discountCodes).where(eq4(discountCodes.id, id)).limit(1);
    if (old?.source === "vouch" || old?.source === "boost") values.maxUses = 1;
  }
  let row;
  if (id) {
    [row] = await db.update(discountCodes).set(values).where(eq4(discountCodes.id, id)).returning();
    if (!row) throw new HttpError(404, "That code no longer exists.");
  } else {
    [row] = await db.insert(discountCodes).values({ ...values, createdBy: me }).returning();
  }
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Discount code ${code}`, admin: me, note: `${id ? "Updated" : "Created"}: ${codeLabel(row)}` });
  return json({ ok: true, code: codeView(row) });
}
async function deleteCode(req, me) {
  const b = await req.json().catch(() => ({}));
  const [row] = await db.delete(discountCodes).where(eq4(discountCodes.id, Number(b.id) || 0)).returning();
  if (!row) throw new HttpError(404, "That code no longer exists.");
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Discount code ${row.code}`, admin: me, note: "Deleted" });
  return json({ ok: true });
}
async function updateShopOrder(req, me) {
  const b = await req.json().catch(() => ({}));
  const status = ["open", "completed", "cancelled", "refunded"].includes(b.status) ? b.status : null;
  if (!status) throw new HttpError(400, "Unknown order status.");
  const [prev] = await db.select().from(shopOrders).where(eq4(shopOrders.id, Number(b.id) || 0)).limit(1);
  if (flowOf(prev) && prev.status === "open" && status === "cancelled") { await orderCancel(prev.id, me, { close: false }); return json({ ok: true }); }
  if (flowOf(prev) && prev.status !== "open" && status === "open") throw new HttpError(409, "This order is finished, so it can't be opened again. Ask the customer to place a new one.");
  const [row] = await db.update(shopOrders).set({ status }).where(eq4(shopOrders.id, Number(b.id) || 0)).returning();
  if (!row) throw new HttpError(404, "That order no longer exists.");
  await syncOrderTicket(row.id, prev ? orderStatus(prev) : null).catch((e) => console.error("order ticket status", e));
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Website order ${row.ref}`, admin: me, note: `Marked ${status}` });
  if (status === "completed") await referralReward(row.id).catch((e) => console.error("referral", e));
  return json({ ok: true });
}
async function markLineDelivered(orderId, line, code) {
  const [o] = await db.select().from(shopOrders).where(eq4(shopOrders.id, orderId)).limit(1);
  if (!o || !Array.isArray(o.items) || !o.items[line]) return;
  const items = o.items.map((l, i) => i === line ? { ...l, delivered: true } : l);
  const done = items.every((l) => l.delivered);
  await db.update(shopOrders).set({ items, status: done ? "completed" : o.status }).where(eq4(shopOrders.id, orderId));
  await syncOrderTicket(orderId, orderStatus(o), code).catch((e) => console.error("order ticket status", e));
  if (done) await referralReward(orderId).catch((e) => console.error("referral", e));
}
async function checkoutOpen() {
  return (await getCheckoutSettings()).enabled;
}

// server/public.ts
// Which release is live: shown at /api/ping and in the Vault sidebar.
var SITE_VERSION = "v116";
// Shop data is shared from Netlify's edge for 3 seconds, so live updates reach visitors within seconds.
var PUBLIC_CACHE = {
  "Cache-Control": "public, max-age=0, must-revalidate",
  "Netlify-CDN-Cache-Control": "public, max-age=3, stale-while-revalidate=10"
};
// ---------- Category banners (one image per category, shown on the home page cards) ----------
// The Vault crops and resizes uploads to 1200 × 600 before sending them, so each is small.
var BANNER_MAX = 900 * 1024;
// How the category name sits on its banner.
var BANNER_LAYOUTS = ["bl", "c", "bc", "chip", "n"];
var bannerLayout = (b) => BANNER_LAYOUTS.includes(b.layout) ? b.layout : b.showName === false ? "n" : "c";
async function bannerIndex() {
  try { return JSON.parse(await getSetting("cat_banners") || "{}") || {}; } catch { return {}; }
}
// Index keys: "Category" for a category, "Category\nProduct" for a product.
var bannerKey = (cat, prod) => prod ? `${cat}\n${prod}` : cat;
// Index value: "imageVersion|layout|logoVersion|logoShown(1/0)". The logo part is optional.
var bannerParts = (raw) => { const [v, flag, lv, ls] = String(raw || "").split("|"); return { v, layout: BANNER_LAYOUTS.includes(flag) ? flag : "c", lv: lv || "", ls: ls !== "0" }; };
var bannerJoin = (p) => [p.v, p.layout, p.lv || "", p.lv ? p.ls ? "1" : "0" : ""].join("|").replace(/\|+$/, "");
async function bannerUrls() {
  const idx = await bannerIndex(), out = {};
  for (const [key, raw] of Object.entries(idx)) {
    const p = bannerParts(raw), q = `/api/banner?c=${encodeURIComponent(key)}`;
    out[key] = { url: `${q}&v=${p.v}`, name: p.layout !== "n", layout: p.layout, ...p.lv ? { logo: `${q}&logo=1&v=${p.lv}`, logoShow: p.ls } : {} };
  }
  return out;
}
async function moveBanner(from, to) {
  if (from === to) return;
  const idx = await bannerIndex();
  if (!idx[from]) return;
  await setSetting(`banner:${to}`, await getSetting(`banner:${from}`) || "");
  await setSetting(`banner:${from}`, "");
  await setSetting(`bannerlogo:${to}`, await getSetting(`bannerlogo:${from}`) || "");
  await setSetting(`bannerlogo:${from}`, "");
  idx[to] = idx[from]; delete idx[from];
  await setSetting("cat_banners", JSON.stringify(idx));
}
async function handleBannerSave(req, me) {
  const b = await req.json().catch(() => ({}));
  const cat = bannerKey(str(b.category, "Category", 60), b.product ? str(b.product, "Product", 80) : "");
  const idx = await bannerIndex();
  // Logo: a PNG/WebP (transparent kept), already trimmed and shrunk in the Vault. Shown or hidden with logoShow.
  let logo = null;
  if (typeof b.logo === "string") {
    const lm = b.logo.match(/^data:image\/(webp|png);base64,([A-Za-z0-9+/=]+)$/);
    if (!lm) throw new HttpError(400, "The logo must be a PNG or WebP image.");
    if (lm[2].length * 0.75 > 300 * 1024) throw new HttpError(400, "That logo is too big. Try a smaller one.");
    logo = { data: b.logo, v: createHash("sha256").update(lm[2]).digest("hex").slice(0, 10) };
  }
  const applyLogo = async (p) => {
    if (logo) { await setSetting(`bannerlogo:${cat}`, logo.data); p.lv = logo.v; }
    if (b.logoRemove) { await setSetting(`bannerlogo:${cat}`, ""); p.lv = ""; }
    if (typeof b.logoShow === "boolean") p.ls = b.logoShow;
    return p;
  };
  // Only the text layout or the logo changed (no new picture).
  if (b.image === void 0 && !b.remove && (typeof b.showName === "boolean" || b.layout || logo || b.logoRemove || typeof b.logoShow === "boolean")) {
    if (!idx[cat]) throw new HttpError(404, "Upload a banner first.");
    const p = bannerParts(idx[cat]);
    if (b.layout || typeof b.showName === "boolean") p.layout = bannerLayout(b);
    idx[cat] = bannerJoin(await applyLogo(p));
    await setSetting("cat_banners", JSON.stringify(idx));
    return json({ ok: true, banners: await bannerUrls() });
  }
  if (b.remove) {
    delete idx[cat];
    await setSetting("cat_banners", JSON.stringify(idx));
    await setSetting(`banner:${cat}`, "");
    await setSetting(`bannerlogo:${cat}`, "");
    await db.insert(auditLogs).values({ type: "CATALOG", item: cat.replace("\n", " / "), admin: me, note: "Banner removed" });
    return json({ ok: true, banners: await bannerUrls() });
  }
  const m = typeof b.image === "string" && b.image.match(/^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) throw new HttpError(400, "Choose a JPG, PNG or WebP image.");
  if (m[2].length * 0.75 > BANNER_MAX) throw new HttpError(400, "That image is too big. Try a smaller one.");
  const v = createHash("sha256").update(m[2]).digest("hex").slice(0, 10);
  await setSetting(`banner:${cat}`, b.image);
  const old = idx[cat] ? bannerParts(idx[cat]) : { lv: "", ls: true };
  idx[cat] = bannerJoin(await applyLogo({ v, layout: bannerLayout(b), lv: old.lv, ls: old.ls }));
  await setSetting("cat_banners", JSON.stringify(idx));
  await db.insert(auditLogs).values({ type: "CATALOG", item: cat.replace("\n", " / "), admin: me, note: "Banner updated" });
  return json({ ok: true, banners: await bannerUrls() });
}
async function handleBannerGet(req) {
  const u = new URL(req.url), cat = u.searchParams.get("c") || "";
  const data = cat ? await getSetting(`${u.searchParams.get("logo") ? "bannerlogo" : "banner"}:${cat}`) : "";
  const m = typeof data === "string" && data.match(/^data:(image\/(?:webp|jpeg|png));base64,(.+)$/);
  if (!m) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(Buffer.from(m[2], "base64"), {
    headers: { "Content-Type": m[1], "Cache-Control": u.searchParams.get("v") ? "public, max-age=31536000, immutable" : "public, max-age=300" }
  });
}
async function publicShop() {
  const { products, hidden } = await loadProducts();
  const all = [...products, ...optimizationProducts()];
  const wcfg = await warrantySettings();
  return json(
    {
      warrantyCheckout: wcfg.atCheckout !== false,
      warrantyNote: wcfg.note || "",
      products: all.map(({ id, ...p }) => { const wf = warrantyFor(wcfg, p.category, p.product), tw = wf.hide && wcfg.atCheckout === false ? {} : tierWarranties(wcfg, p); return { ...p, warranty: wf.hide ? "" : p.warranty, warrantyLine: wf.hide ? null : warrantyLine(wf), warrantyHidden: wf.hide || undefined, warrantyBase: wcfg.atCheckout === false ? undefined : { line: warrantyLine(wf), text: warrantyText(wcfg, p), none: wf.none || !wf.days }, tierWarranty: Object.keys(tw).length ? tw : undefined, tiers: p.tiers.map(({ id: _id, showStock: _s, discordShow: _d, discordStatus: _ds, webStatus, webBuy, ...t }) => ({ ...t, inStock: webBuy ?? t.inStock, status: webStatus })) }; }),
      hidden,
      checkout: await checkoutOpen(),
      discord: await getDiscordInvite(),
      tos: await getSetting("tos_text") || "",
      banners: await bannerUrls(),
      ...await siteExtras()
    },
    200,
    PUBLIC_CACHE
  );
}
var EPHEMERAL2 = 64;
var keyCache = null;
async function verifySignature(req, body) {
  const raw = (Netlify.env.get("DISCORD_PUBLIC_KEY") || "").trim();
  const sig = req.headers.get("x-signature-ed25519") || "";
  const ts = req.headers.get("x-signature-timestamp") || "";
  if (!raw || !/^[0-9a-f]{64}$/i.test(raw) || !/^[0-9a-f]{128}$/i.test(sig) || !ts) return false;
  try {
    if (!keyCache || keyCache.raw !== raw) keyCache = { raw, key: await crypto.subtle.importKey("raw", Buffer.from(raw, "hex"), { name: "Ed25519" }, false, ["verify"]) };
    return await crypto.subtle.verify({ name: "Ed25519" }, keyCache.key, Buffer.from(sig, "hex"), new TextEncoder().encode(ts + body));
  } catch {
    return false;
  }
}
var reply = (content, extra = {}) => Response.json({ type: 4, data: { content, flags: EPHEMERAL2, allowed_mentions: { parse: [] }, ...extra } });
var keyFromId = (part) => part && part !== "0" ? parseOrderRef(part) : null;
var keyToId = (k) => !k ? "0" : "code" in k ? k.code : String(k.id);
var RATING_WORDS = { 5: "Excellent", 4: "Good", 3: "Okay", 2: "Poor", 1: "Bad" };
function vouchModal(orderId, picked = 0) {
  const rows = [];
  if (orderId === "0") {
    rows.push({
      type: 18,
      label: "Transaction ID",
      description: "The 12-character code on your receipt.",
      component: { type: 4, custom_id: "receipt", style: 1, placeholder: "K7QM-4X2P-9HTA", min_length: 4, max_length: 20, required: true }
    });
  }
  rows.push({
    type: 18,
    label: "Rating",
    component: {
      type: 3,
      custom_id: "rating",
      placeholder: "Choose a star rating",
      min_values: 1,
      max_values: 1,
      required: true,
      options: [5, 4, 3, 2, 1].map((n) => ({
        label: `${stars(n)}  ${n} star${n === 1 ? "" : "s"}`,
        value: String(n),
        description: RATING_WORDS[n],
        default: n === picked
      }))
    }
  });
  rows.push({
    type: 18,
    label: "Your review",
    component: { type: 4, custom_id: "review", style: 2, placeholder: "How was the product and the service?", min_length: 3, max_length: 500, required: true }
  });
  return Response.json({ type: 9, data: { custom_id: `vouch:submit:0:${orderId}`, title: "Leave a vouch", components: rows } });
}
function modalValues(components) {
  const out = {};
  const walk = (c) => {
    if (!c || typeof c !== "object") return;
    if (typeof c.custom_id === "string" && typeof c.value === "string") out[c.custom_id] = c.value;
    if (typeof c.custom_id === "string" && Array.isArray(c.values) && c.values.length) out[c.custom_id] = String(c.values[0]);
    for (const k of ["components", "component"]) {
      const v = c[k];
      if (Array.isArray(v)) v.forEach(walk);
      else if (v) walk(v);
    }
  };
  (components || []).forEach(walk);
  return out;
}
async function checkOrder(key, userId) {
  const [o] = await db.select({ id: auditLogs.id, code: auditLogs.code, item: auditLogs.item, qty: auditLogs.qty, recipient: auditLogs.recipient, createdAt: auditLogs.createdAt, type: auditLogs.type, webOrderId: auditLogs.webOrderId, vouchId: vouches.id }).from(auditLogs).leftJoin(vouches, eq5(vouches.orderLogId, auditLogs.id)).where("code" in key ? eq5(auditLogs.code, key.code) : eq5(auditLogs.id, key.id)).limit(1);
  const shown = "code" in key ? key.code : "#" + String(key.id).padStart(5, "0");
  if (!o || o.type !== "DISPENSE")
    return { error: `There's no order with Transaction ID \`${shown}\`. Check the receipt in your ticket, or ask staff to look it up.` };
  const buyer = recipientId(o.recipient);
  if (buyer !== userId) return { error: "Only the customer who received this order can vouch for it." };
  if (isOpti(o.item)) return { error: await tx("opti_review") };
  if (o.vouchId != null) return { error: `You've already vouched for order \`${orderRef(o)}\`. Thank you!` };
  return { order: o };
}
function avatarUrl(user) {
  if (!user?.id) return null;
  if (user.avatar) return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`;
  const idx = Number((BigInt(user.id) >> 22n) % 6n);
  return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
}
async function editOriginal(appId, token, content, components = []) {
  try {
    await fetch(`${DISCORD_API}/webhooks/${appId}/${token}/messages/@original`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(styleMsg({ content, components, allowed_mentions: { parse: [] } })),
      signal: AbortSignal.timeout(8e3)
    });
  } catch {
  }
}
async function submitVouch(i, n, fromButton) {
  const user = i.member?.user || i.user;
  const values = modalValues(i.data?.components);
  const key = fromButton || parseOrderRef(values.receipt || "");
  const done = (msg2, components = []) => editOriginal(i.application_id, i.token, msg2, components);
  if (!key) return done("That Transaction ID doesn't look right. It's the 12-character code on your receipt, like `K7QM-4X2P-9HTA`.");
  if (!(n >= 1 && n <= 5)) n = Number(values.rating);
  if (!(n >= 1 && n <= 5)) return done("Please choose a star rating.");
  const review = (values.review || "").trim().slice(0, 500);
  const check = await checkOrder(key, String(user.id));
  if ("error" in check) return done(check.error);
  const order = check.order;
  const name = String(user.global_name || user.username);
  const avatar = avatarUrl(user);
  let row;
  try {
    [row] = await db.insert(vouches).values({ orderLogId: order.id, discordUserId: String(user.id), customerName: name, avatarUrl: avatar, stars: n, review, item: order.item }).returning();
  } catch {
    return done(`You've already vouched for order \`${orderRef(order)}\`. Thank you!`);
  }
  const vouchChannel = await getVouchChannelId();
  const msg = await discordSend("POST", `/channels/${vouchChannel}/messages`, {
    allowed_mentions: { parse: [] },
    embeds: [
      {
        // Review text first, then the rating and the customer side by side.
        // Discord shows the footer as "Verified purchase • Today at 15:50".
        title: "New Customer Review",
        color: BRAND_COLOR,
        description: review || "No written review.",
        fields: [
          { name: "Rating", value: stars(n), inline: true },
          { name: "Customer", value: `<@${user.id}>`, inline: true }
        ],
        footer: { text: "Verified purchase" },
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      }
    ]
  });
  if (!msg.ok) {
    await db.delete(vouches).where(eq5(vouches.id, row.id));
    return done("Sorry, the vouch couldn't be posted right now. Please try again in a minute or tell staff in your ticket.");
  }
  await db.update(vouches).set({ messageId: String(msg.data?.id || "") || null, channelId: vouchChannel }).where(eq5(vouches.id, row.id));
  await db.insert(auditLogs).values({ type: "CATALOG", item: order.item, admin: "Discord bot", recipient: `${name} (${user.id})`, note: `${n}-star vouch for ${orderRef(order)}` }).catch((e) => console.error("vouch log", e));
  await restickChannel(vouchChannel).catch((e) => console.error("sticky after vouch", e));
  const url = `https://discord.com/channels/${i.guild_id || "@me"}/${vouchChannel}/${msg.data?.id || ""}`;
  const gotRole = await giveVouchRole(i.guild_id, String(user.id), order.item).catch((e) => { console.error("vouch role", e); return false; });
  // Thank-you code: one per order (a website order with several deliveries counts once).
  let gift = "";
  try {
    const r = await issueReward("vouch", String(user.id), order.webOrderId ? `web:${order.webOrderId}` : `log:${order.id}`);
    if (r?.code) {
      gift = `\n\n**Your thank-you code:** \`${r.code.code}\`\n-# ${rewardText(r.code)}. One use, only with your Discord account. We also sent it to your DMs.`;
      await dmUser(String(user.id), { embeds: [{ title: "Thanks for your vouch", color: 3066993,
        description: `Here's your thank-you code for your next order.\n---\n**Code:** \`${r.code.code}\`\n**Reward:** ${rewardText(r.code)}`,
        footer: { text: "One use, only with your Discord account at checkout" } }] }).catch(() => false);
    }
  } catch (e) {
    console.error("vouch reward", e);
  }
  const { customer } = await vouchRoles().catch(() => ({}));
  const role = customer && gotRole ? `-# You now have the <@&${customer}> role, so you can join our exclusive giveaways.` : "";
  return done(
    `**Thanks for your ${n}-star vouch!** It's posted in <#${vouchChannel}>.
` + role + gift,
    msg.data?.id ? [{ type: 1, components: [{ type: 2, style: 5, label: "View your vouch", url }] }] : []
  );
}
// Discord gives 3 seconds to answer a button, command or form. If the work (often a slow first database
// call) takes longer than 2.3 s, we answer "thinking…" straight away and post the real answer when it's ready.
async function handleInteraction(req, context) {
  const body = await req.text();
  if (!(await verifySignature(req, body))) return new Response("invalid request signature", { status: 401 });
  const i = JSON.parse(body);
  if (i.type === 1) return Response.json({ type: 1 });
  const work = routeInteraction(i, context);
  let timer;
  const late = new Promise((r) => { timer = setTimeout(() => r("late"), 2300); });
  const first = await Promise.race([work.then((res) => ({ res }), (err) => ({ err })), late]);
  clearTimeout(timer);
  if (first !== "late") {
    if (!first.err) return await styleResponse(first.res, i);
    console.error("interaction", i.data?.name || i.data?.custom_id, first.err);
    return Response.json({ type: 4, data: { flags: 64, allowed_mentions: { parse: [] }, content: first.err instanceof HttpError ? first.err.message : "Something went wrong on our side. Please try again in a minute." } });
  }
  context.waitUntil((async () => {
    let data = { content: "Something went wrong. Please try again in a minute." };
    try {
      const res = await work.catch((e) => { console.error("late interaction", e); return Response.json({ type: 4, data: { content: e instanceof HttpError ? e.message : "Something went wrong on our side. Please try again in a minute." } }); });
      const out = await res.clone().json().catch(() => null);
      if (out?.type === 5) return; // the handler already answers by itself
      if (out?.type === 9) data = { content: "Please press the button again." };
      else if (out?.data) data = out.data;
      else data = { content: "Done." };
    } catch (e) { console.error("late interaction", e); }
    const { flags, ...rest } = styleMsg(data);
    await editOriginalData(i, { components: [], ...rest, ...flags & 32768 ? { flags: 32768 } : {} });
  })());
  return Response.json({ type: 5, data: { flags: 64 } });
}
async function styleResponse(res, i) {
  try {
    const out = await res.clone().json();
    // New replies use the newer layout. An update (type 7) follows the message it replaces: an older classic message stays classic.
    const v2 = out && (out.type === 4 || !!(out.data?.flags & COMPONENTS_V2) || !!(i?.message?.flags & COMPONENTS_V2));
    if (out && (out.type === 4 || out.type === 7) && out.data) return Response.json({ ...out, data: styleMsg(out.data, { v2 }) });
  } catch {}
  return res;
}
// ---------- Terms of Service post: read the terms, view the roles, then "I agree" gives the member role ----------
// A public button looks the same for everyone, so "I agree" checks per member: it only works once that member
// has pressed "Roles" (remembered as tos_seen:<user id>); before that it privately asks them to view the roles.
var VERIFY_DEFAULTS = { title: "Terms of Service", button: "I agree", text: "" };
async function verifySettings() {
  const [ch, role, title, text, button, msg, roles] = await Promise.all(["verify_channel_id", "verify_role_id", "verify_title", "verify_text", "verify_button", "verify_message_id", "verify_roles"].map((k) => getSetting(k)));
  let list = []; try { list = JSON.parse(roles || "[]"); } catch {}
  return { channelId: isId2(ch) ? ch : null, roleId: isId2(role) ? role : null, title: title || VERIFY_DEFAULTS.title, text: text || "", button: button || VERIFY_DEFAULTS.button, messageId: isId2(msg) ? msg : null,
    roles: (Array.isArray(list) ? list : []).filter((r) => r && isId2(r.roleId)).map((r) => ({ roleId: String(r.roleId), text: String(r.text || "") })) };
}
// Discord's newer layout holds about 3,700 characters, so long terms are split over several posts (at a divider or line). The last one has the buttons.
function tosParts(text) {
  const max = 3400, out = []; let cur = "", lines = 0;
  for (const raw of text.split("\n")) for (const line of raw.match(/[\s\S]{1,3000}/g) || [""]) {
    const div = DIVIDER_RE.test(line);
    if (cur && (cur.length + line.length + 1 > max || lines >= 14 || div && cur.length > max * .8)) { out.push(cur.trim()); cur = ""; lines = 0; if (div) continue; }
    cur += (cur ? "\n" : "") + line; if (div) lines++;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.length ? out : [text];
}
function verifyMessages(v, tosFallback) {
  const parts = tosParts((v.text || tosFallback || "Please read our terms, then view the roles to agree.").slice(0, 6e3));
  return parts.map((text, k) => {
    const last = k === parts.length - 1;
    return {
      embeds: [{ ...k ? {} : { title: v.title.slice(0, 256) }, description: text, color: BRAND_COLOR, ...last ? { footer: { text: `View the roles first, then press "${v.button}" to unlock the server` } } : {} }],
      components: last ? [{ type: 1, components: [
        { type: 2, style: 3, label: v.button.slice(0, 80), custom_id: "tos:agree" },
        { type: 2, style: 2, label: "Roles", custom_id: "tos:roles" }
      ] }] : [],
      allowed_mentions: { parse: [] }
    };
  });
}
function verifyRolesReply(v, done) {
  const lines = v.roles.map((r) => `**<@&${r.roleId}>**\n${cut(r.text, 200) || "\u200B"}`);
  return {
    embeds: [{ title: "Server roles", description: [`-# How you get each role`, "", ...lines.length ? lines : ["No roles listed yet."]].join("\n").slice(0, 4e3), color: BRAND_COLOR, footer: { text: done ? "You already agreed to the terms" : `Now press "${v.button}" on the terms to unlock the server` } }],
    flags: 64, allowed_mentions: { parse: [] }
  };
}
async function saveVerify(req, me) {
  const b = await req.json().catch(() => ({}));
  const channelId = String(b.channelId || "").trim(), roleId = String(b.roleId || "").trim();
  if (!isId2(channelId)) throw new HttpError(400, "Choose the TOS channel.");
  if (!isId2(roleId)) throw new HttpError(400, "Choose the member role to give.");
  const title = str(b.title, "Title", 256, false) || VERIFY_DEFAULTS.title;
  const text = str(b.text, "Terms text", 6e3, false);
  const button = str(b.button, "Button text", 80, false) || VERIFY_DEFAULTS.button;
  const roles = (Array.isArray(b.roles) ? b.roles : []).filter((r) => r && isId2(String(r.roleId || ""))).slice(0, 15).map((r) => ({ roleId: String(r.roleId), text: String(r.text || "").trim().slice(0, 200) }));
  if (!roles.length) throw new HttpError(400, "Add at least one role to the roles list, so members have something to view before agreeing.");
  const old = await verifySettings();
  const v = { channelId, roleId, title, text, button, roles };
  const msgs = verifyMessages(v, await getSetting("tos_text"));
  const extra = String(await getSetting("verify_extra") || "").split(",").filter(isId2), oldIds = old.messageId ? [...extra, old.messageId] : [];
  let ids = [];
  // Same number of posts in the same channel: edit them. Otherwise post fresh ones in order and remove the old.
  if (oldIds.length === msgs.length && old.channelId === channelId) {
    for (let k = 0; k < msgs.length; k++) { const r = await discordSend("PATCH", `/channels/${channelId}/messages/${oldIds[k]}`, msgs[k]); if (!r.ok) { ids = []; break; } ids.push(oldIds[k]); }
  }
  if (!ids.length) {
    for (const m of msgs) {
      const r = await discordSend("POST", `/channels/${channelId}/messages`, m);
      if (!r.ok) {
        for (const x of ids) await discordSend("DELETE", `/channels/${channelId}/messages/${x}`).catch(() => {});
        throw new HttpError(502, r.status === 403 ? "The bot can't post in that channel. Give it View Channel, Send Messages and Embed Links there." : "Discord didn't accept the TOS post. Try again.");
      }
      ids.push(String(r.data.id));
    }
    if (old.channelId) for (const x of oldIds) await discordSend("DELETE", `/channels/${old.channelId}/messages/${x}`).catch(() => {});
  }
  const messageId = ids[ids.length - 1];
  await setSetting("verify_extra", ids.slice(0, -1).join(","));
  for (const [k, val] of Object.entries({ verify_channel_id: channelId, verify_role_id: roleId, verify_title: title, verify_text: text, verify_button: button, verify_message_id: messageId, verify_roles: JSON.stringify(roles) })) await setSetting(k, val);
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Terms of Service post", admin: me, note: old.messageId ? "Updated" : "Posted" });
  return json({ ok: true, messageId, updated: !!(old.messageId && old.messageId === messageId) });
}
async function handleVerifyInteraction(i) {
  const id = i.type === 3 ? i.data?.custom_id : "";
  if (!["tos:roles", "tos:agree", "tos:locked"].includes(id)) return null;
  const eph = (content) => Response.json({ type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] } } });
  const user = i.member?.user;
  if (!user || !i.guild_id) return eph("Please press this inside the server.");
  const v = await verifySettings();
  if (!v.roleId) return eph("This isn't set up yet. Please tell a staff member.");
  const has = (i.member.roles || []).includes(v.roleId);
  const seenKey = `tos_seen:${user.id}`;
  if (id === "tos:roles" || id === "tos:locked") {
    if (!has) await setSetting(seenKey, String(Date.now()));
    return Response.json({ type: 4, data: verifyRolesReply(v, has) });
  }
  if (has) return eph(`You've already agreed, so you have <@&${v.roleId}> and can see the server.`);
  if (!await getSetting(seenKey)) return eph(`Please press **Roles** and read the server roles first, then press **${v.button}**.`);
  const r = await discordSend("PUT", `/guilds/${i.guild_id}/members/${user.id}/roles/${v.roleId}`);
  if (!r.ok) {
    console.error("verify role", r.status, r.data?.message);
    return eph("I couldn't give you the role right now. Please tell a staff member.");
  }
  await db.delete(settings).where(eq(settings.key, seenKey)).catch(() => {});
  return eph(`Thanks for agreeing! You now have <@&${v.roleId}>, so the rest of the server is unlocked.`);
}
async function routeInteraction(i, context) {
  if (i.type === 2) return await handleCommand(i, context);
  const user = i.member?.user || i.user;
  const id = i.data?.custom_id || "";
  const cart = await handleCartInteraction(i, context) || await handleOrderButtons(i, context) || await handleTodo(i, context) || await handleStockButtons(i, context) || await handleBooking(i, context) || await handleTicketSticky(i) || await handleGuardButtons(i, context) || await handleBoostButtons(i, context);
  if (cart) return cart;
  const support = await handleSupportInteraction(i, context);
  if (support) return support;
  const gw = await handleGiveawayInteraction(i, context);
  if (gw) return gw;
  const agree = await handleVerifyInteraction(i);
  if (agree) return agree;
  if (i.type === 3 && id.startsWith("key:copy:")) return await keyCopy(i, id.slice(9));
  const shop = await handleShopInteraction(i);
  if (shop) return shop;
  const ticket = await handleTicketInteraction(i, context);
  if (ticket) return ticket;
  if (i.type === 3 && id.startsWith("vouch:open:")) {
    const key = keyFromId(id.split(":")[2]);
    const orderId = keyToId(key);
    if (key && user) {
      const check = await Promise.race([
        checkOrder(key, String(user.id)),
        new Promise((r) => setTimeout(() => r(null), 900))
      ]).catch(() => null);
      if (check && "error" in check) return reply(check.error);
    }
    return vouchModal(orderId);
  }
  if (i.type === 3 && (id.startsWith("vouch:pick:") || id.startsWith("vouch:star:"))) {
    const [, , ns, os] = id.split(":");
    const n = Math.min(5, Math.max(1, Number(ns) || 5));
    return vouchModal(keyToId(keyFromId(os)), n);
  }
  if (i.type === 5 && id.startsWith("vouch:submit:")) {
    const [, , ns, os] = id.split(":");
    const n = Math.min(5, Math.max(0, Number(ns) || 0));
    if (!user) return reply("Please vouch from inside the server.");
    context.waitUntil(
      submitVouch(i, n, keyFromId(os)).catch(async (e) => {
        console.error("vouch error", e);
        await editOriginal(i.application_id, i.token, "Something went wrong saving your vouch. Please try again.");
      })
    );
    return Response.json({ type: 5, data: { flags: EPHEMERAL2 } });
  }
  return reply("This button isn't active anymore.");
}

// server/staff.ts
import { randomBytes as randomBytes2, scrypt as scryptCb, timingSafeEqual, createHash as createHash2 } from "node:crypto";
import { promisify } from "node:util";
import { asc as asc2, eq as eq6 } from "./d1orm.mjs";
var scrypt = promisify(scryptCb);
var ADMIN_ROUTES = /* @__PURE__ */ new Set(["GET /api/state", "POST /api/dispense", "POST /api/restock"]);
function ownerAccounts() {
  const raw = Netlify.env.get("VAULT_STAFF") || "";
  const map = /* @__PURE__ */ new Map();
  for (const entry of raw.split(/[,\n]/)) {
    const i = entry.indexOf(":");
    if (i <= 0) continue;
    const user = entry.slice(0, i).trim();
    const pass = entry.slice(i + 1).trim();
    if (user && pass) map.set(user.toLowerCase(), { name: user, pass });
  }
  return map;
}
function sameText(a, b) {
  const ha = createHash2("sha256").update(a).digest();
  const hb = createHash2("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}
// "scrypt1k" uses N=1024 so a sign-in stays within Cloudflare's 10 ms free CPU limit; failed sign-ins are still locked out.
var LIGHT_SCRYPT = { N: 1024, r: 8, p: 1 };
async function hashPassword(pw) {
  const salt = randomBytes2(16);
  const hash = await scrypt(pw, salt, 32, LIGHT_SCRYPT);
  return `scrypt1k$${salt.toString("base64")}$${hash.toString("base64")}`;
}
async function checkPassword(pw, stored) {
  const [kind, salt, hash] = stored.split("$");
  if (kind !== "scrypt" && kind !== "scrypt1k" || !salt || !hash) return false;
  const want = Buffer.from(hash, "base64");
  const got = await scrypt(pw, Buffer.from(salt, "base64"), want.length, kind === "scrypt1k" ? LIGHT_SCRYPT : void 0);
  return want.length === got.length && timingSafeEqual(want, got);
}
async function verifyLogin(username, password) {
  const login = username.trim().toLowerCase();
  const owner = ownerAccounts().get(login);
  const ownerOk = sameText(password, owner ? owner.pass : "\0invalid");
  if (owner) return ownerOk && !!password ? { name: owner.name, role: "owner", canRestock: true, perms: PERMS } : null;
  const [admin] = login ? await db.select().from(staffUsers).where(eq6(staffUsers.login, login)).limit(1) : [];
  const ok = await checkPassword(password, admin ? admin.passwordHash : "scrypt1k$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=");
  if (!admin || !ok || !password) return null;
  return { name: admin.username, role: "admin", canRestock: permsOf(admin).includes("restock"), perms: permsOf(admin) };
}
function hasAnyOwner() {
  return ownerAccounts().size > 0;
}
async function accountFor(username) {
  const login = username.toLowerCase();
  const owner = ownerAccounts().get(login);
  if (owner) return { name: owner.name, role: "owner", canRestock: true, perms: PERMS };
  const [admin] = await db.select().from(staffUsers).where(eq6(staffUsers.login, login)).limit(1);
  return admin ? { name: admin.username, role: "admin", canRestock: permsOf(admin).includes("restock"), perms: permsOf(admin) } : null;
}
function checkAccess(staff, method, path) {
  if (staff.role === "owner") return;
  const key = `${method} ${path}`;
  if (key === "GET /api/state" || key === "GET /api/pulse") return;
  const need = ROUTE_PERMS[key];
  if (!need) throw new HttpError(403, "Only the owner can do that.");
  if (!(staff.perms || []).includes(need)) throw new HttpError(403, "Your account doesn't have access to this. Ask the owner.");
}
var view = (a) => ({
  id: a.id,
  username: a.username,
  canRestock: permsOf(a).includes("restock"),
  perms: permsOf(a),
  createdBy: a.createdBy,
  createdAt: manilaTime(a.createdAt)
});
async function listAdmins() {
  const rows = await db.select().from(staffUsers).orderBy(asc2(staffUsers.id));
  return json({ admins: rows.map(view) });
}
function cleanPassword(v) {
  const pw = typeof v === "string" ? v : "";
  if (pw.length < 8) throw new HttpError(400, "Passwords need at least 8 characters.");
  if (pw.length > 200) throw new HttpError(400, "That password is too long.");
  return pw;
}
async function saveAdmin(req, me) {
  const b = await req.json().catch(() => ({}));
  const perms = Array.isArray(b.perms) ? [...new Set(b.perms.filter((p) => PERMS.includes(p)))] : !!b.canRestock ? ["dispense", "restock"] : ["dispense"];
  if (!perms.length) throw new HttpError(400, "Give the admin at least one permission.");
  const canRestock = perms.includes("restock");
  if (b.id) {
    const [old] = await db.select().from(staffUsers).where(eq6(staffUsers.id, Number(b.id))).limit(1);
    if (!old) throw new HttpError(404, "That admin no longer exists.");
    const set = { canRestock, perms };
    const notes = [`Access: ${perms.join(", ")}`];
    if (b.password) {
      set.passwordHash = await hashPassword(cleanPassword(b.password));
      notes.push("password changed");
      await db.delete(sessions).where(eq6(sessions.username, old.username));
    }
    await db.update(staffUsers).set(set).where(eq6(staffUsers.id, old.id));
    await db.insert(auditLogs).values({ type: "CATALOG", item: `Admin ${old.username}`, admin: me, note: notes.join(", ") });
    return json({ ok: true });
  }
  const username = str(b.username, "Username", 40);
  if (!/^[A-Za-z0-9._-]{3,40}$/.test(username)) throw new HttpError(400, "Usernames use 3-40 letters, numbers, dots, dashes or underscores.");
  const login = username.toLowerCase();
  if (ownerAccounts().has(login)) throw new HttpError(409, "That username belongs to an owner account.");
  const [clash] = await db.select({ id: staffUsers.id }).from(staffUsers).where(eq6(staffUsers.login, login)).limit(1);
  if (clash) throw new HttpError(409, "An admin with that username already exists.");
  const passwordHash = await hashPassword(cleanPassword(b.password));
  await db.insert(staffUsers).values({ username, login, passwordHash, canRestock, perms, createdBy: me });
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Admin ${username}`, admin: me, note: `Added (${perms.join(", ")})` });
  return json({ ok: true });
}
async function deleteAdmin(req, me) {
  const b = await req.json().catch(() => ({}));
  const [row] = await db.delete(staffUsers).where(eq6(staffUsers.id, Number(b.id))).returning();
  if (!row) throw new HttpError(404, "That admin no longer exists.");
  await db.delete(sessions).where(eq6(sessions.username, row.username));
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Admin ${row.username}`, admin: me, note: "Removed" });
  return json({ ok: true });
}

// server/source-zip.ts
// On Cloudflare the site's code isn't readable as files, so the download points to the GitHub repository instead.
async function handleSourceDownload() {
  throw new HttpError(410, "On Cloudflare the code isn't packed into the site. Download it from your GitHub repository (Code \u2192 Download ZIP).");
}

// server/vault-messages.ts
import { and as and3, asc as asc3, eq as eq7, ne } from "./d1orm.mjs";
var view2 = (m) => ({
  id: m.id,
  name: m.name,
  kind: m.kind,
  channelId: m.channelId,
  messageId: m.messageId,
  data: m.data,
  sticky: m.sticky,
  postedAt: m.postedAt ? manilaTime(m.postedAt) : null,
  updatedAt: manilaTime(m.updatedAt),
  createdBy: m.createdBy
});
async function guildOfChannel(id) {
  if (!/^\d{17,20}$/.test(id)) throw new HttpError(400, "Choose a channel.");
  const r = await discordGet(`/channels/${id}`);
  if (r.status !== 200 || !r.data?.guild_id) throw new HttpError(400, "The bot can't see that channel. Check the ID and the bot's access to it.");
  return { guildId: String(r.data.guild_id), name: String(r.data.name || "") };
}
async function listMessages() {
  const rows = await db.select().from(botMessages).orderBy(asc3(botMessages.id));
  const live = (Netlify.env.get("CONTEXT") || "production") === "production";
  const opti = optimizationProducts().map(({ id, ...p }) => p);
  return json({ messages: rows.map(view2), orderChannelId: await getOrderChannelId(), live, opti });
}
// Channels that open after "I agree" (the member role) are for customers, not staff-only.
var staffOnly = (c, everyone, memberRole) => (BigInt(everyone.deny || 0) & 1024n) !== 0n && !(memberRole && (c.permission_overwrites || []).some((o) => String(o.id) === memberRole && (BigInt(o.allow || 0) & 1024n) !== 0n));
async function listChannels() {
  const guildId = await shopGuildId();
  const [r, ro, memberRole] = await Promise.all([discordGet(`/guilds/${guildId}/channels`), discordGet(`/guilds/${guildId}/roles`).catch(() => null), getSetting("verify_role_id")]);
  if (r.status !== 200 || !Array.isArray(r.data)) throw new HttpError(502, "Couldn't load the server's channels.");
  const roles = ro && Array.isArray(ro.data) ? ro.data.filter((x) => !x.managed && String(x.id) !== String(guildId)).sort((a, b) => b.position - a.position).map((x) => ({ id: String(x.id), name: String(x.name) })) : [];
  // Discord makes the booster role itself, so it isn't in the list above. Giveaways can use it.
  const bo = ro && Array.isArray(ro.data) ? ro.data.find((x) => x.tags && "premium_subscriber" in x.tags) : null;
  const cats = /* @__PURE__ */ new Map();
  const hidden = (c) => { const ow = (c.permission_overwrites || []).find((o) => String(o.id) === String(guildId)); return ow ? staffOnly(c, ow, memberRole) : null; };
  for (const c of r.data) if (c.type === 4) cats.set(String(c.id), { name: String(c.name), position: Number(c.position) || 0, priv: hidden(c) === true });
  const channels = r.data.filter((c) => [0, 5, 15].includes(c.type)).map((c) => {
    const cat = c.parent_id ? cats.get(String(c.parent_id)) : void 0, own = hidden(c);
    // Staff-only = @everyone can't see it (set on the channel, or on its category).
    return { id: String(c.id), name: String(c.name), type: c.type, category: cat?.name || "", priv: own === null ? !!cat?.priv : own, catPos: cat ? cat.position : -1, position: Number(c.position) || 0 };
  }).sort((a, b) => a.catPos - b.catPos || a.position - b.position).map(({ catPos, position, ...c }) => c);
  return json({ guildId, channels, roles, booster: bo ? { id: String(bo.id), name: String(bo.name) } : null });
}
async function saveMessage(req, me) {
  const b = await req.json().catch(() => ({}));
  const name = str(b.name, "Name", 80);
  const kind = b.kind === "products" ? "products" : "card";
  const channelId = str(b.channelId, "Channel", 20);
  const data = kind === "products" ? cleanPanel(b.data) : cleanCard(b.data);
  const sticky = !!b.sticky;
  const { guildId } = await guildOfChannel(channelId);
  let row;
  if (b.id) {
    const [old] = await db.select().from(botMessages).where(eq7(botMessages.id, Number(b.id))).limit(1);
    if (!old) throw new HttpError(404, "That message no longer exists.");
    const moved = old.channelId !== channelId;
    if (moved && old.messageId) await discordSend("DELETE", `/channels/${old.channelId}/messages/${old.messageId}`);
    [row] = await db.update(botMessages).set({ name, kind: old.kind, channelId, guildId, data, sticky, updatedAt: /* @__PURE__ */ new Date(), ...moved ? { messageId: null, postedAt: null } : {} }).where(eq7(botMessages.id, old.id)).returning();
  } else {
    [row] = await db.insert(botMessages).values({ name, kind, channelId, guildId, data, sticky, createdBy: me }).returning();
  }
  if (sticky) await db.update(botMessages).set({ sticky: false }).where(and3(eq7(botMessages.channelId, channelId), ne(botMessages.id, row.id)));
  let posted = false;
  if (b.publish) {
    await publishMessage(row);
    posted = true;
    await db.insert(auditLogs).values({ type: "CATALOG", item: `Discord message: ${name}`, admin: me, note: row.messageId ? "Updated in Discord" : "Posted in Discord" });
  }
  const [fresh] = await db.select().from(botMessages).where(eq7(botMessages.id, row.id)).limit(1);
  return json({ message: view2(fresh), posted });
}
async function repost(req, me) {
  const b = await req.json().catch(() => ({}));
  const [row] = await db.select().from(botMessages).where(eq7(botMessages.id, Number(b.id))).limit(1);
  if (!row) throw new HttpError(404, "That message no longer exists.");
  await repostMessage(row);
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Discord message: ${row.name}`, admin: me, note: "Re-posted at the bottom" });
  return json({ ok: true });
}
async function deleteMessage(req, me) {
  const b = await req.json().catch(() => ({}));
  const [row] = await db.delete(botMessages).where(eq7(botMessages.id, Number(b.id))).returning();
  if (!row) throw new HttpError(404, "That message no longer exists.");
  if (row.messageId && b.fromDiscord !== false) await discordSend("DELETE", `/channels/${row.channelId}/messages/${row.messageId}`);
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Discord message: ${row.name}`, admin: me, note: "Deleted" });
  return json({ ok: true });
}
async function saveOrderChannel(req, me) {
  const b = await req.json().catch(() => ({}));
  const id = typeof b.channelId === "string" ? b.channelId.trim() : "";
  if (!id) {
    await setSetting("order_channel_id", "");
    return json({ ok: true, channelId: null });
  }
  const ch = await guildOfChannel(id);
  await setSetting("order_channel_id", id);
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Order channel", admin: me, note: `Set to #${ch.name || id}` });
  return json({ ok: true, channelId: id, name: ch.name });
}

// netlify/functions/vault-api.mts
var CATALOG_CHANGES = /* @__PURE__ */ new Set(["/api/restock", "/api/dispense", "/api/catalog", "/api/product", "/api/tier", "/api/category", "/api/import", "/api/order", "/api/keys", "/api/keys/given"]);
var SESSION_HOURS = 12;
var MAX_QTY2 = 200;
var MAX_KEYS_PER_REQUEST = 5e3;
var MAX_KEY_LENGTH = 2e3;
var LOCK_AFTER_FAILURES = 8;
var LOCK_MINUTES = 15;
var LOG_LIMIT = 500;
var sha256 = (s2) => createHash3("sha256").update(s2).digest("hex");
function keyList(v) {
  if (!Array.isArray(v)) throw new HttpError(400, "Keys must be a list.");
  const keys = v.map((k) => typeof k === "string" ? k.trim() : "").filter(Boolean);
  if (keys.length > MAX_KEYS_PER_REQUEST) throw new HttpError(400, `Add at most ${MAX_KEYS_PER_REQUEST} keys at a time.`);
  if (keys.some((k) => k.length > MAX_KEY_LENGTH)) throw new HttpError(400, `Each key must be under ${MAX_KEY_LENGTH} characters.`);
  return keys;
}
async function requireStaff(req) {
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) throw new HttpError(401, "Please sign in.");
  const [s2] = await db.select().from(sessions).where(and4(eq8(sessions.tokenHash, sha256(token)), gt2(sessions.expiresAt, /* @__PURE__ */ new Date()))).limit(1);
  if (!s2) throw new HttpError(401, "Session expired. Please sign in again.");
  const account = await accountFor(s2.username);
  if (!account) throw new HttpError(401, "This account no longer has access.");
  return account;
}
var botCache = null;
async function botReady() {
  const token = botToken();
  if (!token) return false;
  if (botCache && Date.now() - botCache.at < 6e4) return botCache.ok;
  let ok = false;
  try {
    const r = await fetch("https://discord.com/api/v10/users/@me", {
      headers: { Authorization: `Bot ${token}` },
      signal: AbortSignal.timeout(4e3)
    });
    ok = r.ok;
  } catch {
    ok = false;
  }
  botCache = { ok, at: Date.now() };
  return ok;
}
async function resolveTicket(channelId) {
  const r = await discordGet(`/channels/${channelId}`);
  if (r.status === 404 || r.status === 403 || r.status === 400)
    throw new HttpError(400, "The bot can't see that ticket channel. Check the channel ID and the bot's access to it.");
  if (r.status !== 200 || !r.data?.guild_id) throw new HttpError(400, "That channel ID isn't a server ticket channel.");
  return { guildId: String(r.data.guild_id), name: String(r.data.name || "") };
}
// The receipt lines used in the ticket and in the customer's DM.
function receiptFields(r) {
  const f = [
    { name: "Product", value: r.tier ? `${r.product} \xB7 ${r.tier}` : r.product, inline: true },
    { name: "Quantity", value: String(r.qty), inline: true },
    { name: "Price", value: peso(r.subtotal), inline: true }
  ];
  if (r.discount > 0) f.push({ name: "Discount", value: `\u2212${peso(r.discount)}${r.code ? ` \xB7 \`${r.code}\`` : ""}`, inline: true });
  f.push({ name: "Total paid", value: `**${peso(r.total)}**`, inline: true }, { name: "Transaction ID", value: `\`${r.ref}\``, inline: true });
  if (r.order) f.push({ name: "Order", value: `\`${r.order}\``, inline: true });
  return f;
}
async function postToDiscord(opts) {
  const token = botToken();
  if (!token) return { ok: false, error: "Bot token is not configured" };
  const mention = `<@${opts.member.id}>`;
  const keysText = opts.keys.join("\n");
  const asFile = keysText.length > 3500 || keysText.includes("```");
  const keyLabel = opts.qty > 1 ? `Your ${opts.qty} keys` : "Your key";
  const payload = {
    content: `${mention} your order is ready.`,
    allowed_mentions: { parse: [], users: [opts.member.id] },
    embeds: [
      {
        title: opts.qty > 1 ? "Your keys" : "Your key",
        color: BRAND_COLOR,
        description: asFile ? `${keyLabel} ${opts.qty > 1 ? "are" : "is"} attached as a file below.` : `\`\`\`
${keysText}
\`\`\``,
        fields: receiptFields({ product: opts.product, tier: opts.tier, qty: opts.qty, subtotal: opts.subtotal ?? opts.total, discount: opts.discount || 0, code: opts.code, total: opts.total, ref: opts.orderId, order: opts.order }),
        footer: { text: "Keep your Transaction ID: you need it to vouch and for your warranty" },
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      }
    ],
    components: [
      {
        type: 1,
        components: [
          { type: 2, style: 2, label: opts.qty > 1 ? "Copy keys" : "Copy key", custom_id: `key:copy:${opts.orderId}` }
        ]
      }
    ]
  };
  const url = `https://discord.com/api/v10/channels/${opts.channelId}/messages`;
  // Keys sent as a file keep the classic look, so the attached file shows under the message.
  const styled = styleMsg(payload, { v2: !asFile });
  for (const k of Object.keys(payload)) delete payload[k];
  Object.assign(payload, styled);
  try {
    let res;
    if (asFile) {
      const form = new FormData();
      form.append("payload_json", JSON.stringify({ ...payload, attachments: [{ id: 0, filename: `order-${opts.orderId}.txt` }] }));
      form.append("files[0]", new Blob([keysText], { type: "text/plain" }), `order-${opts.orderId}.txt`);
      res = await fetch(url, { method: "POST", headers: { Authorization: `Bot ${token}` }, body: form, signal: AbortSignal.timeout(8e3) });
    } else {
      res = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8e3)
      });
    }
    if (res.ok) return { ok: true };
    let msg = `HTTP ${res.status}`;
    try {
      const d = await res.json();
      if (d && d.message) msg = d.message;
    } catch {
    }
    if (res.status === 403) msg = "Bot can't send messages in that channel";
    if (res.status === 404) msg = "Channel not found or bot can't see it";
    return { ok: false, error: msg };
  } catch {
    return { ok: false, error: "Couldn't reach Discord" };
  }
}
async function handleLogin(req, context) {
  const body = await req.json().catch(() => ({}));
  const username = typeof body.username === "string" ? body.username.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const ip = context.ip || "unknown";
  const now = /* @__PURE__ */ new Date();
  const [attempt] = await db.select().from(loginAttempts).where(eq8(loginAttempts.ip, ip)).limit(1);
  if (attempt?.lockedUntil && attempt.lockedUntil > now) {
    const mins = Math.ceil((attempt.lockedUntil.getTime() - now.getTime()) / 6e4);
    throw new HttpError(429, `Too many failed attempts. Try again in ${mins} minute(s).`);
  }
  if (!hasAnyOwner()) throw new HttpError(503, "No staff accounts are configured yet.");
  const account = username && password ? await verifyLogin(username, password) : null;
  const valid = !!account;
  if (!valid) {
    const failures = (attempt?.failures || 0) + 1;
    const lockedUntil = failures >= LOCK_AFTER_FAILURES ? new Date(now.getTime() + LOCK_MINUTES * 6e4) : null;
    await db.insert(loginAttempts).values({ ip, failures: lockedUntil ? 0 : failures, lockedUntil, updatedAt: now }).onConflictDoUpdate({
      target: loginAttempts.ip,
      set: { failures: lockedUntil ? 0 : failures, lockedUntil, updatedAt: now }
    });
    await new Promise((r) => setTimeout(r, 400));
    throw new HttpError(401, "Wrong username or password.");
  }
  if (attempt) await db.delete(loginAttempts).where(eq8(loginAttempts.ip, ip));
  await db.delete(sessions).where(lt2(sessions.expiresAt, /* @__PURE__ */ new Date()));
  const token = randomBytes3(32).toString("base64url");
  const canonical = account.name;
  await db.insert(sessions).values({
    tokenHash: sha256(token),
    username: canonical,
    expiresAt: new Date(now.getTime() + SESSION_HOURS * 36e5)
  });
  return json({ token, username: canonical, role: account.role });
}
async function handleLogout(req) {
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (token) await db.delete(sessions).where(eq8(sessions.tokenHash, sha256(token)));
  return json({ ok: true });
}
async function handleState(staff) {
  await warrantySettings().catch(() => null);
  const me = staff.name;
  // Everything below runs at the same time instead of one after another.
  const pBot = botReady().catch(() => false), pInfos = db.select().from(productInfo);
  const items = await db.select({
    id: catalogItems.id,
    category: catalogItems.category,
    product: catalogItems.product,
    tier: catalogItems.tier,
    price: catalogItems.price,
    hidden: catalogItems.hidden,
    stockMode: catalogItems.stockMode,
    discordStock: catalogItems.discordStock,
    webShow: catalogItems.webShow,
    discordShow: catalogItems.discordShow,
    bundleOf: catalogItems.bundleOf,
    bundleQty: catalogItems.bundleQty,
    available: sql3`count(${stockKeys.id}) filter (where ${stockKeys.dispensedLogId} is null and ${stockKeys.dispensedAt} is null)`.mapWith(Number),
    ever: sql3`count(${stockKeys.id})`.mapWith(Number)
  }).from(catalogItems).leftJoin(stockKeys, eq8(stockKeys.itemId, catalogItems.id)).groupBy(catalogItems.id).orderBy(asc4(catalogItems.sort), asc4(catalogItems.id));
  for (const it of items) it.keys = it.available;
  applyHolds(items, await heldUnits());
  applyBundles(items);
  const infos = await pInfos;
  const infoMap = new Map(infos.map((i) => [i.category + "\0" + i.product, i]));
  const catalog = {};
  const prices = {};
  const summaryMap = /* @__PURE__ */ new Map();
  for (const it of items) {
    const price = it.price != null ? Number(it.price) : null;
    ((catalog[it.category] ||= {})[it.product] ||= {})[it.tier] = it.available;
    ((prices[it.category] ||= {})[it.product] ||= {})[it.tier] = price;
    const k = it.category + "\0" + it.product;
    let row = summaryMap.get(k);
    if (!row) {
      const info = infoMap.get(k);
      summaryMap.set(k, row = {
        cat: it.category,
        prod: it.product,
        tiers: {},
        prices: {},
        removable: [],
        total: 0,
        summary: info?.summary || "",
        features: info?.features || "",
        warranty: noVouchRule(info?.warranty),
        hidden: !!info?.hidden,
        tierList: []
      });
    }
    row.tierList.push({
      id: it.id,
      tier: it.tier,
      available: it.available,
      keys: it.keys,
      held: isBundle(it) ? 0 : Math.min(it.held || 0, it.keys),
      ever: it.ever,
      price,
      hidden: it.hidden,
      stockMode: it.stockMode,
      discordStock: it.discordStock,
      webShow: it.webShow,
      discordShow: it.discordShow,
      bundleOf: isBundle(it) ? it.bundleOf : null,
      bundleQty: isBundle(it) ? Number(it.bundleQty) : null,
      inStock: tierInStock(it.stockMode, it.available),
      webStatus: stockLabel(it.webShow, it, tierInStock(it.stockMode, it.available)),
      discordStatus: stockLabel(it.discordShow, it, tierInStock(it.stockMode, it.available)),
      shared: it.shared ?? null
    });
    row.tiers[it.tier] = it.available;
    row.prices[it.tier] = price;
    if (!isBundle(it)) row.total += it.available;
    if (it.ever === 0) row.removable.push(it.tier);
  }
  const live = (Netlify.env.get("CONTEXT") || "production") === "production";
  const perms = staff.perms || [];
  const full = staff.role === "owner" || perms.some((p) => ["inventory", "orders", "tickets", "vouches", "discord", "logs"].includes(p));
  if (!full) {
    return json({ me, role: staff.role, perms, live, canRestock: staff.canRestock, maxQty: MAX_QTY2, botReady: await pBot, catalog, prices });
  }
  const can = (p) => staff.role === "owner" || perms.includes(p);
  const [logs, [sales], recentVouches, vouchChannelId, discordInvite] = await Promise.all([
    can("logs") ? db.select({ log: auditLogs, stars: vouches.stars, vouchedAt: vouches.createdAt }).from(auditLogs).leftJoin(vouches, eq8(vouches.orderLogId, auditLogs.id)).where(sql3`not ${optiLog()}`).orderBy(desc3(auditLogs.id)).limit(LOG_LIMIT) : [],
    can("logs") ? db.select({ total: sql3`coalesce(sum(${auditLogs.price}), 0)` }).from(auditLogs).where(salesOnly()) : [{ total: 0 }],
    can("vouches") ? db.select({ v: vouches, code: auditLogs.code, recipient: auditLogs.recipient }).from(vouches).leftJoin(auditLogs, eq8(auditLogs.id, vouches.orderLogId)).orderBy(desc3(vouches.id)).limit(200) : [],
    getVouchChannelId(),
    getDiscordInvite()
  ]);
  const now = Date.now();
  return json({
    version: SITE_VERSION,
    me,
    role: staff.role,
    perms: staff.role === "owner" ? PERMS : perms,
    live,
    canRestock: staff.role === "owner" || perms.includes("restock"),
    maxQty: MAX_QTY2,
    botReady: await pBot,
    vouchChannelId,
    discordInvite,
    catalog,
    prices,
    summary: groupByCategory([...summaryMap.values()], (r) => r.cat),
    totalSales: can("logs") ? Number(sales?.total || 0) : 0,
    logs: (can("logs") ? logs : []).map(({ log: l, stars: stars2, vouchedAt }) => {
      let vouch = null;
      if (l.type === "DISPENSE") {
        vouch = stars2 != null ? `ok:${stars2}` : "missing";
      }
      return {
        id: l.id,
        type: l.type,
        item: l.item,
        qty: l.qty,
        recipient: l.recipient,
        note: l.note,
        admin: l.admin,
        time: manilaTime(l.createdAt),
        price: l.price != null ? Number(l.price) : null,
        unit: l.unit != null ? Number(l.unit) : null,
        receipt: l.type === "DISPENSE" ? orderRef(l) : null,
        vouch
      };
    }),
    vouches: (can("vouches") ? recentVouches : []).map(({ v, code, recipient }) => ({
      id: v.id,
      stars: v.stars,
      review: v.review,
      item: v.item,
      customer: v.customerName,
      // Saved with the vouch; older or imported vouches fall back to the order's customer.
      userId: v.discordUserId || (recipient ? recipientId(recipient) : "") || "",
      receipt: orderRef({ id: v.orderLogId, code }),
      time: manilaTime(v.createdAt)
    }))
  });
}
async function findItem(cat, prod, tier) {
  const [item] = await db.select().from(catalogItems).where(and4(eq8(catalogItems.category, cat), eq8(catalogItems.product, prod), eq8(catalogItems.tier, tier))).limit(1);
  if (!item) throw new HttpError(404, "That product tier doesn't exist.");
  return item;
}
async function addKeys(itemId, keys, me) {
  const unique = [...new Set(keys)];
  let added = 0;
  for (let i = 0; i < unique.length; i += 500) {
    const chunk = unique.slice(i, i + 500);
    const rows = await db.insert(stockKeys).values(chunk.map((value) => ({ itemId, value, addedBy: me }))).onConflictDoNothing().returning({ id: stockKeys.id });
    added += rows.length;
  }
  return { added, duplicates: keys.length - added };
}
// Website checkout with just this one item (Buy now from Discord; the customer's cart isn't touched).
var buyUrl = (cat, prod, tier) => `${siteUrl()}/checkout?buy=${encodeURIComponent(JSON.stringify([cat, prod, tier]))}`;
async function handleRestock(req, me) {
  const b = await req.json().catch(() => ({}));
  const cat = str(b.cat, "Category"), prod = str(b.prod, "Product"), tier = str(b.tier, "Tier");
  const keys = keyList(b.keys);
  if (!keys.length) throw new HttpError(400, "Paste at least one key or account.");
  let item = await findItem(cat, prod, tier);
  // Keys for a bundle go to its base tier (bundles sell from that stock).
  if (isBundle(item)) item = await findItem(cat, prod, item.bundleOf);
  const r = await addKeys(item.id, keys, me);
  if (r.added > 0) {
    await db.insert(auditLogs).values({
      type: "RESTOCK",
      item: itemLabel(cat, prod, item.tier),
      qty: r.added,
      admin: me,
      note: r.duplicates ? `${r.duplicates} duplicate(s) blocked` : "None"
    });
    if (b.announce !== false) await postRestock([{ cat, prod, tier: item.tier, added: r.added }], str(b.message, "Message", 200, false)).catch((e) => console.error("restock alert", e));
  }
  return json({ ...r, tier: item.tier });
}
function priceOf(v) {
  if (v === void 0) return void 0;
  if (v === null || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 1e7) throw new HttpError(400, "Prices must be a valid amount in PHP.");
  return (Math.round(n * 100) / 100).toFixed(2);
}
async function upsertInfo(cat, prod, set) {
  await db.insert(productInfo).values({ category: cat, product: prod, ...set }).onConflictDoUpdate({ target: [productInfo.category, productInfo.product], set: { ...set, updatedAt: /* @__PURE__ */ new Date() } });
}
async function handleProductUpdate(req, me) {
  const b = await req.json().catch(() => ({}));
  const cat = str(b.cat, "Category"), prod = str(b.prod, "Product");
  const newCat = b.newCat === void 0 ? cat : str(b.newCat, "Category", 60);
  const newProd = b.newProd === void 0 ? prod : str(b.newProd, "Product name", 80);
  const summary = str(b.summary, "Description", 300, false);
  const features = str(b.features, "Features", 4e3, false);
  const warranty = str(b.warranty, "Warranty", 1500, false);
  const hidden = !!b.hidden;
  const existing = await db.select().from(catalogItems).where(and4(eq8(catalogItems.category, cat), eq8(catalogItems.product, prod))).orderBy(asc4(catalogItems.sort), asc4(catalogItems.id));
  if (!existing.length) throw new HttpError(404, "That product doesn't exist.");
  const byName = new Map(existing.map((t) => [t.tier, t]));
  if (!Array.isArray(b.tiers) || !b.tiers.length) throw new HttpError(400, "A product needs at least one tier. To remove the whole product, use Delete product.");
  if (b.tiers.length > 50) throw new HttpError(400, "A product can have at most 50 tiers.");
  const list = b.tiers.map((t, i) => {
    const orig = typeof t?.orig === "string" && t.orig ? t.orig : null;
    if (orig && !byName.has(orig)) throw new HttpError(409, `The tier ${orig} was changed by someone else. Reload and try again.`);
    const price = priceOf(t?.price);
    return {
      orig,
      tier: str(t?.tier, `Tier ${i + 1} name`, 40),
      price: price === void 0 ? null : price,
      hidden: !!t?.hidden,
      stockMode: STOCK_MODES.includes(t?.stockMode) ? t.stockMode : "auto",
      webShow: webShowOk(t?.webShow) ? t.webShow : "instock",
      discordShow: SHOW_MODES.includes(t?.discordShow) ? t.discordShow : t?.discordStock === false ? "price" : "stock",
      discordStock: SHOW_MODES.includes(t?.discordShow) ? t.discordShow !== "price" : t?.discordStock !== false,
      bundleOf: typeof t?.bundleOf === "string" && t.bundleOf.trim() ? t.bundleOf.trim() : null,
      bundleQty: Number.isInteger(Number(t?.bundleQty)) && Number(t.bundleQty) > 1 ? Number(t.bundleQty) : null
    };
  });
  // Bundles must point at another, normal tier of this product.
  for (const t of list) {
    if (!t.bundleOf || !t.bundleQty) { t.bundleOf = null; t.bundleQty = null; continue; }
    if (t.bundleQty > 1e4) throw new HttpError(400, `${t.tier}: a bundle can hold at most 10000.`);
    const base = list.find((x) => x.tier.toLowerCase() === t.bundleOf.toLowerCase());
    if (!base || base === t) throw new HttpError(400, `${t.tier}: choose which tier the bundle takes its keys from.`);
    if (base.bundleOf && base.bundleQty) throw new HttpError(400, `${t.tier}: a bundle can't take keys from another bundle (${base.tier}).`);
    t.bundleOf = base.tier;
  }
  const origs = list.map((t) => t.orig).filter(Boolean);
  if (new Set(origs).size !== origs.length) throw new HttpError(400, "A tier is listed twice.");
  const lower = list.map((t) => t.tier.toLowerCase());
  if (new Set(lower).size !== lower.length) throw new HttpError(400, "Two tiers can't have the same name.");
  const removed = existing.filter((t) => !origs.includes(t.tier));
  if (removed.length) {
    const counts = await db.select({ itemId: stockKeys.itemId, n: sql3`count(*) filter (where ${stockKeys.dispensedLogId} is null and ${stockKeys.dispensedAt} is null)`.mapWith(Number) }).from(stockKeys).where(inArray(stockKeys.itemId, removed.map((t) => t.id))).groupBy(stockKeys.itemId);
    const inStock = counts.reduce((a, c) => a + c.n, 0);
    if (inStock > 0 && !b.force) throw new HttpError(409, `The removed tiers still have ${inStock} key(s) in stock. Confirm to delete them too.`);
  }
  const moved = newCat !== cat || newProd !== prod;
  if (moved) {
    const clash = await db.select({ id: catalogItems.id }).from(catalogItems).where(and4(eq8(catalogItems.category, newCat), eq8(catalogItems.product, newProd))).limit(1);
    if (clash.length) throw new HttpError(409, `${newCat} / ${newProd} already exists. Pick another name.`);
  }
  let base = Math.min(...existing.map((t) => t.sort));
  if (newCat !== cat) {
    const [{ maxSort }] = await db.select({ maxSort: sql3`coalesce(max(${catalogItems.sort}), 0)`.mapWith(Number) }).from(catalogItems);
    base = maxSort + 1;
  }
  await db.transaction(async (tx) => {
    if (removed.length) await tx.delete(catalogItems).where(inArray(catalogItems.id, removed.map((t) => t.id)));
    for (const t of list) {
      const old = t.orig ? byName.get(t.orig) : null;
      if (old && old.tier !== t.tier) await tx.update(catalogItems).set({ tier: `__renaming_${old.id}_${Date.now()}` }).where(eq8(catalogItems.id, old.id));
    }
    for (const [i, t] of list.entries()) {
      const values = { category: newCat, product: newProd, tier: t.tier, price: t.price, hidden: t.hidden, stockMode: t.stockMode, discordStock: t.discordStock, webShow: t.webShow, discordShow: t.discordShow, sort: base + i , bundleOf: t.bundleOf, bundleQty: t.bundleQty };
      if (t.orig) await tx.update(catalogItems).set(values).where(eq8(catalogItems.id, byName.get(t.orig).id));
      else await tx.insert(catalogItems).values(values);
    }
    if (moved) {
      await tx.delete(productInfo).where(and4(eq8(productInfo.category, newCat), eq8(productInfo.product, newProd)));
      await tx.update(productInfo).set({ category: newCat, product: newProd }).where(and4(eq8(productInfo.category, cat), eq8(productInfo.product, prod)));
    }
  });
  await upsertInfo(newCat, newProd, { summary, features, warranty, hidden });
  if (moved) await moveBanner(bannerKey(cat, prod), bannerKey(newCat, newProd));
  if (moved) {
    await renameInPanels({ category: cat, product: prod }, { category: newCat, product: newProd });
    await upsertInfo(cat, prod, { hidden: true });
  }
  const notes = [hidden ? "Shop details updated (hidden)" : "Shop details updated"];
  if (moved) notes.push(`renamed from ${cat} / ${prod}`);
  const renamed = list.filter((t) => t.orig && t.orig !== t.tier).map((t) => `${t.orig} \u2192 ${t.tier}`);
  if (renamed.length) notes.push(`tiers renamed: ${renamed.join(", ")}`);
  const added = list.filter((t) => !t.orig).map((t) => t.tier);
  if (added.length) notes.push(`tiers added: ${added.join(", ")}`);
  if (removed.length) notes.push(`tiers removed: ${removed.map((t) => t.tier).join(", ")}`);
  await db.insert(auditLogs).values({ type: "CATALOG", item: `${newCat} / ${newProd}`, admin: me, note: notes.join("; ").slice(0, 300) });
  return json({ ok: true, cat: newCat, prod: newProd });
}
async function handleTierQuick(req, me) {
  const b = await req.json().catch(() => ({}));
  const id = Number(b.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, "Missing tier.");
  const [item] = await db.select().from(catalogItems).where(eq8(catalogItems.id, id)).limit(1);
  if (!item) throw new HttpError(404, "That tier no longer exists. Reload the Inventory.");
  const set = {};
  const notes = [];
  const price = priceOf(b.price);
  if (price !== void 0) {
    set.price = price;
    notes.push(price == null ? "price cleared" : `price ${peso(Number(price))}`);
  }
  if (b.stockMode !== void 0) {
    if (!STOCK_MODES.includes(b.stockMode)) throw new HttpError(400, "Unknown stock setting.");
    set.stockMode = b.stockMode;
    notes.push({ auto: "stock auto", in: "always in stock", out: "marked sold out" }[b.stockMode]);
  }
  if (typeof b.discordStock === "boolean") {
    set.discordStock = b.discordStock;
    notes.push(b.discordStock ? "stock shown on Discord" : "price only on Discord");
  }
  if (typeof b.hidden === "boolean") {
    set.hidden = b.hidden;
    notes.push(b.hidden ? "hidden" : "shown");
  }
  if (b.webShow !== void 0) {
    if (!webShowOk(b.webShow)) throw new HttpError(400, "Unknown website display.");
    set.webShow = b.webShow;
    notes.push(`website shows ${b.webShow}`);
  }
  if (b.discordShow !== void 0) {
    if (!SHOW_MODES.includes(b.discordShow)) throw new HttpError(400, "Unknown Discord display.");
    set.discordShow = b.discordShow;
    set.discordStock = b.discordShow !== "price";
    notes.push(`Discord shows ${b.discordShow}`);
  }
  if (!notes.length) throw new HttpError(400, "Nothing to change.");
  await db.update(catalogItems).set(set).where(eq8(catalogItems.id, id));
  await db.insert(auditLogs).values({ type: "CATALOG", item: itemLabel(item.category, item.product, item.tier), admin: me, note: `Tier updated: ${notes.join(", ")}` });
  return json({ ok: true });
}
// One click: every tier that shows "In stock" (website, Discord or both) shows its stock count instead, or back.
// Tiers set to Restocking, Unavailable, Out of stock or Price only keep their own status.
async function handleShowAll(req, me) {
  const b = await req.json().catch(() => ({}));
  const mode = b.mode === "count" ? "count" : "instock", where = ["web", "discord", "both"].includes(b.where) ? b.where : "both";
  const plain = ["instock", "stock", "count", "restock"];
  let n = 0;
  if (where !== "discord") n += (await db.update(catalogItems).set({ webShow: mode }).where(inArray(catalogItems.webShow, plain)).returning({ id: catalogItems.id })).length;
  if (where !== "web") n += (await db.update(catalogItems).set({ discordShow: mode, discordStock: true }).where(inArray(catalogItems.discordShow, plain)).returning({ id: catalogItems.id })).length;
  await db.insert(auditLogs).values({ type: "CATALOG", item: "All products", admin: me, note: `${{ web: "Website", discord: "Discord", both: "Website and Discord" }[where]} now show${where === "both" ? "" : "s"} ${mode === "count" ? "the stock count" : "In stock"}` });
  return json({ ok: true, changed: n });
}
async function handleProductDelete(req, me) {
  const b = await req.json().catch(() => ({}));
  const cat = str(b.cat, "Category"), prod = str(b.prod, "Product");
  const tiers = await db.select().from(catalogItems).where(and4(eq8(catalogItems.category, cat), eq8(catalogItems.product, prod)));
  if (!tiers.length) throw new HttpError(404, "That product doesn't exist.");
  const [{ n }] = await db.select({ n: sql3`count(*)`.mapWith(Number) }).from(stockKeys).where(and4(inArray(stockKeys.itemId, tiers.map((t) => t.id)), isNull2(stockKeys.dispensedLogId), isNull2(stockKeys.dispensedAt)));
  if (n > 0 && !b.force) throw new HttpError(409, `${prod} still has ${n} key(s) in stock. Confirm to delete them too.`);
  await db.transaction(async (tx) => {
    await tx.delete(catalogItems).where(inArray(catalogItems.id, tiers.map((t) => t.id)));
  });
  await upsertInfo(cat, prod, { hidden: true });
  await db.insert(auditLogs).values({ type: "CATALOG", item: `${cat} / ${prod}`, admin: me, note: n ? `Product deleted with ${n} unused key(s)` : "Product deleted" });
  return json({ ok: true });
}
async function handleKeysList(req) {
  const u = new URL(req.url);
  const item = await findItem(str(u.searchParams.get("cat"), "Category"), str(u.searchParams.get("prod"), "Product"), str(u.searchParams.get("tier"), "Tier"));
  const where = and4(eq8(stockKeys.itemId, item.id), isNull2(stockKeys.dispensedLogId), isNull2(stockKeys.dispensedAt));
  const rows = await db.select().from(stockKeys).where(where).orderBy(asc4(stockKeys.id)).limit(1e3);
  const [{ n }] = await db.select({ n: sql3`count(*)`.mapWith(Number) }).from(stockKeys).where(where);
  return json({
    total: n,
    keys: rows.map((k) => ({ id: k.id, value: k.value, addedBy: k.addedBy, addedAt: manilaTime(k.createdAt) }))
  });
}
// ---------- Owner: every unused key in stock, across all products ----------
// ---------- Past sales saved at the full price although the website order had a discount (owner) ----------
// A delivery belongs to a website order by its link (webOrderId) or by the "Website order REF" note the Vault writes.
async function priceFixList() {
  const logs = await db.select({ id: auditLogs.id, code: auditLogs.code, item: auditLogs.item, qty: auditLogs.qty, price: auditLogs.price, recipient: auditLogs.recipient, note: auditLogs.note, webOrderId: auditLogs.webOrderId, createdAt: auditLogs.createdAt })
    .from(auditLogs).where(and4(eq8(auditLogs.type, "DISPENSE"), sql3`(${auditLogs.webOrderId} is not null or ${auditLogs.note} like '%Website order %')`)).orderBy(desc3(auditLogs.id)).limit(2e3);
  if (!logs.length) return [];
  const refs = [...new Set(logs.map((l) => (/Website order ([A-Z0-9-]{6,})/.exec(l.note || "") || [])[1]).filter(Boolean))];
  const ids = [...new Set(logs.map((l) => l.webOrderId).filter(Boolean))];
  const orders = [];
  for (const part of chunks(ids, 90)) orders.push(...await db.select().from(shopOrders).where(inArray(shopOrders.id, part)));
  for (const part of chunks(refs, 90)) orders.push(...await db.select().from(shopOrders).where(inArray(shopOrders.ref, part)));
  const byId = new Map(orders.map((o) => [o.id, o])), byRef = new Map(orders.map((o) => [o.ref, o]));
  const out = [];
  for (const l of logs) {
    const o = (l.webOrderId && byId.get(l.webOrderId)) || byRef.get((/Website order ([A-Z0-9-]{6,})/.exec(l.note || "") || [])[1]);
    if (!o || !Array.isArray(o.items)) continue;
    const [cat, prod, tier] = String(l.item || "").split(" / ");
    const line = o.items.find((x) => x.category === cat && x.product === prod && x.tier === tier);
    if (!line || !(Number(line.qty) > 0)) continue;
    const paidUnit = Math.round((Number(line.line) - Number(line.discount || 0)) / Number(line.qty) * 100) / 100;
    const paid = Math.round(paidUnit * Number(l.qty) * 100) / 100, saved = Number(l.price);
    if (!Number.isFinite(saved) || Math.abs(saved - paid) < 0.01) continue;
    out.push({ id: l.id, ref: l.code || orderRef(l), order: o.ref, item: l.item, qty: l.qty, customer: String(l.recipient || "").replace(/\s*\(\d{17,20}\)$/, ""), at: manilaTime(l.createdAt),
      saved, paid, paidUnit, code: o.discountCode || "", why: Number(line.discount) > 0 && Math.abs(saved - Number(line.line) * Number(l.qty) / Number(line.qty)) < 0.01 ? "Discount not taken off" : "Saved price differs from the order" });
  }
  return out;
}
async function handlePriceFix(req, me) {
  if (req.method === "GET") { const list = await priceFixList(); return json({ list, total: Math.round(list.reduce((a, x) => a + x.saved - x.paid, 0) * 100) / 100 }); }
  const b = await req.json().catch(() => ({}));
  const want = new Set((Array.isArray(b.ids) ? b.ids : []).map(Number));
  const list = (await priceFixList()).filter((x) => want.has(x.id));
  for (const x of list) await db.update(auditLogs).set({ price: x.paid.toFixed(2), unit: x.paidUnit.toFixed(2) }).where(eq8(auditLogs.id, x.id));
  if (list.length) await db.insert(auditLogs).values({ type: "CATALOG", item: "Sales history", admin: me,
    note: `Corrected ${list.length} sale(s) to the price paid after discount codes (${list.map((x) => `${x.ref} ${x.saved.toFixed(2)}\u2192${x.paid.toFixed(2)}`).join(", ").slice(0, 900)})` });
  return json({ ok: true, fixed: list.length });
}
// ---------- Given-out keys (owner): every released key with its delivery, newest first ----------
// How many keys each category has, for the menu beside the list.
var keyCounts = async (where) => Object.fromEntries((await db.select({ c: catalogItems.category, n: sql3`count(*)`.mapWith(Number) }).from(stockKeys).innerJoin(catalogItems, eq8(stockKeys.itemId, catalogItems.id)).where(where).groupBy(catalogItems.category)).map((r) => [r.c, r.n]));
async function handleKeysGiven(req, me) {
  const u = new URL(req.url), q = String(u.searchParams.get("q") || "").trim().slice(0, 100), cat = String(u.searchParams.get("cat") || "").slice(0, 100);
  const all = u.searchParams.get("all") === "1", page = Math.max(0, Number(u.searchParams.get("page")) || 0), per = all ? 2e4 : Math.min(100, Math.max(1, Number(u.searchParams.get("per")) || 100));
  const conds = [sql3`(${stockKeys.dispensedLogId} is not null or ${stockKeys.dispensedAt} is not null)`];
  if (cat) conds.push(eq8(catalogItems.category, cat));
  if (q) conds.push(sql3`(${stockKeys.value} like ${"%" + q + "%"} or ${catalogItems.product} like ${"%" + q + "%"} or ${catalogItems.tier} like ${"%" + q + "%"} or ${auditLogs.recipient} like ${"%" + q + "%"} or ${auditLogs.code} like ${"%" + q.toUpperCase() + "%"})`);
  const where = and4(...conds);
  const base = () => db.select({ id: stockKeys.id, value: stockKeys.value, dispensedAt: stockKeys.dispensedAt, cat: catalogItems.category, prod: catalogItems.product, tier: catalogItems.tier,
    logId: auditLogs.id, code: auditLogs.code, recipient: auditLogs.recipient, admin: auditLogs.admin, logAt: auditLogs.createdAt })
    .from(stockKeys).innerJoin(catalogItems, eq8(stockKeys.itemId, catalogItems.id)).leftJoin(auditLogs, eq8(stockKeys.dispensedLogId, auditLogs.id));
  const rows = await base().where(where).orderBy(desc3(stockKeys.dispensedAt), desc3(stockKeys.id)).limit(per).offset(all ? 0 : page * per);
  const [{ n }] = await db.select({ n: sql3`count(*)`.mapWith(Number) }).from(stockKeys).innerJoin(catalogItems, eq8(stockKeys.itemId, catalogItems.id)).leftJoin(auditLogs, eq8(stockKeys.dispensedLogId, auditLogs.id)).where(where);
  const cats = (await db.selectDistinct({ c: catalogItems.category }).from(catalogItems)).map((r) => r.c).sort();
  const counts = await keyCounts(conds[0]);
  if (all) await db.insert(auditLogs).values({ type: "CATALOG", item: "Given-out keys", admin: me, note: `Exported ${rows.length} key(s)${cat ? ` from ${cat}` : ""}${q ? ` matching "${q}"` : ""}` });
  return json({ total: n, page, per, cats, counts, given: true, keys: rows.map((k) => ({ id: k.id, value: k.value, cat: k.cat, prod: k.prod, tier: k.tier,
    customer: k.recipient || "", ref: k.code || (k.logId ? orderRef({ id: k.logId }) : ""), by: k.admin || "", givenAt: manilaTime(k.dispensedAt || k.logAt) })) });
}
// Fix a key that was sent by mistake: put it back in stock, or remove it for good (for example after resetting it with the supplier).
async function handleKeyGivenFix(req, me) {
  const b = await req.json().catch(() => ({}));
  const id = Number(b.id) || 0, action = String(b.action || "");
  if (!["restock", "remove"].includes(action)) throw new HttpError(400, "Choose Return to stock or Remove.");
  const [k] = await db.select().from(stockKeys).where(eq8(stockKeys.id, id)).limit(1);
  if (!k || (k.dispensedLogId == null && k.dispensedAt == null)) throw new HttpError(404, "That key isn't in the given-out list anymore.");
  const [item] = await db.select().from(catalogItems).where(eq8(catalogItems.id, k.itemId)).limit(1);
  const [log] = k.dispensedLogId ? await db.select().from(auditLogs).where(eq8(auditLogs.id, k.dispensedLogId)).limit(1) : [];
  const ref = log ? log.code || orderRef(log) : "";
  if (action === "restock") await db.update(stockKeys).set({ dispensedLogId: null, dispensedAt: null }).where(eq8(stockKeys.id, id));
  else await db.delete(stockKeys).where(eq8(stockKeys.id, id));
  await db.insert(auditLogs).values({ type: "CATALOG", item: item ? itemLabel(item.category, item.product, item.tier) : "Key", admin: me, recipient: log?.recipient || null,
    note: `${action === "restock" ? "Given-out key returned to stock" : "Given-out key removed"}${ref ? ` (from ${ref})` : ""}` });
  return json({ ok: true });
}
async function handleKeysAll(req, me) {
  if (new URL(req.url).searchParams.get("given") === "1") return await handleKeysGiven(req, me);
  const u = new URL(req.url), q = String(u.searchParams.get("q") || "").trim().slice(0, 100), cat = String(u.searchParams.get("cat") || "").slice(0, 100);
  const all = u.searchParams.get("all") === "1", page = Math.max(0, Number(u.searchParams.get("page")) || 0), per = all ? 2e4 : Math.min(100, Math.max(1, Number(u.searchParams.get("per")) || 100));
  const conds = [isNull2(stockKeys.dispensedLogId), isNull2(stockKeys.dispensedAt)];
  if (cat) conds.push(eq8(catalogItems.category, cat));
  if (q) conds.push(sql3`(${stockKeys.value} like ${"%" + q + "%"} or ${catalogItems.product} like ${"%" + q + "%"} or ${catalogItems.tier} like ${"%" + q + "%"})`);
  const where = and4(...conds);
  const rows = await db.select({ id: stockKeys.id, value: stockKeys.value, addedBy: stockKeys.addedBy, createdAt: stockKeys.createdAt, cat: catalogItems.category, prod: catalogItems.product, tier: catalogItems.tier })
    .from(stockKeys).innerJoin(catalogItems, eq8(stockKeys.itemId, catalogItems.id)).where(where)
    .orderBy(asc4(catalogItems.category), asc4(catalogItems.product), asc4(catalogItems.tier), asc4(stockKeys.id)).limit(per).offset(all ? 0 : page * per);
  const [{ n }] = await db.select({ n: sql3`count(*)`.mapWith(Number) }).from(stockKeys).innerJoin(catalogItems, eq8(stockKeys.itemId, catalogItems.id)).where(where);
  const cats = (await db.selectDistinct({ c: catalogItems.category }).from(catalogItems)).map((r) => r.c).sort();
  const counts = await keyCounts(and4(conds[0], conds[1]));
  if (all) await db.insert(auditLogs).values({ type: "CATALOG", item: "Stocked keys", admin: me, note: `Exported ${rows.length} key(s)${cat ? ` from ${cat}` : ""}${q ? ` matching "${q}"` : ""}` });
  return json({ total: n, page, per, cats, counts, keys: rows.map((k) => ({ id: k.id, value: k.value, cat: k.cat, prod: k.prod, tier: k.tier, addedBy: k.addedBy, addedAt: manilaTime(k.createdAt) })) });
}
async function handleKeyEdit(req, me) {
  const b = await req.json().catch(() => ({}));
  const value = str(b.value, "Key", MAX_KEY_LENGTH);
  const [key] = await db.select().from(stockKeys).where(eq8(stockKeys.id, Number(b.id))).limit(1);
  if (!key || key.dispensedLogId != null || key.dispensedAt != null) throw new HttpError(404, "That key is no longer in stock.");
  if (key.value === value) return json({ ok: true });
  const [clash] = await db.select({ id: stockKeys.id }).from(stockKeys).where(and4(eq8(stockKeys.itemId, key.itemId), eq8(stockKeys.value, value))).limit(1);
  if (clash) throw new HttpError(409, "That key is already in this tier (or was dispensed before).");
  await db.update(stockKeys).set({ value }).where(eq8(stockKeys.id, key.id));
  const [item] = await db.select().from(catalogItems).where(eq8(catalogItems.id, key.itemId)).limit(1);
  await db.insert(auditLogs).values({ type: "CATALOG", item: item ? itemLabel(item.category, item.product, item.tier) : "Key", admin: me, note: "Key edited" });
  return json({ ok: true });
}
async function handleKeysDelete(req, me) {
  const b = await req.json().catch(() => ({}));
  const ids = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 5e3);
  if (!ids.length) throw new HttpError(400, "Choose at least one key.");
  const rows = await db.delete(stockKeys).where(and4(inArray(stockKeys.id, ids), isNull2(stockKeys.dispensedLogId), isNull2(stockKeys.dispensedAt))).returning({ itemId: stockKeys.itemId });
  if (rows.length) {
    const [item] = await db.select().from(catalogItems).where(eq8(catalogItems.id, rows[0].itemId)).limit(1);
    await db.insert(auditLogs).values({
      type: "CATALOG",
      item: item ? itemLabel(item.category, item.product, item.tier) : "Keys",
      qty: rows.length,
      admin: me,
      note: `${rows.length} key(s) removed from stock`
    });
  }
  return json({ ok: true, removed: rows.length });
}
async function handleCategoryRename(req, me) {
  const b = await req.json().catch(() => ({}));
  const cat = str(b.cat, "Category"), to = str(b.newCat, "New category name", 60);
  if (to === cat) return json({ ok: true });
  const [clash] = await db.select({ id: catalogItems.id }).from(catalogItems).where(eq8(catalogItems.category, to)).limit(1);
  if (clash) throw new HttpError(409, `A category called ${to} already exists. Move products into it from Edit instead.`);
  const r = await db.update(catalogItems).set({ category: to }).where(eq8(catalogItems.category, cat)).returning({ id: catalogItems.id });
  if (!r.length) throw new HttpError(404, "That category doesn't exist.");
  const prods = [...new Set((await db.select({ product: catalogItems.product }).from(catalogItems).where(eq8(catalogItems.category, to))).map((x) => x.product))];
  await db.delete(productInfo).where(eq8(productInfo.category, to));
  await db.update(productInfo).set({ category: to }).where(eq8(productInfo.category, cat));
  await renameInPanels({ category: cat }, { category: to });
  for (const p of prods) await upsertInfo(cat, p, { hidden: true });
  await db.insert(auditLogs).values({ type: "CATALOG", item: to, admin: me, note: `Category renamed from ${cat}` });
  // Banners follow the category (and its products) to the new name.
  await moveBanner(cat, to);
  for (const key of Object.keys(await bannerIndex())) if (key.startsWith(cat + "\n")) await moveBanner(key, to + key.slice(cat.length));
  return json({ ok: true });
}
async function handleOrder(req, me) {
  const b = await req.json().catch(() => ({}));
  const names = (v) => Array.isArray(v) ? v.filter((x) => typeof x === "string") : null;
  const catOrder = names(b.cats);
  const prodOrder = names(b.prods);
  const cat = prodOrder ? str(b.cat, "Category") : null;
  if (!catOrder && !prodOrder) throw new HttpError(400, "Nothing to reorder.");
  const items = await db.select().from(catalogItems).orderBy(asc4(catalogItems.sort), asc4(catalogItems.id));
  const ordered = groupByCategory(items, (x) => x.category);
  const cats = [];
  for (const it of ordered) {
    let c = cats.find((x) => x.name === it.category);
    if (!c) cats.push(c = { name: it.category, prods: [] });
    let p = c.prods.find((x) => x.name === it.product);
    if (!p) c.prods.push(p = { name: it.product, rows: [] });
    p.rows.push(it);
  }
  const byOrder = (arr, order) => {
    const rank = (n) => {
      const i = order.indexOf(n);
      return i < 0 ? order.length : i;
    };
    return arr.map((x, i) => ({ x, i })).sort((a, z) => rank(a.x.name) - rank(z.x.name) || a.i - z.i).map((r) => r.x);
  };
  let next = cats;
  if (catOrder) next = byOrder(cats, catOrder);
  if (prodOrder) {
    const c = cats.find((x) => x.name === cat);
    if (!c) throw new HttpError(404, "That category doesn't exist.");
    c.prods = byOrder(c.prods, prodOrder);
  }
  const flat = next.flatMap((c) => c.prods.flatMap((p) => p.rows));
  await db.transaction(async (tx) => {
    for (const [i, it] of flat.entries()) if (it.sort !== i + 1) await tx.update(catalogItems).set({ sort: i + 1 }).where(eq8(catalogItems.id, it.id));
  });
  await db.insert(auditLogs).values({ type: "CATALOG", item: cat || "Categories", admin: me, note: cat ? "Products reordered" : "Categories reordered" });
  return json({ ok: true });
}
async function handleVouchChannel(req, me) {
  const b = await req.json().catch(() => ({}));
  const id = str(b.channelId, "Vouch channel ID", 20);
  if (!/^\d{17,20}$/.test(id)) throw new HttpError(400, "Vouch channel ID should be 17-20 digits.");
  const r = await discordGet(`/channels/${id}`);
  if (r.status !== 200 || !r.data?.guild_id) throw new HttpError(400, "The bot can't see that channel. Check the ID and the bot's access to it.");
  await setVouchChannelId(id);
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Vouch channel", admin: me, note: `Set to #${r.data.name || id}` });
  return json({ ok: true, channelId: id, name: r.data.name || "" });
}
async function handleVouchPanel(me) {
  const vouchChannel = await getVouchChannelId();
  const r = await discordSend("POST", `/channels/${vouchChannel}/messages`, await vouchPanelMessage());
  if (!r.ok) {
    const msg = r.status === 403 ? "The bot can't send messages in the vouch channel." : r.status === 404 ? "The bot can't see the vouch channel." : r.data && r.data.message || "Couldn't post to Discord.";
    throw new HttpError(502, msg);
  }
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Vouch button", admin: me, note: "Posted in vouch channel" });
  return json({ ok: true });
}
async function handleVouchDelete(req, me) {
  const b = await req.json().catch(() => ({}));
  const id = Number(b.id);
  if (!Number.isInteger(id)) throw new HttpError(400, "Missing vouch.");
  const [v] = await db.delete(vouches).where(eq8(vouches.id, id)).returning();
  if (!v) throw new HttpError(404, "That vouch no longer exists.");
  if (v.messageId) await discordSend("DELETE", `/channels/${v.channelId || await getVouchChannelId()}/messages/${v.messageId}`);
  const [o] = await db.select({ id: auditLogs.id, code: auditLogs.code }).from(auditLogs).where(eq8(auditLogs.id, v.orderLogId)).limit(1);
  await db.insert(auditLogs).values({ type: "CATALOG", item: v.item, admin: me, recipient: v.discordUserId ? `${v.customerName} (${v.discordUserId})` : v.customerName, note: `Vouch for ${orderRef(o || { id: v.orderLogId, code: null })} removed` });
  return json({ ok: true });
}
async function handleCatalogAdd(req, me) {
  const b = await req.json().catch(() => ({}));
  const cat = str(b.cat, "Category", 60), prod = str(b.prod, "Product", 80), tier = str(b.tier, "Tier", 40);
  const keys = b.keys === void 0 ? [] : keyList(b.keys);
  const price = priceOf(b.price);
  const summary = str(b.summary, "Description", 300, false);
  const features = str(b.features, "Features", 4e3, false);
  const [existing] = await db.select().from(catalogItems).where(and4(eq8(catalogItems.category, cat), eq8(catalogItems.product, prod), eq8(catalogItems.tier, tier))).limit(1);
  let item = existing;
  const [sibling] = await db.select({ id: catalogItems.id }).from(catalogItems).where(and4(eq8(catalogItems.category, cat), eq8(catalogItems.product, prod))).limit(1);
  if (!sibling) await upsertInfo(cat, prod, { hidden: false });
  if (!item) {
    const [{ maxSort }] = await db.select({ maxSort: sql3`coalesce(max(${catalogItems.sort}), 0)`.mapWith(Number) }).from(catalogItems);
    [item] = await db.insert(catalogItems).values({ category: cat, product: prod, tier, sort: maxSort + 1, price: price ?? null }).returning();
    await db.insert(auditLogs).values({ type: "CATALOG", item: itemLabel(cat, prod, tier), admin: me, note: "Added to catalog" });
  } else if (price !== void 0) {
    await db.update(catalogItems).set({ price }).where(eq8(catalogItems.id, item.id));
  }
  if (summary || features) await upsertInfo(cat, prod, { ...summary ? { summary } : {}, ...features ? { features } : {} });
  if (keys.length && isBundle(item)) item = await findItem(cat, prod, item.bundleOf);
  const r = keys.length ? await addKeys(item.id, keys, me) : { added: 0, duplicates: 0 };
  if (r.added > 0) {
    await db.insert(auditLogs).values({
      type: "RESTOCK",
      item: itemLabel(cat, prod, item.tier),
      qty: r.added,
      admin: me,
      note: r.duplicates ? `${r.duplicates} duplicate(s) blocked` : "None"
    });
    if (b.announce !== false) await postRestock([{ cat, prod, tier: item.tier, added: r.added }], str(b.message, "Message", 200, false)).catch((e) => console.error("restock alert", e));
  }
  return json({ created: !existing, ...r });
}
async function handleCatalogRemove(req, me) {
  const b = await req.json().catch(() => ({}));
  const cat = str(b.cat, "Category"), prod = str(b.prod, "Product"), tier = str(b.tier, "Tier");
  const item = await findItem(cat, prod, tier);
  const [{ n }] = await db.select({ n: sql3`count(*)`.mapWith(Number) }).from(stockKeys).where(eq8(stockKeys.itemId, item.id));
  if (n > 0) throw new HttpError(409, "Only tiers that never had stock can be removed.");
  await db.delete(catalogItems).where(eq8(catalogItems.id, item.id));
  await db.insert(auditLogs).values({ type: "CATALOG", item: itemLabel(cat, prod, tier), admin: me, note: "Removed from catalog" });
  return json({ ok: true });
}
async function freshOrderCode() {
  for (let i = 0; i < 5; i++) {
    const code = newOrderCode();
    const [hit] = await db.select({ id: auditLogs.id }).from(auditLogs).where(eq8(auditLogs.code, code)).limit(1);
    if (!hit) return code;
  }
  throw new HttpError(500, "Couldn't create a Transaction ID. Try again.");
}
async function handleDispense(req, me) {
  const b = await req.json().catch(() => ({}));
  const cat = str(b.cat, "Category"), prod = str(b.prod, "Product"), tier = str(b.tier, "Tier");
  const customerInput = str(b.customer, "Customer", 80);
  const qty = Number(b.qty);
  if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY2) throw new HttpError(400, `Quantity must be between 1 and ${MAX_QTY2}.`);
  const unit = Number(b.unit);
  if (!Number.isFinite(unit) || unit < 0 || unit > 1e7) throw new HttpError(400, "Enter a valid price in PHP.");
  const note = str(b.note, "Note", 300, false) || "None";
  const channelId = str(b.channelId, "Ticket channel ID", 20);
  if (!/^\d{17,20}$/.test(channelId)) throw new HttpError(400, "Ticket channel ID should be 17-20 digits.");
  const item = await findItem(cat, prod, tier);
  // A bundle takes bundleQty keys per unit from its base tier.
  const per = isBundle(item) ? Number(item.bundleQty) : 1;
  const keyItem = per > 1 ? await findItem(cat, prod, item.bundleOf) : item;
  const ticket = await resolveTicket(channelId);
  const member = await resolveCustomer(customerInput, ticket.guildId);
  const customer = "@" + member.username;
  let total = Math.round(unit * qty * 100) / 100;
  let unitR = Math.round(unit * 100) / 100;
  const code = await freshOrderCode();
  // Delivering in a website order's ticket marks that order's matching item delivered, even from the Dispense page.
  let web = b.webOrder && typeof b.webOrder === "object" && Number.isInteger(b.webOrder.id) && Number.isInteger(b.webOrder.line) ? b.webOrder : null;
  if (!web) web = await autoWebLine(channelId, cat, prod, tier).catch(() => null);
  const webIn = web ? web.id : null;
  // A website order's item is saved at what the customer actually paid (after any discount code), whatever price was typed.
  if (web) {
    const [wo0] = await db.select({ items: shopOrders.items }).from(shopOrders).where(eq8(shopOrders.id, web.id)).limit(1).catch(() => []);
    const wl0 = wo0 && Array.isArray(wo0.items) ? wo0.items[web.line] : null;
    if (wl0 && wl0.category === cat && wl0.product === prod && wl0.tier === tier && Number(wl0.qty) > 0 && Number(wl0.line) >= 0) {
      unitR = Math.round((Number(wl0.line) - Number(wl0.discount || 0)) / Number(wl0.qty) * 100) / 100;
      total = Math.round(unitR * qty * 100) / 100;
    }
  }
  const result = await db.transaction(async (tx) => {
    const [log] = await tx.insert(auditLogs).values({
      type: "DISPENSE",
      code,
      item: itemLabel(cat, prod, tier),
      qty,
      recipient: `${customer} (${member.id})`,
      note,
      admin: me,
      unit: unitR.toFixed(2),
      price: total.toFixed(2),
      channelId,
      webOrderId: webIn
    }).returning();
    const picked = await tx.select({ id: stockKeys.id, value: stockKeys.value }).from(stockKeys).where(and4(eq8(stockKeys.itemId, keyItem.id), isNull2(stockKeys.dispensedLogId), isNull2(stockKeys.dispensedAt))).orderBy(asc4(stockKeys.id)).limit(qty * per).for("update", { skipLocked: true });
    // Keys on hold for other orders can't be given away by hand.
    if (!web) {
      const hold = [{ ...keyItem, available: 0, held: 0 }]; applyHolds(hold, await heldUnits());
      if (hold[0].held) { const [{ n: have }] = await tx.select({ n: sql3`count(*)`.mapWith(Number) }).from(stockKeys).where(and4(eq8(stockKeys.itemId, keyItem.id), isNull2(stockKeys.dispensedLogId), isNull2(stockKeys.dispensedAt)));
        if (have - hold[0].held < qty * per) { await tx.delete(auditLogs).where(eq8(auditLogs.id, log.id)); throw new HttpError(409, `Only ${Math.max(0, have - hold[0].held)} free: ${hold[0].held} ${hold[0].held === 1 ? "key is" : "keys are"} on hold for orders.`); } }
    }
    if (picked.length < qty * per) throw new HttpError(409, per > 1 ? `Only ${Math.floor(picked.length / per)} bundle(s) of ${per} in stock (${picked.length} ${keyItem.tier} keys).` : `Only ${picked.length} in stock.`);
    // D1 has no locks, so a key is only marked if it's still free; if another delivery took one first, this one is undone.
    const got = await tx.update(stockKeys).set({ dispensedLogId: log.id, dispensedAt: /* @__PURE__ */ new Date() }).where(and4(inArray(stockKeys.id, picked.map((p) => p.id)), isNull2(stockKeys.dispensedLogId), isNull2(stockKeys.dispensedAt))).returning({ id: stockKeys.id });
    if (got.length < picked.length) {
      await tx.update(stockKeys).set({ dispensedLogId: null, dispensedAt: null }).where(eq8(stockKeys.dispensedLogId, log.id));
      await tx.delete(auditLogs).where(eq8(auditLogs.id, log.id));
      throw new HttpError(409, "Someone else delivered from this stock at the same moment. Please try again.");
    }
    return { log, keys: picked.map((p) => p.value) };
  });
  const orderId = code;
  let rc = { subtotal: total, discount: 0, code: null, order: null };
  if (web) {
    const [wo] = await db.select().from(shopOrders).where(eq8(shopOrders.id, web.id)).limit(1).catch(() => []);
    const wl = wo && Array.isArray(wo.items) ? wo.items[web.line] : null;
    if (wl && Number(wl.discount) > 0) rc = { subtotal: Math.round((total + Number(wl.discount)) * 100) / 100, discount: Number(wl.discount), code: wo.discountCode || null, order: wo.ref };
    else if (wo) rc.order = wo.ref;
  }
  const discord = await postToDiscord({ channelId, member, product: prod, tier, qty, unit: unitR, total, orderId, keys: result.keys, ...rc });
  if (web) await markLineDelivered(web.id, web.line, orderId).catch((e) => console.error("web order", e));
  else if (discord.ok) await discordSend("POST", `/channels/${channelId}/messages`, await orderCompleteMessage({ userId: String(member.id), items: [{ category: cat, product: prod, tier, qty }], total, subtotal: rc.subtotal, discount: rc.discount, code: orderId, ref: orderId })).catch((e) => console.error("order complete", e));
  await db.update(auditLogs).set({ discordOk: discord.ok }).where(eq8(auditLogs.id, result.log.id));
  if (discord.ok) await vaultDelivered(channelId, web?.id, me, `${prod}, ${tier}`).catch((e) => console.error("vault delivered", e));
  const dm = await deliveryDm({ member, item: `${prod} \xB7 ${tier}`, qty, ref: orderRef(result.log), guildId: ticket.guildId, channelId, cat, prod, tier, total, keys: result.keys, ...rc }).catch((e) => { console.error("delivery dm", e); return false; });
  return json({
    keys: result.keys,
    customer,
    customerName: member.display,
    ticket: ticket.name,
    qty,
    unit: unitR,
    total,
    orderId,
    time: manilaTime(result.log.createdAt),
    discord,
    dm
  });
}
async function autoWebLine(channelId, cat, prod, tier) {
  const rows = await db.select().from(shopOrders).where(and4(eq8(shopOrders.channelId, channelId), eq8(shopOrders.status, "open"))).orderBy(desc3(shopOrders.id)).limit(5);
  for (const o of rows) {
    const line = (o.items || []).findIndex((l) => !l.delivered && l.category === cat && l.product === prod && l.tier === tier);
    if (line >= 0) return { id: o.id, line };
  }
  return null;
}
async function handleExport() {
  const items = await db.select().from(catalogItems).orderBy(asc4(catalogItems.id));
  const keys = await db.select().from(stockKeys).orderBy(asc4(stockKeys.id));
  const logs = await db.select().from(auditLogs).orderBy(asc4(auditLogs.id));
  const infos = await db.select().from(productInfo).orderBy(asc4(productInfo.id));
  const vs = await db.select().from(vouches).orderBy(asc4(vouches.id));
  const byId = new Map(items.map((i) => [i.id, i]));
  const body = {
    format: "seershop-vault-backup",
    version: 2,
    exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
    catalog: items.map((i) => ({ category: i.category, product: i.product, tier: i.tier, sort: i.sort, price: i.price, hidden: i.hidden, stockMode: i.stockMode, discordStock: i.discordStock, webShow: i.webShow, discordShow: i.discordShow, bundleOf: i.bundleOf, bundleQty: i.bundleQty })),
    productInfo: infos.map((i) => ({ category: i.category, product: i.product, summary: i.summary, features: i.features, warranty: i.warranty, hidden: i.hidden })),
    vouches: vs.map((v) => ({ ...v })),
    keys: keys.map((k) => {
      const i = byId.get(k.itemId);
      return {
        category: i.category,
        product: i.product,
        tier: i.tier,
        value: k.value,
        addedBy: k.addedBy,
        dispensedLogId: k.dispensedLogId,
        dispensedAt: k.dispensedAt,
        createdAt: k.createdAt
      };
    }),
    logs: logs.map((l) => ({ ...l }))
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="seershop-vault-backup.json"`,
      "Cache-Control": "no-store"
    }
  });
}
function chunks(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}
var date = (v) => v ? new Date(String(v)) : null;
async function handleImport(req, me) {
  const b = await req.json().catch(() => null);
  if (!b || b.format !== "seershop-vault-backup" || !Array.isArray(b.catalog) || !Array.isArray(b.keys) || !Array.isArray(b.logs)) {
    throw new HttpError(400, "That isn't a Vault backup file.");
  }
  const catalog = b.catalog.map((c) => ({
    category: str(c.category, "Category", 60),
    product: str(c.product, "Product", 80),
    tier: str(c.tier, "Tier", 40),
    sort: Number.isInteger(c.sort) ? c.sort : 0,
    price: priceOf(c.price) ?? null,
    hidden: !!c.hidden,
    stockMode: STOCK_MODES.includes(c.stockMode) ? c.stockMode : "auto",
    discordStock: c.discordStock !== false,
    webShow: webShowOk(c.webShow) ? c.webShow : "instock",
    discordShow: SHOW_MODES.includes(c.discordShow) ? c.discordShow : c.discordStock === false ? "price" : "stock",
    bundleOf: typeof c.bundleOf === "string" && c.bundleOf ? c.bundleOf : null,
    bundleQty: Number.isInteger(c.bundleQty) && c.bundleQty > 1 ? c.bundleQty : null
  }));
  const infos = (Array.isArray(b.productInfo) ? b.productInfo : []).map((i) => ({
    category: str(i.category, "Category", 60),
    product: str(i.product, "Product", 80),
    summary: String(i.summary || "").slice(0, 300),
    features: String(i.features || "").slice(0, 4e3),
    warranty: String(i.warranty || "").slice(0, 1500),
    hidden: !!i.hidden
  }));
  const logs = b.logs.map((l) => {
    if (!Number.isInteger(l.id)) throw new HttpError(400, "Backup has a log entry without an id.");
    return {
      id: l.id,
      type: String(l.type || "RESTOCK"),
      item: String(l.item || ""),
      qty: Number(l.qty) || 0,
      recipient: String(l.recipient ?? "\u2014"),
      note: String(l.note ?? "None"),
      admin: String(l.admin || "unknown"),
      unit: l.unit != null ? String(l.unit) : null,
      price: l.price != null ? String(l.price) : null,
      channelId: l.channelId ?? null,
      discordOk: l.discordOk ?? null,
      code: typeof l.code === "string" && /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(l.code) ? l.code : null,
      createdAt: date(l.createdAt) || /* @__PURE__ */ new Date()
    };
  });
  const logIds = new Set(logs.map((l) => l.id));
  const vouchRows = (Array.isArray(b.vouches) ? b.vouches : []).filter((v) => logIds.has(v.orderLogId) && Number.isInteger(v.stars)).map((v) => ({
    orderLogId: v.orderLogId,
    discordUserId: String(v.discordUserId || ""),
    customerName: String(v.customerName || "Customer"),
    avatarUrl: v.avatarUrl ?? null,
    stars: Math.min(5, Math.max(1, v.stars)),
    review: String(v.review || ""),
    item: String(v.item || ""),
    messageId: v.messageId ?? null,
    createdAt: date(v.createdAt) || /* @__PURE__ */ new Date()
  }));
  await db.transaction(async (tx) => {
    await tx.delete(vouches);
    await tx.delete(stockKeys);
    await tx.delete(auditLogs);
    await tx.delete(catalogItems);
    await tx.delete(productInfo);
    for (const part of chunks(infos, 500)) await tx.insert(productInfo).values(part).onConflictDoNothing();
    const idByKey = /* @__PURE__ */ new Map();
    for (const part of chunks(catalog, 500)) {
      const rows = await tx.insert(catalogItems).values(part).onConflictDoNothing().returning();
      for (const r of rows) idByKey.set(`${r.category}\0${r.product}\0${r.tier}`, r.id);
    }
    for (const part of chunks(logs, 500)) await tx.insert(auditLogs).values(part);
    const keyRows = b.keys.map((k) => {
      const itemId = idByKey.get(`${k.category}\0${k.product}\0${k.tier}`);
      if (!itemId) throw new HttpError(400, "Backup has a key for a product that isn't in its catalog.");
      const value = typeof k.value === "string" ? k.value : "";
      if (!value) throw new HttpError(400, "Backup has an empty key.");
      return {
        itemId,
        value,
        addedBy: String(k.addedBy || "import"),
        dispensedLogId: Number.isInteger(k.dispensedLogId) && logIds.has(k.dispensedLogId) ? k.dispensedLogId : null,
        dispensedAt: date(k.dispensedAt),
        createdAt: date(k.createdAt) || /* @__PURE__ */ new Date()
      };
    });
    for (const part of chunks(keyRows, 500)) await tx.insert(stockKeys).values(part).onConflictDoNothing();
    for (const part of chunks(vouchRows, 500)) await tx.insert(vouches).values(part).onConflictDoNothing();
    await tx.insert(auditLogs).values({ type: "IMPORT", item: "Backup restored", admin: me, note: `${catalog.length} tiers, ${keyRows.length} keys` });
  });
  return json({ ok: true });
}

// ============================================================================
// Added Dec 2026: ticket threads, transcripts, reward codes, website/Discord
// settings, per-admin permissions.
// ============================================================================

// ---------- Settings stored as JSON ----------
async function getJsonSetting(key, fallback) {
  const raw = await getSetting(key);
  if (!raw) return fallback;
  try { return { ...fallback, ...JSON.parse(raw) }; } catch { return fallback; }
}

// ---------- How a tier's stock shows on the website and in Discord ----------
// What a tier shows. "In stock" and "Available" switch to "Out of stock" / "Unavailable" by themselves
// when the tier runs out; the other three are fixed and stop website orders. "Price only" is Discord only.
// The older values (count, stock, restock, avail) still read correctly.
var SHOW_MODES = ["instock", "outofstock", "restocking", "available", "unavailable", "price", "count", "stock", "restock", "avail"];
var SHOW_FIXED = { outofstock: "Out of stock", restocking: "Restocking", unavailable: "Unavailable" };
var showBlocks = (mode) => !!SHOW_FIXED[mode];
var webShowOk = (mode) => SHOW_MODES.includes(mode) && mode !== "price";
function showLabel(mode, inStock, available, stockMode) {
  if (mode === "price") return null;
  if (SHOW_FIXED[mode]) return SHOW_FIXED[mode];
  if (mode === "available" || mode === "avail") return inStock ? "Available" : "Unavailable";
  if (mode === "restock") return inStock ? "In stock" : "Restocking";
  if (mode === "count") return inStock ? (stockMode === "in" ? "In stock" : `${available} in stock`) : "Out of stock";
  return inStock ? "In stock" : "Out of stock";
}

// ---------- Tickets: private threads in a text channel per kind ----------
var TICKET_KINDS = { checkout: "Checkout", inquiry: "Inquiries", concern: "Concerns", giveaway: "Giveaways", warranty: "Warranty", reseller: "Reseller deals", partner: "Partnerships" };
var TICKET_WELCOME = {
  checkout: DEFAULT_WELCOME,
  inquiry: "Thanks for reaching out! Tell us what you need and a staff member will reply here.",
  concern: "Sorry you're having trouble. Describe the problem (and your Transaction ID if it's about an order), and staff will help you here.",
  giveaway: "Congratulations! The bot checked the winner list, so there's nothing to prove. Staff will hand out your prize here.",
  warranty: "Sorry it stopped working. Send a screenshot of the problem here and staff will check your warranty and replace it if it's covered.",
  reseller: "Thanks for your offer! A staff member will go through your package with you here. Counter-offers, payment and delivery are all arranged in this thread.",
  partner: "Thanks for applying! We'll check your server and talk about the terms with you here. Nothing is posted until both sides agree."
};
async function ticketSettings() {
  const kinds = Object.keys(TICKET_KINDS);
  const [role, ...vals] = await Promise.all([
    getSetting("checkout_staff_role_id"),
    ...kinds.map((k) => getSetting(`ticket_channel_${k}`)),
    ...kinds.map((k) => getSetting(k === "checkout" ? "checkout_welcome" : `ticket_welcome_${k}`))
  ]);
  const channels = {}, welcome = {};
  kinds.forEach((k, i) => {
    channels[k] = isId2(vals[i]) ? vals[i] : null;
    welcome[k] = vals[kinds.length + i] || TICKET_WELCOME[k];
  });
  channels.partner = channels.partner || channels.reseller || channels.inquiry || channels.checkout; // until it gets its own channel
  return { staffRoleId: isId2(role) ? role : null, channels, welcome };
}
var KIND_SLUG = { checkout: "order", reseller: "reseller", inquiry: "question", concern: "concern", warranty: "warranty", giveaway: "giveaway", partner: "partner" };
var threadName = (kind, username, status = "pending") =>
  cut(`${STATUS_DOT[status] || STATUS_DOT.pending} ${KIND_SLUG[kind] || kind}-${String(username).toLowerCase().replace(/[^a-z0-9_.-]+/g, "-")}`, 95);
// Creates a private thread only the customer and staff can see. Returns null when no channel is set for this kind.
async function openThreadTicket(kind, member, subject, orderRef, hereId, opt = {}) {
  const cfg = await ticketSettings();
  // The ticket channel for this kind; if none is set, the channel the ticket button was pressed in,
  // then the website-orders channel or any other ticket channel. Tickets are always private threads.
  let parent = cfg.channels[kind];
  if (!parent && hereId) {
    const ch = await discordGet(`/channels/${hereId}`).catch(() => null);
    if (ch?.status === 200) parent = [10, 11, 12].includes(ch.data?.type) ? String(ch.data.parent_id || "") : ch.data?.type === 0 ? hereId : null;
  }
  if (!parent) parent = await getOrderChannelId() || Object.values(cfg.channels).find(Boolean) || null;
  if (!parent) return null;
  const r = await discordSend("POST", `/channels/${parent}/threads`, {
    name: threadName(kind, member.username, "pending"),
    type: 12,
    invitable: false,
    auto_archive_duration: 10080
  });
  if (!r.ok || !r.data?.id) {
    console.error("ticket thread failed", r.status, r.data?.message);
    throw new HttpError(502, r.status === 403
      ? "The bot can't create private threads in the ticket channel. Give it Create Private Threads, Send Messages in Threads and Manage Threads there."
      : "We couldn't open your ticket in Discord. Please try again in a minute.");
  }
  const threadId = String(r.data.id);
  const add = await discordSend("PUT", `/channels/${threadId}/thread-members/${member.id}`);
  if (!add.ok) console.error("ticket: couldn't add member", add.status, add.data?.message);
  const [row] = await db.insert(tickets).values({
    kind, threadId, parentId: parent, userId: member.id, userName: member.username, subject: (subject || "").slice(0, 400), orderRef: orderRef || null
  }).returning();
  // Orders have their own DM and staff steps. All staff are added here and mentioned in the order's first message.
  if (opt.order) {
    await Promise.all((await allStaff(member.id)).slice(0, 6).map((id) => discordSend("PUT", `/channels/${threadId}/thread-members/${id}`)));
    return { threadId, ticket: row, cfg: { ...cfg, staffIds: [] } };
  }
  await ticketOpenDm(row).catch((e) => console.error("ticket dm", e));
  // Staff are mentioned by name in the opening message (a role ping can't pull them into a private thread).
  const ping = opt.ping || (await ticketForm(kind).catch(() => ({}))).ping || "all", team = await staffPeople();
  const staffIds = (team.set ? (await staffPing(ping)).users : ping === "none" ? [] : await staffMemberIds(cfg.staffRoleId).catch(() => [])).filter((id) => id !== String(member.id));
  return { threadId, ticket: row, cfg: { ...cfg, staffIds } };
}
// Everyone on the staff list (or with the staff role when there is no list), except the customer.
async function allStaff(customerId) {
  const p = await staffPeople(), ids = p.set ? p.list.map((x) => x.id) : p.role ? await staffMemberIds(p.role).catch(() => []) : [];
  return ids.filter((id) => id !== String(customerId)).slice(0, 40);
}
// Members with the staff role (cached 10 minutes). Needs "Server Members Intent" on in the Developer Portal → Bot.
async function staffMemberIds(roleId) {
  if (!roleId) return [];
  const cached = await getJsonSetting("staff_ids_cache", null).catch(() => null);
  if (cached && cached.role === roleId && Date.now() - cached.at < 10 * 6e4) return cached.ids || [];
  const guild = await shopGuildId().catch(() => null);
  if (!guild) return [];
  const r = await discordGet(`/guilds/${guild}/members?limit=1000`);
  if (r.status !== 200 || !Array.isArray(r.data)) { console.error("staff list", r.status, r.data?.message); return cached?.role === roleId ? cached.ids || [] : []; }
  const ids = r.data.filter((m) => !m.user?.bot && (m.roles || []).includes(roleId)).map((m) => String(m.user.id)).slice(0, 40);
  await setSetting("staff_ids_cache", JSON.stringify({ role: roleId, at: Date.now(), ids }));
  return ids;
}
// The customer gets a DM with the ticket's details and a button to it (Discord settings → Tickets can turn this off).
async function ticketOpenDm(t) {
  if (!(await opsSettings()).dmTicket) return;
  const guild = await shopGuildId();
  const fields = [{ name: "Type", value: TICKET_KINDS[t.kind] || "Support", inline: true }];
  if (t.orderRef) {
    const [o] = await db.select().from(shopOrders).where(eq8(shopOrders.ref, t.orderRef)).limit(1);
    if (o) {
      fields.push({ name: "Order", value: `\`${o.ref}\``, inline: true }, { name: "Status", value: orderStatusLabel(o).replace(EMOJI_RE, ""), inline: true });
      const items = (o.items || []).slice(0, 10).map((l) => `- ${l.product} \xB7 ${l.tier}${l.qty > 1 ? ` \xD7 ${l.qty}` : ""}`).join("\n");
      if (items) fields.push({ name: "Items", value: cut(items, 1024), inline: false });
      fields.push({ name: "Total", value: pesoShort(Number(o.total)), inline: true });
    }
  } else if (t.subject) fields.push({ name: t.kind === "giveaway" ? "Prize" : "Subject", value: cut(t.subject, 1024), inline: false });
  await dmUser(t.userId, {
    embeds: [{ title: await tx("dm_ticket_title"), description: (await tx("dm_ticket_text")).replace(/Tap (\*\*)?Go to my ticket/i, "Press $1View ticket"), color: BRAND_COLOR, fields, timestamp: (/* @__PURE__ */ new Date()).toISOString() }],
    components: guild ? ticketRow(guild, t.threadId) : []
  });
}
// Order tickets show where the order is: Pending until everything is delivered, then Delivered (or Cancelled).
function orderStatus(o) {
  if (o.status === "cancelled") return "cancelled";
  if (o.status === "refunded") return "refunded";
  const items = Array.isArray(o.items) ? o.items : [];
  return o.status === "completed" || items.length && items.every((l) => l.delivered) ? "delivered" : "pending";
}
function orderStatusLabel(o) {
  const st = orderStatus(o), items = Array.isArray(o.items) ? o.items : [], done = items.filter((l) => l.delivered).length;
  return st === "delivered" ? "\u{1F7E2} Delivered" : st === "cancelled" ? "\u26AA Cancelled" : st === "refunded" ? "\u{1F535} Refunded" : `\u{1F7E1} Pending${done && items.length > 1 ? ` (${done} of ${items.length} delivered)` : ""}`;
}
var STATUS_DOT = { pending: "\u{1F7E1}", delivered: "\u{1F7E2}", cancelled: "\u26AA", refunded: "\u{1F535}", open: "\u{1F7E1}", done: "\u{1F7E2}", declined: "\u26AA" };
// The warranty rule shown in completed messages and delivery DMs.
async function warrantyNotice(items) {
  const cfg = await warrantySettings();
  const ws = items.map((l) => warrantyFor(cfg, l.category, l.product, l.tier)).filter((w) => !w.none && w.days);
  return ws.length ? await tx("warranty_line", { days: Math.min(...ws.map((w) => w.days)) }) : "";
}
async function orderCompleteMessage({ userId, items, total, subtotal, discount, code, ref, orderRef: oref }) {
  const w = await warrantyNotice(items);
  const opti = items.some((l) => l.category === OPTI_CATEGORY), others = items.some((l) => l.category !== OPTI_CATEGORY);
  const list = items.slice(0, 15).map((l) => `- ${l.product}${l.tier ? ` \xB7 ${l.tier}` : ""}${l.qty > 1 ? ` \xD7 ${l.qty}` : ""}`).join("\n");
  const fields = [{ name: "Items", value: cut(list || "-", 1024), inline: false }];
  if (Number(discount) > 0) fields.push({ name: "Subtotal", value: peso(subtotal), inline: true }, { name: "Discount", value: `\u2212${peso(discount)}`, inline: true });
  fields.push({ name: "Total paid", value: `**${peso(total)}**`, inline: true }, { name: "Transaction ID", value: `\`${ref}\``, inline: true });
  if (oref) fields.push({ name: "Order", value: `\`${oref}\``, inline: true });
  return {
    content: `<@${userId}>`,
    allowed_mentions: { users: [userId] },
    embeds: [{
      title: await tx("done_title"), color: 3066993,
      description: [await tx("st_delivered"), ...w ? ["---", "### Warranty", w] : [], "---", ...others ? [await tx("vouch_note")] : [], ...opti ? [await tx("opti_review")] : []].join("\n"),
      fields
    }],
    components: others ? [{ type: 1, components: [{ type: 2, style: 1, label: "Leave a vouch", custom_id: `vouch:open:${code}` }] }] : []
  };
}
async function syncOrderTicket(orderId, before, code) {
  const [o] = await db.select().from(shopOrders).where(eq8(shopOrders.id, orderId)).limit(1);
  if (!o || !o.ticketId) return;
  const [t] = await db.select().from(tickets).where(eq8(tickets.id, o.ticketId)).limit(1);
  if (!t?.threadId) return;
  const st = orderStatus(o), fl = flowOf(o);
  if (fl && st !== "pending" && fl.stage !== "done") { await patchFlow(o.id, { stage: "done", due: 0 }); if (fl.staff) await dropButtonsAt(fl.staff); if (st === "cancelled") await giveCouponBack(o).catch(() => {}); }
  // Discord allows only 2 renames per 10 minutes, so the name changes only when the status does.
  if (before ? before !== st : st !== "pending") await discordSend("PATCH", `/channels/${t.threadId}`, { name: threadName(t.kind, t.userName, st) }).catch(() => {});
  if (fl) await todoSync().catch((e) => console.error("to do list", e));
  if (before && before !== st && st === "delivered") {
    const items = Array.isArray(o.items) ? o.items : [];
    // In a mixed order the vouch button must open a product's delivery, not the PC Optimization one.
    let vcode = code || o.ref;
    if (items.some((l) => l.category === OPTI_CATEGORY)) {
      const [d] = await db.select({ code: auditLogs.code }).from(auditLogs).where(and4(eq8(auditLogs.webOrderId, o.id), salesOnly())).orderBy(desc3(auditLogs.id)).limit(1);
      if (d?.code) vcode = d.code;
    }
    await discordSend("POST", `/channels/${t.threadId}/messages`, await orderCompleteMessage({ userId: o.discordUserId || t.userId, items, total: Number(o.total), subtotal: Number(o.subtotal ?? o.total), discount: Number(o.discount || 0), code: vcode, ref: code || o.ref, orderRef: o.ref }));
    return;
  }
  if (before && before !== st && st !== "pending") await discordSend("POST", `/channels/${t.threadId}/messages`, { embeds: [{ title: orderStatusLabel(o), description: await tx(st === "delivered" ? "st_delivered" : st === "refunded" ? "st_refunded" : "st_cancelled"), color: st === "delivered" ? 3066993 : st === "refunded" ? 3447003 : 9807270, fields: [{ name: "Order", value: `\`${o.ref}\``, inline: true }] }], allowed_mentions: { parse: [] } }).catch(() => {});
}
// One embed per ticket: Subject, Details (when given) and Customer.
function ticketEmbed(t, details, title, form) {
  const fields = [];
  // A filled-in form shows each answer under its own label; other tickets show their subject.
  if (form) fields.push(...form);
  else if (t.subject) fields.push({ name: t.kind === "giveaway" ? "Giveaway" : t.kind === "warranty" ? "Problem" : "Subject", value: cut(t.subject, 1024), inline: false });
  if (details) fields.push({ name: "Details", value: cut(details, 1024), inline: false });
  fields.push({ name: t.kind === "partner" ? "Member" : "Customer", value: `<@${t.userId}>`, inline: false });
  return {
    title: title || `${TICKET_KINDS[t.kind] || "Support"} ticket`,
    color: BRAND_COLOR,
    fields,
    footer: { text: `Ticket #${t.id} \xB7 only you and staff can see this thread` },
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function ticketOpenMessage(t, cfg, details, form) {
  const role = cfg.staffRoleId, staff = (cfg.staffIds || []).slice(0, 40);
  // One line of mentions: the customer, then every staff member (or the staff role when the list isn't available).
  const pings = [`<@${t.userId}>`, ...staff.length ? staff.map((id) => `<@${id}>`) : role ? [`<@&${role}>`] : []].join(" ");
  const e = ticketEmbed(t, details, form ? { concern: "New concern", reseller: "New reseller offer", partner: "New partnership application", warranty: "New warranty claim" }[t.kind] || "New question" : void 0, form);
  let welcome = cfg.welcome[t.kind] || "";
  // They already explained it in the form, so the standard first line doesn't ask again.
  if (form && t.kind !== "partner" && welcome === TICKET_WELCOME[t.kind]) welcome = t.kind === "concern" ? "Sorry you're having trouble. Staff will help you here. You can add screenshots below." : t.kind === "reseller" ? "Thanks for your offer! We'll check it and reply here." : "Thanks for asking! A staff member will reply here.";
  return {
    content: pings,
    allowed_mentions: { users: [t.userId, ...staff], roles: !staff.length && role ? [role] : [] },
    embeds: [welcome ? { ...e, description: welcome } : e],
    components: []
  };
}
// Messages in the newer layout have no embeds; read their boxes back as one embed each (dividers become "---").
function v2AsEmbeds(m) {
  const texts = (list) => (list || []).flatMap((c) => c.type === 10 ? [c.content] : c.type === 14 ? ["---"] : c.type === 9 ? texts(c.components) : []);
  return (m.components || []).filter((c) => c.type === 17).map((c) => ({ description: texts(c.components).join("\n").replace(/\n?---\n?/g, "\n---\n"), color: c.accent_color }));
}
var msgView = (m) => ({
  id: String(m.id),
  at: m.timestamp,
  time: manilaTime(new Date(m.timestamp)),
  author: { id: String(m.author?.id || ""), name: String(m.author?.global_name || m.author?.username || "Unknown"), bot: !!m.author?.bot, avatar: avatarUrl(m.author) },
  content: String(m.content || ""),
  embeds: (m.embeds && m.embeds.length ? m.embeds : v2AsEmbeds(m)).map((e) => { const h = !e.title && /^#{1,3} [^\n]+/.exec(e.description || ""); return { ...e, title: h ? h[0].replace(/^#{1,3} /, "") : e.title, description: h ? (e.description || "").slice(h[0].length).replace(/^\n/, "") : e.description }; }).map((e) => ({ title: e.title || "", description: e.description || "", color: e.color != null ? "#" + Number(e.color).toString(16).padStart(6, "0") : null, image: e.image?.url || null, footer: e.footer?.text || "", fields: (e.fields || []).map((f) => ({ name: f.name, value: f.value })) })),
  attachments: (m.attachments || []).map((a) => ({ name: a.filename, url: a.url })),
  system: m.type !== 0 && m.type !== 19
});
// Up to 1,000 messages, oldest first.
// Discord sends bots blank text for members' messages unless Message Content Intent is on.
function chatIssue(msgs) {
  const people = msgs.filter((m) => !m.author?.bot && !m.system);
  if (people.length && people.every((m) => !m.content && !(m.embeds || []).length && !(m.attachments || m.files || []).length))
    return "Customer messages show up blank because Discord is hiding them from the bot. Turn on Message Content Intent: Discord Developer Portal, your app, Bot, Privileged Gateway Intents, then save. New messages show straight away.";
  return null;
}
// strict: null when the thread is gone, and an error when Discord didn't answer, so a ticket is never removed unsaved.
async function fetchMessages(channelId, pages = 10, strict = false) {
  const out = [];
  let before = "";
  for (let p = 0; p < pages; p++) {
    const r = await discordGet(`/channels/${channelId}/messages?limit=100${before ? `&before=${before}` : ""}`);
    if (strict && r.status === 404) return null;
    if (strict && (r.status !== 200 || !Array.isArray(r.data))) throw new HttpError(502, r.status === 403 ? "The bot can't read this ticket, so it stays open. In Discord, give the bot View Channel and Read Message History in the ticket channel, then close it again." : "Discord didn't answer, so the ticket stays open. Please try again in a minute.");
    if (r.status !== 200 || !Array.isArray(r.data) || !r.data.length) break;
    out.push(...r.data);
    if (r.data.length < 100) break;
    before = r.data[r.data.length - 1].id;
  }
  return out.reverse().map(msgView);
}
// Keys never stay readable in a saved transcript: only the last 4 characters are kept.
async function hideKeys(orderId, threadId, list) {
  const logs = await db.select({ id: auditLogs.id }).from(auditLogs).where(and4(eq8(auditLogs.type, "DISPENSE"), orderId ? or(eq8(auditLogs.webOrderId, orderId), eq8(auditLogs.channelId, threadId)) : eq8(auditLogs.channelId, threadId))).limit(50);
  const keys = logs.length ? (await db.select({ value: stockKeys.value }).from(stockKeys).where(inArray(stockKeys.dispensedLogId, logs.map((l) => l.id)))).map((k) => k.value).filter((v) => v && v.length >= 4).sort((a, b) => b.length - a.length) : [];
  const m = (t) => { let x = String(t || ""); for (const k of keys) if (x.includes(k)) x = x.split(k).join(`(hidden) ${k.length > 8 ? k.slice(-4) : ""}`.trim()); return x; };
  return list.map((x) => ({ ...x, content: m(x.content), embeds: (x.embeds || []).map((e) => ({ ...e, title: m(e.title), description: m(e.description), ...e.fields ? { fields: e.fields.map((f) => ({ ...f, value: m(f.value) })) } : {} })), attachments: (x.attachments || []).filter((a) => !(x.author?.bot && /^order-.+\.txt$/.test(a.name || ""))) }));
}
async function closeTicket(id, by, { quiet = false, kept = false, say = "" } = {}) {
  const [t] = await db.select().from(tickets).where(eq8(tickets.id, id)).limit(1);
  if (!t) throw new HttpError(404, "That ticket no longer exists.");
  // Closed before, but still in Discord (the bot wasn't allowed to remove it then): only the removal is left.
  if (t.status === "closed") { if (t.threadId) await removeThread(t.threadId); return t; }
  const [order] = await db.select().from(shopOrders).where(eq8(shopOrders.ticketId, t.id)).limit(1);
  let transcript = Array.isArray(t.transcript) ? t.transcript : [], note = {};
  if (t.threadId) {
    note = (await ticketNotes())[t.id] || {};
    const st = note.st, live = (await fetchMessages(t.threadId, 10, true))?.filter((m) => m.id !== st);
    if (live) {
      transcript = await hideKeys(order?.id, t.threadId, live).catch((e) => { console.error("hide keys", e); return null; });
      if (!transcript) throw new HttpError(502, "The conversation couldn't be saved, so the ticket stays open. Please try again in a minute.");
      transcript = await keepFiles(t.id, transcript).catch(() => transcript);
      // Saved first. The thread is only removed after that.
      await db.update(tickets).set({ transcript }).where(eq8(tickets.id, id));
      await removeThread(t.threadId);
    }
  }
  const [row] = await db.update(tickets).set({ status: "closed", closedAt: /* @__PURE__ */ new Date(), closedBy: by }).where(eq8(tickets.id, id)).returning();
  await db.update(shopOrders).set({ channelId: null }).where(eq8(shopOrders.ticketId, t.id));
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Ticket #${t.id} (${TICKET_KINDS[t.kind] || t.kind})`, admin: by, note: `Closed, transcript of ${transcript.length} message(s) saved` });
  // Orders already sent their own messages.
  if (order && flowOf(order)) { if (!quiet) await orderClosed(order, by, t, transcript.length, kept || order.status === "open").catch((e) => console.error("staff closed post", e)); }
  else {
    await ticketClosedDm(t, by, say).catch((e) => console.error("ticket closed dm", e));
    if (note.dv && (await staffChannels()).own) await todoFinished(`**${md(todoName(t.userName))}**, ${md(cut(note.dv.what || "", 200))}`, `Delivered by ${md(note.dv.by || by)}`, GREEN90, t.id).catch((e) => console.error("finished order", e));
    await todoSync().catch((e) => console.error("to do list", e));
  }
  return row;
}
// Deletes the thread. If the bot isn't allowed to, the ticket stays open and staff are told what to turn on.
async function removeThread(threadId) {
  const del = await discordSend("DELETE", `/channels/${threadId}`);
  if (del.ok || del.status === 404) return;
  if (del.status !== 403) throw new HttpError(502, "The conversation is saved, but Discord didn't remove the ticket. Please try again in a minute.");
  throw new HttpError(403, "The conversation is saved, but the bot isn't allowed to remove this ticket. In Discord, open the ticket channel, Edit Channel, Permissions, choose the bot's role and turn on Manage Threads. Then close the ticket again.");
}
async function ticketClosedDm(t, by, say = "") {
  if (!say && !(await opsSettings()).dmTicket) return;
  const lines = [say || await tx("dm_closed_text"), "---", `**Ticket:** ${TICKET_KINDS[t.kind] || "Support"} #${t.id}`];
  if (t.orderRef) lines.push(`**Order:** \`${t.orderRef}\``);
  lines.push(`**Opened:** <t:${Math.floor(new Date(t.createdAt).getTime() / 1e3)}:f>`, `**Closed by:** ${by}`);
  await dmUser(t.userId, {
    embeds: [{ title: await tx("dm_closed_title"), color: BRAND_COLOR, description: lines.join("\n"), ...oauthReady() ? { footer: { text: await tx("dm_account") } } : {} }],
    ...oauthReady() ? { components: [{ type: 1, components: [{ type: 2, style: 5, label: "My account", url: `${siteUrl()}/account` }] }] } : {}
  });
}
function isStaffMember(i, staffRoleId) {
  const perms = BigInt(i.member?.permissions || "0");
  const roles = Array.isArray(i.member?.roles) ? i.member.roles : [];
  return (perms & ADMINISTRATOR) !== 0n || (perms & MANAGE_CHANNELS) !== 0n || (1n << 34n & perms) !== 0n || !!staffRoleId && roles.includes(staffRoleId);
}

// ---------- Reward codes: one per order after a vouch, one per 30 days of boosting ----------
var REWARD_DEFAULT = { on: false, kind: "percent", value: 10, cap: null, min: 200, days: 14, noOpti: false };
// Boost codes: 20% off for every boost, capped at P300, not for PC Optimization.
var BOOST_DEFAULT = { ...REWARD_DEFAULT, value: 20, cap: 300, noOpti: true };
var BOOST_PERIOD = 30 * 864e5;
var rewardSettings = async (kind) => ({ ...kind === "boost" ? BOOST_DEFAULT : REWARD_DEFAULT, ...await getJsonSetting(`reward_${kind}`, {}) || {} });
function rewardText(c) {
  const bits = [codeLabel(c)];
  if (c.expiresAt) bits.push(`valid until ${manilaTime(c.expiresAt)}`);
  return bits.join(" \xB7 ");
}
// Gives the user a one-time code, once per (kind, user, sourceKey). Returns { code } or { already } or null when turned off.
async function issueReward(kind, userId, sourceKey, own = null) {
  const cfg = { ...await rewardSettings(kind), ...own || {} };
  if (!cfg.on || !(Number(cfg.value) > 0)) return null;
  const prefix = kind === "vouch" ? "THANKS-" : "BOOST-";
  let code = "";
  for (let t = 0; t < 5 && !code; t++) {
    const c = prefix + newOrderCode().replace(/-/g, "").slice(0, 6);
    const [hit] = await db.select({ id: discountCodes.id }).from(discountCodes).where(eq8(discountCodes.code, c)).limit(1);
    if (!hit) code = c;
  }
  if (!code) throw new Error("no free code");
  try {
    await db.insert(rewards).values({ kind, userId, sourceKey, code });
  } catch {
    return { already: true };
  }
  const value = Math.min(cfg.kind === "amount" ? 1e7 : 100, Math.max(0, Number(cfg.value)));
  const [row] = await db.insert(discountCodes).values({
    code,
    kind: cfg.kind === "amount" ? "amount" : "percent",
    value: value.toFixed(2),
    minPurchase: Number(cfg.min) > 0 ? Number(cfg.min).toFixed(2) : null,
    maxDiscount: cfg.kind !== "amount" && Number(cfg.cap) > 0 ? Number(cfg.cap).toFixed(2) : null,
    products: cfg.noOpti ? [`!${OPTI_CATEGORY}\n*`] : [],
    expiresAt: Number(cfg.days) > 0 ? new Date(Date.now() + Number(cfg.days) * 864e5) : null,
    maxUses: 1,
    active: true,
    createdBy: "Discord bot",
    userId,
    source: kind
  }).returning();
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Discount code ${code}`, admin: "Discord bot", note: `${kind === "vouch" ? "Vouch" : "Boost"} reward for user ${userId}` });
  return { code: row };
}
async function dmUser(userId, payload) {
  let raw = JSON.stringify(payload);
  if (raw.includes("<@&")) {
    const r = await shopGuildId().then((g) => discordGet(`/guilds/${g}/roles`)).catch(() => null);
    const names = new Map((Array.isArray(r?.data) ? r.data : []).map((x) => [String(x.id), x.name]));
    raw = raw.replace(/<@&(\d+)>/g, (m, id) => `**${JSON.stringify(names.get(id) || "member").slice(1, -1)}**`);
    payload = JSON.parse(raw);
  }
  const ch = await discordSend("POST", "/users/@me/channels", { recipient_id: userId });
  if (!ch.ok || !ch.data?.id) return false;
  const r = await discordSend("POST", `/channels/${ch.data.id}/messages`, { allowed_mentions: { parse: [] }, ...payload });
  return r.ok;
}
// ---------- Server boosts: 1 code per boost, one more every 30 days of continuous boosting ----------
// Boosts are read from Discord's "X just boosted the server" messages in the boosts channel
// (the message says how many boosts were given). Someone who boosted before the bot was watching
// counts as 1 boost from the day they started. Stopping and boosting again restarts the 30 days.
var BOOST_MSG_TYPES = /* @__PURE__ */ new Set([8, 9, 10, 11]);
async function boostChannelId() {
  const v = await getSetting("boost_channel_id");
  if (isId2(v)) return v;
  try {
    const g = await discordGet(`/guilds/${await shopGuildId()}`);
    return isId2(g.data?.system_channel_id) ? String(g.data.system_channel_id) : null;
  } catch { return null; }
}
async function boostLog() {
  try { return { last: null, users: {}, told: {}, ...JSON.parse(await getSetting("boost_state") || "{}") }; } catch { return { last: null, users: {}, told: {} }; }
}
var boostRows = (userId) => db.select({ sourceKey: rewards.sourceKey, createdAt: rewards.createdAt }).from(rewards).where(and4(eq8(rewards.kind, "boost"), eq8(rewards.userId, userId)));
// ---------- Slash commands ----------
// Staff commands are hidden from members who can't Manage Messages. Server owners can also allow
// other roles in Discord: Server Settings, Integrations, the bot. The bot checks again when used.
var STAFF_PERMS = String(1 << 13);
var STAFF_CMDS = /* @__PURE__ */ new Set(["orders", "lowstock", "customer", "close"]);
var COMMANDS = [
  { name: "claim", description: "Claim your server boost reward codes" },
  { name: "codes", description: "See your unused reward codes" },
  { name: "shop", description: "Open the shop" },
  { name: "stock", description: "See what's in stock right now" },
  { name: "order", description: "Look up one of your orders", options: [{ type: 3, name: "transaction_id", description: "The 12-character code on your receipt, like K7QM-4X2P-9HTA", required: true, max_length: 20 }] },
  { name: "ticket", description: "Open a support ticket" },
  { name: "help", description: "See everything the bot can do" },
  // Staff only
  { name: "orders", description: "Staff: open website orders", staff: true },
  { name: "lowstock", description: "Staff: products running low", staff: true },
  { name: "customer", description: "Staff: a member's orders, vouches, codes and tickets", staff: true, options: [{ type: 6, name: "member", description: "The member", required: true }] },
  { name: "close", description: "Staff: close the ticket you're in (asks first, saves the transcript)", staff: true }
].map(({ staff, ...c }) => ({ type: 1, contexts: [0], ...c, ...staff ? { default_member_permissions: STAFF_PERMS } : {} }));
// ---------- Bot messages: every customer-facing reply has a default here and can be reworded in the Vault ----------
// [group, key, where it shows, default text, placeholders]
var BOT_TEXTS = [
  ["Tickets", "tk_opened", "After someone opens a ticket", "Your ticket is open: {ticket}", "{ticket}"],
  ["Tickets", "tk_already", "They already have an open ticket of that kind", "You already have an open {kind} ticket: {ticket}", "{kind} {ticket}"],
  ["Tickets", "tk_off", "That ticket type has no channel yet", "Tickets for this aren't set up yet. Please message a staff member.", ""],
  ["Tickets", "tk_blocked", "A blocked account presses a ticket button", "You can't open tickets with this account. If you think this is a mistake, message a staff member.", ""],
  ["Tickets", "tk_close_ask", "Someone presses Close", "The transcript is saved, then this ticket is removed.", ""],
  ["Tickets", "tk_close_who", "Someone else's ticket: Close pressed", "Only staff or the person who opened this ticket can close it.", ""],
  ["Tickets", "tk_closing", "While the ticket closes", "Closing this ticket…", ""],
  ["Giveaways", "gw_win", "Winners announcement", "Congratulations! You won **{prize}**.", "{winners} {prize}"],
  ["Giveaways", "gw_steps", "Winners announcement: how to claim", "1. Press **Claim prize**\n2. A private ticket opens for you\n3. Staff hand out your prize there", ""],
  ["Giveaways", "gw_after", "Small line under the claim deadline", "After that, the prize goes to someone else.", ""],
  ["Giveaways", "gw_all", "Ended post, once every winner has claimed", "All prizes have been claimed. Thanks for joining!", ""],
  ["Giveaways", "gw_none", "Ended post, when nobody joined", "Nobody joined this time.", ""],
  ["Giveaways", "gw_late", "A winner tries to claim after their time ran out", "Your claim time for {prizes} ended ({hours} hours), so the prize was rerolled.", "{prizes} {hours}"],
  ["Giveaways", "gw_opened", "A winner's claim ticket opened", "You're a verified winner of {prizes}. Your ticket is open: {ticket}", "{prizes} {ticket}"],
  ["Giveaways", "gw_not_winner", "Someone who didn't win presses Claim or Giveaway", "Only giveaway winners can open a giveaway ticket. When you win, the bot tags you in the winners announcement, and then this button works for you.", ""],
  ["Giveaways", "gw_claimed", "The prize was already claimed", "You've already claimed {prizes}. If something's wrong with your prize, open a Concern ticket.", "{prizes}"],
  ["Warranty", "wa_not_found", "Transaction ID not found", "We couldn't find that Transaction ID. Check your receipt and try again.", ""],
  ["Warranty", "wa_not_yours", "Transaction ID from another account", "That Transaction ID belongs to a different Discord account.", ""],
  ["Warranty", "wa_off", "Warranty claims have no channel yet", "Warranty claims aren't set up yet. Please message a staff member.", ""],
  ["Tickets", "dm_ticket_title", "DM when a ticket opens: title", "Your ticket is open", ""],
  ["Tickets", "dm_ticket_text", "DM when a ticket opens: text", "Staff will reply in your ticket. Press **View ticket** to open it.", ""],
  ["Orders", "done_title", "Last message in the ticket when the whole order is delivered: title", "Order completed", ""],
  ["Orders", "st_delivered", "Last message in the ticket when the whole order is delivered: text", "Everything in this order has been delivered. Thank you for buying from seershop!", ""],
  ["Orders", "warranty_line", "Warranty line in the completed message and delivery DM", "Your **{days}-day warranty** starts from delivery.", "{days}"],
  ["Orders", "vouch_note", "Note about vouching: completed message, delivery DM and vouch panel", "Vouching gives you the {customer} role, which lets you join exclusive giveaways.", "{customer}"],
  ["Orders", "st_cancelled", "Posted in the ticket when an order is cancelled", "This order was cancelled.", ""],
  ["Orders", "dm_title", "Delivery DM: title", "Your order is complete", ""],
  ["Orders", "dm_account", "Delivery and ticket-closed DMs: where to find everything", "Your purchase history, keys, account details and codes are always in **your account** on our website.", ""],
  ["Tickets", "dm_closed_title", "DM when a ticket is closed: title", "Your ticket is closed", ""],
  ["Tickets", "dm_closed_text", "DM when a ticket is closed: text", "Thanks for reaching out to seershop. Need anything else? Open a new ticket in our server anytime.", ""],
  ["Tickets", "pt_yes", "Partnership accepted: message in their ticket", "Welcome, {member}! You now have the {role} role.\nStaff will post what we agreed on.", "{member} {role}"],
  ["Tickets", "pt_no", "Partnership declined: DM", "Thanks for applying to be a seershop partner. We can't accept it right now, but you're welcome to apply again later.", ""],
  ["Orders", "dm_thanks", "Delivery DM: last line", "Press **Leave a vouch** in your ticket. Thanks for buying from seershop!", ""],
  ["Orders", "opti_review", "PC Optimization orders: asks for a review instead of a vouch", "Happy with your PC? Post your review in {reviews}. Thank you for trusting seershop!", "{reviews}"],
  ["Orders", "st_refunded", "Ticket message when an order is refunded", "Your payment for this order has been refunded.", ""],
  ["Orders", "order_bad", "/order with a Transaction ID in the wrong format", "That Transaction ID doesn't look right. It's the 12-character code on your receipt, like `K7QM-4X2P-9HTA`.", ""],
  ["Orders", "order_none", "/order finds nothing for them", "No order of yours has that Transaction ID. Check the receipt in your ticket.", ""],
  ["Stock", "stock_title", "/stock: title", "Stock right now", ""],
  ["Stock", "stock_legend", "/stock: the line under the list", "\u{1F7E2} more than 5 · \u{1F7E1} 5 or fewer · \u{1F534} out of stock", ""],
  ["Stock", "stock_empty", "/stock when nothing is listed", "Nothing is listed right now.", ""],
  ["Stock", "rs_title", "Restock alert: title", "Restocked: {product}", "{product}"],
  ["Stock", "rs_added", "Restock alert: amount line", "**+{count}** added", "{count}"],
  ["Stock", "rs_shop", "Restock alert: shop button", "View in shop", ""],
  ["Rewards", "bc_not_boosting", "/claim from someone who isn't boosting", "You're not boosting the server right now. Boost it, then use `/claim` to get your code.", ""],
  ["Rewards", "bc_claimed", "/claim when they already have their codes", "You've already claimed these codes.", ""],
  ["Rewards", "bc_off", "/claim while boost rewards are off", "Boost rewards aren't running right now.", ""]
];
var BOT_TEXT_DEFAULT = Object.fromEntries(BOT_TEXTS.map((x) => [x[1], x[3]]));
var botTextCache = { at: 0, v: {} };
async function botTexts() {
  if (Date.now() - botTextCache.at < 3e4) return botTextCache.v;
  const v = await Promise.race([getSetting("bot_texts").then((r) => { try { return JSON.parse(r || "{}") || {}; } catch { return {}; } }), new Promise((r) => setTimeout(() => r(null), 600))]).catch(() => null);
  if (v) botTextCache = { at: Date.now(), v };
  return v || botTextCache.v;
}
// {customer} = the role chosen for product vouches, {reviews} = the server's reviews channel. Both work in any bot text.
var reviewsChannel = { at: 0, id: null };
async function reviewsTag() {
  if (Date.now() - reviewsChannel.at > 6e5) {
    const r = await shopGuildId().then((g) => discordGet(`/guilds/${g}/channels`)).catch(() => null);
    if (r?.status === 200 && Array.isArray(r.data)) reviewsChannel = { at: Date.now(), id: r.data.find((c) => [0, 5, 15].includes(c.type) && /review/i.test(c.name))?.id || null };
  }
  return reviewsChannel.id ? `<#${reviewsChannel.id}>` : "our reviews channel";
}
async function tx(key, vars = {}) {
  const own = (await botTexts())[key];
  // A saved wording that still ties the warranty to a vouch is skipped, so the new default is used.
  const old = typeof own === "string" && /vouch/i.test(own) && /warrant/i.test(own);
  const t = typeof own === "string" && own.trim() && !old ? own : BOT_TEXT_DEFAULT[key] || "";
  if (t.includes("{customer}") && vars.customer == null) { const { customer } = await vouchRoles().catch(() => ({})); vars = { ...vars, customer: customer ? `<@&${customer}>` : "**Customer**" }; }
  if (t.includes("{reviews}") && vars.reviews == null) vars = { ...vars, reviews: await reviewsTag() };
  return t.replace(/\{(\w+)\}/g, (m, k) => vars[k] != null ? String(vars[k]) : m);
}
async function handleBotTextsGet() {
  return json({ place: await getSetting("logo_place") === "top" ? "top" : "bottom", texts: await getSetting("bot_texts").then((r) => { try { return JSON.parse(r || "{}") || {}; } catch { return {}; } }), list: BOT_TEXTS.map(([group, key, where, def, vars]) => ({ group, key, where, def, vars })) });
}
async function handleBotTextsSave(req, me) {
  const b = await req.json().catch(() => ({}));
  if (b.place) {
    logoPlace = b.place === "top" ? "top" : "bottom";
    await setSetting("logo_place", logoPlace);
    await db.insert(auditLogs).values({ type: "CATALOG", item: "Logo line in bot posts", admin: me, note: logoPlace === "top" ? "At the top" : "At the bottom" });
    return json({ ok: true, place: logoPlace });
  }
  const out = {};
  for (const [, key] of BOT_TEXTS) { const v = typeof b.texts?.[key] === "string" ? b.texts[key].trim().slice(0, 1500) : ""; if (v && v !== BOT_TEXT_DEFAULT[key]) out[key] = v; }
  await setSetting("bot_texts", JSON.stringify(out));
  botTextCache = { at: Date.now(), v: out };
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Bot messages", admin: me, note: `${Object.keys(out).length} reworded` });
  return json({ ok: true, texts: out });
}
// ---------- Pictures for posts and commands: uploaded in the Vault, served from the site so Discord can show them ----------
async function handleMediaUpload(req, me) {
  const b = await req.json().catch(() => ({}));
  const m = typeof b.image === "string" && b.image.match(/^data:image\/(webp|jpeg|png|gif);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) throw new HttpError(400, "Choose a JPG, PNG, WebP or GIF picture.");
  if (m[2].length * 0.75 > 1.5 * 1024 * 1024) throw new HttpError(400, "That picture is too big (max 1.5 MB after resizing). Try a smaller one.");
  const id = createHash("sha256").update(m[2]).digest("hex").slice(0, 16);
  if (!await getSetting(`media:${id}`)) {
    await setSetting(`media:${id}`, b.image);
    await db.insert(auditLogs).values({ type: "CATALOG", item: "Picture uploaded", admin: me, note: `For a Discord post (${Math.round(m[2].length * 0.75 / 1024)} KB)` });
  }
  return json({ ok: true, url: `${siteUrl()}/api/media/${id}.${m[1] === "jpeg" ? "jpg" : m[1]}` });
}
async function handleMediaGet(path) {
  const id = (path.match(/^\/api\/media\/([a-f0-9]{16})(?:\.\w+)?$/) || [])[1];
  const data = id ? await getSetting(`media:${id}`) : "";
  const m = typeof data === "string" && data.match(/^data:(image\/(?:webp|jpeg|png|gif));base64,(.+)$/);
  if (!m) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(Buffer.from(m[2], "base64"), { headers: { "Content-Type": m[1], "Cache-Control": "public, max-age=31536000, immutable" } });
}
// ---------- Background music for the website: songs uploaded in the Vault, played by visitors ----------
// A song is stored in pieces of 768 KB (Netlify functions answer at most 6 MB) and streamed with HTTP ranges.
var SONG_PIECE = 768 * 1024, SONG_MAX = 15 * 1024 * 1024;
var MUSIC_DEFAULT = { on: false, start: "tap", volume: 35, shuffle: false, songs: [] };
var musicSettings = () => getJsonSetting("site_music", MUSIC_DEFAULT);
var songId = (v) => /^[a-f0-9]{16}$/.test(String(v || "")) ? String(v) : null;
// A link is a YouTube video, a Spotify track/album/playlist/episode, or a direct audio file.
function songLink(url) {
  url = String(url || "").trim();
  let m = url.match(/^https:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i);
  if (m) return { kind: "yt", ref: m[1], url: `https://www.youtube.com/watch?v=${m[1]}` };
  m = url.match(/^https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode)\/([A-Za-z0-9]{10,32})/i);
  if (m) return { kind: "sp", ref: `spotify:${m[1].toLowerCase()}:${m[2]}`, url: `https://open.spotify.com/${m[1].toLowerCase()}/${m[2]}` };
  if (/^https:\/\/\S+$/i.test(url)) return { kind: "url", ref: null, url: url.slice(0, 500) };
  return null;
}
async function handleMusicLookup(req) {
  const b = await req.json().catch(() => ({}));
  const l = songLink(b.url);
  if (!l) throw new HttpError(400, "Paste a YouTube, Spotify or https:// audio link.");
  let title = "", artist = "", art = null;
  if (l.kind !== "url") {
    const o = l.kind === "yt" ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(l.url)}` : `https://open.spotify.com/oembed?url=${encodeURIComponent(l.url)}`;
    try {
      const r = await fetch(o, { signal: AbortSignal.timeout(5e3) });
      if (r.ok) { const j = await r.json(); title = String(j.title || ""); artist = String(j.author_name || ""); art = /^https:\/\//.test(j.thumbnail_url || "") ? j.thumbnail_url : null; }
      else if (l.kind === "yt" && (r.status === 401 || r.status === 403)) throw new HttpError(400, "That YouTube video doesn't allow playing on other websites. Try another upload of the song.");
      else if (r.status === 404) throw new HttpError(400, "That link doesn't open anything. Check it and try again.");
    } catch (x) { if (x instanceof HttpError) throw x; }
    if (l.kind === "yt" && !art) art = `https://i.ytimg.com/vi/${l.ref}/hqdefault.jpg`;
  }
  return json({ ...l, title: title.slice(0, 80), artist: artist.slice(0, 60), art });
}
async function handleSongPiece(req) {
  const b = await req.json().catch(() => ({}));
  const id = songId(b.id), n = Number(b.n), data = typeof b.data === "string" ? b.data : "";
  if (!id || !Number.isInteger(n) || n < 0 || n >= Math.ceil(SONG_MAX / SONG_PIECE)) throw new HttpError(400, "Bad upload piece.");
  if (!/^[A-Za-z0-9+/=]+$/.test(data) || data.length * 0.75 > SONG_PIECE + 8) throw new HttpError(400, "That piece is too big.");
  await setSetting(`song:${id}:${n}`, data);
  return json({ ok: true });
}
async function handleMusicSave(req, me) {
  const b = await req.json().catch(() => ({}));
  const old = await musicSettings();
  const songs = (Array.isArray(b.songs) ? b.songs : []).slice(0, 40).map((x) => {
    const link = x?.url ? songLink(x.url) : null, url = link ? link.url : null, id = songId(x?.id);
    if (!id) return null;
    const size = Math.min(SONG_MAX, Math.max(0, Number(x.size) || 0));
    if (!url && !size) return null;
    const art = typeof x.art === "string" && /^https:\/\/\S+$/.test(x.art) ? x.art.slice(0, 500) : null;
    return { id, kind: link ? link.kind : "file", ref: link ? link.ref : null, art, title: String(x.title || "Untitled").trim().slice(0, 80) || "Untitled", artist: String(x.artist || "").trim().slice(0, 60), url, size: url ? 0 : size, type: url ? null : (/^audio\/[\w.+-]+$/.test(String(x.type || "")) ? x.type : "audio/mpeg") };
  }).filter(Boolean);
  const cfg = { on: !!b.on, start: b.start === "button" ? "button" : "tap", volume: Math.min(100, Math.max(0, Math.round(Number(b.volume) || 0))), shuffle: !!b.shuffle, songs };
  await setSetting("site_music", JSON.stringify(cfg));
  const kept = new Set(songs.map((x) => x.id));
  for (const x of old.songs || []) if (!kept.has(x.id) && !x.url) await db.delete(settings).where(sql3`${settings.key} like ${"song:" + x.id + ":%"}`);
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Website music", admin: me, note: `${cfg.on ? "On" : "Off"} · ${songs.length} song(s)` });
  return json({ ok: true, settings: cfg });
}
async function handleSongGet(req, path) {
  const id = songId((path.match(/^\/api\/music\/([a-f0-9]{16})/) || [])[1]);
  const song = id ? ((await musicSettings()).songs || []).find((x) => x.id === id && !x.url) : null;
  if (!song) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  const size = song.size, m = (req.headers.get("range") || "").match(/bytes=(\d*)-(\d*)/);
  let start = m && m[1] !== "" ? Number(m[1]) : 0;
  if (m && m[1] === "" && m[2] !== "") start = Math.max(0, size - Number(m[2]));
  if (start >= size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  const piece = Math.floor(start / SONG_PIECE), data = await getSetting(`song:${id}:${piece}`);
  if (!data) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  const buf = Buffer.from(data, "base64"), from = start - piece * SONG_PIECE;
  let end = piece * SONG_PIECE + buf.length - 1;
  if (m && m[2] !== "" && m[1] !== "") end = Math.min(end, Number(m[2]));
  const body = buf.subarray(from, end - piece * SONG_PIECE + 1);
  return new Response(body, { status: 206, headers: { "Content-Type": song.type || "audio/mpeg", "Content-Length": String(body.length), "Content-Range": `bytes ${start}-${end}/${size}`, "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=31536000, immutable" } });
}
var musicPublic = (cfg) => cfg && cfg.on && cfg.songs && cfg.songs.length ? { start: cfg.start, volume: cfg.volume, shuffle: cfg.shuffle, songs: cfg.songs.map((x) => ({ id: x.id, kind: x.kind || (x.url ? "url" : "file"), ref: x.ref || null, art: x.art || null, title: x.title, artist: x.artist, src: x.kind === "yt" || x.kind === "sp" ? null : x.url || `/api/music/${x.id}` })) } : null;
// ---------- Blocklist: these Discord accounts can't check out, send questions or open tickets ----------
async function blockList() {
  try { const v = JSON.parse(await getSetting("blocklist") || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
function blockedEntry(list, member) {
  if (!member) return null;
  const name = String(member.username || "").toLowerCase();
  return list.find((x) => (x.id && x.id === String(member.id)) || (x.name && x.name.toLowerCase() === name)) || null;
}
async function assertNotBlocked(member) {
  if (blockedEntry(await blockList(), member)) throw new HttpError(403, "We can't take orders or requests from this account. If you think this is a mistake, message our staff in Discord.");
}
async function handleBlocklistSave(req, me) {
  const b = await req.json().catch(() => ({}));
  const list = (Array.isArray(b.list) ? b.list : []).slice(0, 1e3).map((x) => {
    const raw = String(x?.who || x?.name || x?.id || "").trim().replace(/^@+/, "").replace(/^<@!?(\d+)>$/, "$1");
    if (!raw) return null;
    return { id: /^\d{17,20}$/.test(raw) ? raw : (isId2(String(x?.id || "")) ? String(x.id) : null), name: /^\d{17,20}$/.test(raw) ? (x?.name && !/^\d+$/.test(x.name) ? String(x.name).slice(0, 40) : null) : raw.slice(0, 40), note: String(x?.note || "").trim().slice(0, 200), at: x?.at || (/* @__PURE__ */ new Date()).toISOString() };
  }).filter(Boolean);
  await setSetting("blocklist", JSON.stringify(list));
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Blocklist", admin: me, note: `${list.length} account(s)` });
  return json({ ok: true, list });
}

// ---------- Reseller applications (website form → Vault → approve adds them as a reseller) ----------
async function resellerApps() {
  try { const v = JSON.parse(await getSetting("reseller_apps") || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
var applyHits = /* @__PURE__ */ new Map();
async function handleResellerApply(req, context) {
  const b = await req.json().catch(() => ({}));
  if (b.website) throw new HttpError(400, "Couldn't send your application.");
  const key = createHash("sha256").update("apply:" + (context.ip || "x")).digest("hex"), now = Date.now();
  const hits = (applyHits.get(key) || []).filter((t) => now - t < 60 * 6e4);
  if (hits.length >= 3) throw new HttpError(429, "You've sent a few applications already. Please wait a bit.");
  needLogin(req);
  const where = str(b.where, "Where you sell", 300), volume = str(b.volume, "How much you expect to buy", 100), message = str(b.message, "Message", 800, false);
  const member = await formCustomer(req, b.discord, shopGuildId());
  await assertNotBlocked(member);
  const rc = await resellerSettings();
  if (isReseller(member, rc)) return json({ ok: true, already: true });
  const apps = await resellerApps();
  if (apps.some((a) => a.userId === member.id && a.status === "pending")) return json({ ok: true, pending: true });
  apps.unshift({ id: randomBytes3(6).toString("hex"), userId: member.id, username: member.username, display: member.display, where, volume, message, at: (/* @__PURE__ */ new Date()).toISOString(), status: "pending" });
  await setSetting("reseller_apps", JSON.stringify(apps.slice(0, 300)));
  hits.push(now); applyHits.set(key, hits);
  const staffCh = await getSetting("report_channel_id");
  if (isId2(staffCh)) await discordSend("POST", `/channels/${staffCh}/messages`, { allowed_mentions: { parse: [] }, embeds: [{ title: "New reseller application", color: BRAND_COLOR, fields: [{ name: "Member", value: `<@${member.id}> (${member.username})` }, { name: "Where they sell", value: cut(where, 1024) }, { name: "Expected volume", value: cut(volume, 1024) }, ...message ? [{ name: "Message", value: cut(message, 1024) }] : []], footer: { text: "Approve or decline in the Vault: Resellers" } }] }).catch(() => {});
  return json({ ok: true });
}
async function handleResellerAppAction(req, me) {
  const b = await req.json().catch(() => ({}));
  const apps = await resellerApps(), a = apps.find((x) => x.id === b.id);
  if (!a) throw new HttpError(404, "That application no longer exists.");
  if (b.action === "delete") { await setSetting("reseller_apps", JSON.stringify(apps.filter((x) => x.id !== a.id))); return json({ ok: true, apps: apps.filter((x) => x.id !== a.id) }); }
  if (!["approve", "decline"].includes(b.action)) throw new HttpError(400, "Unknown action.");
  a.status = b.action === "approve" ? "approved" : "declined"; a.by = me; a.decidedAt = (/* @__PURE__ */ new Date()).toISOString();
  if (b.action === "approve") {
    const rc = await resellerSettings();
    const users = new Set((rc.users || []).map(String));
    users.add(a.username);
    await setSetting("resellers", JSON.stringify({ ...rc, users: [...users] }));
  }
  await setSetting("reseller_apps", JSON.stringify(apps));
  await dmUser(a.userId, { content: b.action === "approve"
    ? `You're approved as a **seershop reseller**! Your reseller prices show automatically at checkout on ${siteUrl()} after you enter your Discord username.`
    : "Thanks for applying to be a seershop reseller. We can't approve it right now. You can still order normally, and you're welcome to apply again later." }).catch(() => false);
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Reseller application", admin: me, recipient: `${a.username} (${a.userId})`, note: a.status === "approved" ? "Approved" : "Declined" });
  return json({ ok: true, apps, settings: await resellerSettings() });
}

// ---------- Order status: customers look up an order by its order number or Transaction ID ----------
var trackHits = /* @__PURE__ */ new Map();
async function handleTrack(req, context) {
  await warrantySettings().catch(() => null);
  const key = createHash("sha256").update("track:" + (context.ip || "x")).digest("hex"), now = Date.now();
  const hits = (trackHits.get(key) || []).filter((t) => now - t < 10 * 6e4);
  if (hits.length >= 30) throw new HttpError(429, "Too many lookups. Please wait a few minutes.");
  hits.push(now); trackHits.set(key, hits); if (trackHits.size > 5e3) trackHits.clear();
  let raw = String(new URL(req.url).searchParams.get("id") || "").trim().toUpperCase().replace(/[\s#]+/g, "");
  if (/^[A-Z0-9]{8}$/.test(raw)) raw = raw.slice(0, 4) + "-" + raw.slice(4);
  if (raw.length < 6) throw new HttpError(400, "Enter your order number or Transaction ID.");
  const guild = await shopGuildId().catch(() => null);
  const ticketUrl = (ch) => ch && guild ? `https://discord.com/channels/${guild}/${ch}` : null;
  const deliveries = async (where) => (await db.select({ id: auditLogs.id, code: auditLogs.code, item: auditLogs.item, qty: auditLogs.qty, createdAt: auditLogs.createdAt, vouchId: vouches.id }).from(auditLogs).leftJoin(vouches, eq8(vouches.orderLogId, auditLogs.id)).where(where).orderBy(asc4(auditLogs.id)).limit(30))
    .map((d) => ({ ref: orderRef(d), item: d.item, qty: d.qty, at: manilaTime(d.createdAt), noVouch: isOpti(d.item) || void 0, vouched: d.vouchId != null }));
  const [o] = await db.select().from(shopOrders).where(eq8(shopOrders.ref, raw)).limit(1);
  if (o) {
    const dl = await deliveries(and4(eq8(auditLogs.type, "DISPENSE"), eq8(auditLogs.webOrderId, o.id)));
    const status = orderStatus(o);
    return json({ kind: "order", ref: o.ref, status, placed: manilaTime(o.createdAt), total: Number(o.total), items: (o.items || []).map((l) => ({ product: l.product, tier: l.tier, qty: l.qty })), deliveries: dl, ticket: o.status === "open" ? ticketUrl(o.channelId) : null });
  }
  const key2 = parseOrderRef(raw);
  if (key2 && "code" in key2) {
    const dl = await deliveries(and4(eq8(auditLogs.type, "DISPENSE"), "code" in key2 ? eq8(auditLogs.code, key2.code) : eq8(auditLogs.id, key2.id)));
    if (dl.length) return json({ kind: "delivery", status: "delivered", deliveries: dl });
  }
  throw new HttpError(404, "We couldn't find that order. Check the number in your ticket: website orders look like 8ZQ3-6W9R, Transaction IDs like K7QM-4X2P-9HTA.");
}



// ---------- Warranty: rules by category and product, and claims from the website or Discord ----------
// A product's rule wins over its category's, which wins over the default. "none" means no warranty.
var VOUCH_NOTE = "Vouching gives you the **Customer** role, which lets you join exclusive giveaways.";
var WARRANTY_DEFAULT = { days: 7, note: VOUCH_NOTE, text: "We replace it if it stops working during the warranty.", cats: {}, prods: {} };
async function warrantySettings() {
  const v = await getJsonSetting("warranty_cfg", null).catch(() => null);
  const cfg = { ...WARRANTY_DEFAULT, ...v && typeof v === "object" ? v : {}, cats: v?.cats || {}, prods: v?.prods || {} };
  if (typeof cfg.note !== "string" || /vouch/i.test(cfg.note) && /warrant|hour/i.test(cfg.note)) cfg.note = WARRANTY_DEFAULT.note;
  cfg.text = noVouchRule(cfg.text);
  for (const k of ["cats", "prods"]) cfg[k] = Object.fromEntries(Object.entries(cfg[k]).map(([n, r]) => [n, r && r.text ? { ...r, text: noVouchRule(r.text) } : r]));
  return cfg;
}
// A tier's rule wins over its product's, which wins over its category's, which wins over the default.
function warrantyFor(cfg, cat, prod, tier) {
  const t = tier ? cfg.prods[`${cat}\n${prod}\n${tier}`] : null, p = cfg.prods[`${cat}\n${prod}`], c = cfg.cats[cat];
  const has = (r, k) => r && r[k] !== undefined && r[k] !== null && r[k] !== "";
  const pick = (k) => has(t, k) ? t[k] : has(p, k) ? p[k] : has(c, k) ? c[k] : cfg[k];
  const none = t && (t.none || has(t, "days")) ? !!t.none : p?.none ?? c?.none ?? false;
  // Hidden = left out of the product details (website and Discord). The warranty itself still applies to claims.
  const hide = typeof p?.hide === "boolean" ? p.hide : typeof c?.hide === "boolean" ? c.hide : cfg.showOnSite === false;
  const opti = cat === OPTI_CATEGORY, ruled = has(t, "days") || has(p, "days") || has(c, "days");
  return { none: !!none, hide: !!hide, days: opti && !ruled && optiDays(prod) || Number(pick("days")) || 0, text: String(pick("text") || "") };
}
// What the warranty covers, most specific first: tier rule, product rule, the product's own Warranty text
// (Inventory → Edit product), category rule, then the default from the Warranty page.
function warrantyText(cfg, p, tier) {
  const k = `${p.category}\n${p.product}`, t = tier ? cfg.prods[`${k}\n${tier}`] : null, pr = cfg.prods[k], c = cfg.cats[p.category];
  return String(t?.text || pr?.text || p.warranty || c?.text || cfg.text || "").trim();
}
// Per-tier warranty for the website: only sent when a tier differs from its product.
function tierWarranties(cfg, p) {
  const base = warrantyFor(cfg, p.category, p.product), bt = warrantyText(cfg, p), key = (w, t) => `${w.none}|${w.days}|${t}`;
  const out = {};
  for (const t of p.tiers || []) { const w = warrantyFor(cfg, p.category, p.product, t.tier), tt = warrantyText(cfg, p, t.tier); if (key(w, tt) !== key(base, bt)) out[t.tier] = { line: warrantyLine(w), text: tt, none: w.none || !w.days }; }
  return out;
}
var warrantyLine = (w) => w.none || !w.days ? null : `${w.days}-day warranty from delivery`;
// Whether one delivery is still under warranty.
async function warrantyStatus(log, cfg) {
  cfg = cfg || await warrantySettings();
  const [cat, prod, tier] = String(log.item || "").split(" / ");
  const w = warrantyFor(cfg, cat, prod, tier);
  const deliveredAt = new Date(log.createdAt).getTime();
  const ends = deliveredAt + w.days * 864e5;
  let state = "active", why = `Covered until ${manilaTime(new Date(ends))}.`;
  if (w.none || !w.days) { state = "none"; why = "This product has no warranty."; }
  else if (Date.now() > ends) { state = "ended"; why = `The ${w.days}-day warranty ended on ${manilaTime(new Date(ends))}.`; }
  return { state, why, days: w.days, endsAt: w.days ? manilaTime(new Date(ends)) : null, text: w.text };
}
async function findDeliveryFor(ref, userId) {
  const key = parseOrderRef(String(ref || "").trim().toUpperCase().replace(/[\s#]+/g, ""));
  if (!key) return null;
  const [d] = await db.select({ id: auditLogs.id, code: auditLogs.code, item: auditLogs.item, qty: auditLogs.qty, recipient: auditLogs.recipient, createdAt: auditLogs.createdAt, vouchId: vouches.id })
    .from(auditLogs).leftJoin(vouches, eq8(vouches.orderLogId, auditLogs.id))
    .where(and4(eq8(auditLogs.type, "DISPENSE"), "code" in key ? eq8(auditLogs.code, key.code) : eq8(auditLogs.id, key.id))).limit(1);
  if (!d) return null;
  if (userId && !String(d.recipient || "").endsWith(`(${userId})`)) return { notYours: true };
  return d;
}
// Opens (or adds to) the customer's warranty ticket with the order details and whether it's covered.
async function openWarrantyClaim(member, d, problem, hereId, more = []) {
  const ws = await warrantyStatus(d);
  const label = { active: "✅ Covered", ended: "⏰ Warranty ended", none: "✖ No warranty" }[ws.state];
  const embed = {
    title: "Warranty claim", color: ws.state === "active" ? 3066993 : 15105570,
    fields: [
      { name: "Item", value: cut(`${d.item}${d.qty > 1 ? " \xD7 " + d.qty : ""}`, 1024), inline: false },
      { name: "Transaction ID", value: "`" + orderRef(d) + "`", inline: true },
      { name: "Delivered", value: manilaTime(d.createdAt), inline: true },
      { name: "Warranty", value: `${label}\n${ws.why}`, inline: false },
      { name: "Problem", value: cut(problem || "Not described yet.", 1024), inline: false },
      ...more.map((x) => ({ name: x.q.replace(/[?:]\s*$/, ""), value: cut(x.a, 500), inline: false })),
      { name: "Customer", value: `<@${member.id}>`, inline: false }
    ],
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  };
  const [open] = await db.select({ id: tickets.id, threadId: tickets.threadId }).from(tickets).where(and4(eq8(tickets.userId, String(member.id)), eq8(tickets.kind, "warranty"), eq8(tickets.status, "open"))).limit(1);
  if (open?.threadId) {
    await discordSend("POST", `/channels/${open.threadId}/messages`, { allowed_mentions: { parse: [] }, embeds: [{ ...embed, footer: { text: `Ticket #${open.id}` } }] });
    return { threadId: open.threadId, existing: true, ws };
  }
  const th = await openThreadTicket("warranty", { id: String(member.id), username: String(member.username) }, `${orderRef(d)} \xB7 ${cut(problem || d.item, 300)}`, null, hereId);
  if (!th) return null;
  const msg = ticketOpenMessage(th.ticket, th.cfg);
  msg.embeds = [{ ...embed, footer: { text: `Ticket #${th.ticket.id} \xB7 only you and staff can see this thread` } }];
  await discordSend("POST", `/channels/${th.threadId}/messages`, msg);
  return { threadId: th.threadId, ws };
}
// Website: My account → Report a problem.
var claimHits = /* @__PURE__ */ new Map();
async function handleWarrantyClaim(req, context) {
  needLogin(req);
  const b = await req.json().catch(() => ({}));
  const key = createHash("sha256").update("claim:" + (context.ip || "x")).digest("hex"), now = Date.now();
  const hits = (claimHits.get(key) || []).filter((t) => now - t < 30 * 6e4);
  if (hits.length >= 5) throw new HttpError(429, "You've sent a few claims already. Please wait a bit, or continue in your open ticket.");
  const problem = str(b.problem, "What's wrong", 1000);
  if (problem.length < 5) throw new HttpError(400, "Tell us what's wrong.");
  const guild = await shopGuildId();
  const member = await formCustomer(req, b.discord, guild);
  await assertNotBlocked(member);
  const d = await findDeliveryFor(b.ref, member.id);
  if (!d) throw new HttpError(404, "We couldn't find that Transaction ID.");
  if (d.notYours) throw new HttpError(403, "That Transaction ID belongs to a different Discord account.");
  const r = await openWarrantyClaim(member, d, problem);
  if (!r) throw new HttpError(503, "Warranty claims aren't set up in Discord yet. Please message our staff.");
  hits.push(now); claimHits.set(key, hits); if (claimHits.size > 5e3) claimHits.clear();
  return json({ ok: true, existing: !!r.existing, state: r.ws.state, why: r.ws.why, url: `https://discord.com/channels/${guild}/${r.threadId}` });
}
// Vault: Discord → Warranty.
async function handleWarrantyGet() {
  const [cfg, ch, welcome] = await Promise.all([warrantySettings(), getSetting("ticket_channel_warranty"), getSetting("ticket_welcome_warranty")]);
  const { products } = await loadProducts();
  return json({ settings: cfg, channelId: isId2(ch) ? ch : null, welcome: welcome || TICKET_WELCOME.warranty, products: [...products, ...optimizationProducts()].map((p) => ({ category: p.category, product: p.product, tiers: (p.tiers || []).map((t) => t.tier) })) });
}
async function handleWarrantySave(req, me) {
  const b = await req.json().catch(() => ({}));
  const days = (v, f) => { if (v === "" || v == null) return null; const n = Math.floor(Number(v)); if (!(n >= 0 && n <= 3650)) throw new HttpError(400, `${f}: days must be between 0 and 3650.`); return n; };
  const rule = (r, f) => { if (!r || typeof r !== "object") return null; const o = { days: days(r.days, f), text: str(r.text, `${f} text`, 600, false) || null, none: !!r.none, ...typeof r.hide === "boolean" ? { hide: r.hide } : {} }; return o.days == null && !o.text && !o.none && o.hide === undefined ? null : o; };
  const cats = {}, prods = {};
  for (const [k, r] of Object.entries(b.cats || {})) { const o = rule(r, k); if (o) cats[String(k).slice(0, 60)] = o; }
  for (const [k, r] of Object.entries(b.prods || {})) { const o = rule(r, k.split("\n").join(" / ")); if (o) prods[String(k).slice(0, 200)] = o; }
  const cfg = { days: days(b.days, "Default") ?? 7, note: str(b.note ?? "", "Note", 300, false), showOnSite: b.showOnSite !== false, atCheckout: b.atCheckout !== false, text: str(b.text, "Default text", 600, false), cats, prods };
  await setSetting("warranty_cfg", JSON.stringify(cfg));
  if (b.channelId !== undefined) {
    const ch = String(b.channelId || "");
    if (ch && !isId2(ch)) throw new HttpError(400, "Pick a channel.");
    await setSetting("ticket_channel_warranty", ch);
  }
  if (typeof b.welcome === "string") await setSetting("ticket_welcome_warranty", str(b.welcome, "First message", 600, false));
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Warranty", admin: me, note: `Default ${cfg.days} days, ${Object.keys(cats).length} category and ${Object.keys(prods).length} product rule(s)` });
  return json({ ok: true, settings: cfg });
}



// ---------- Personal codes made by the shop (wheel, referrals, points) ----------
async function makePersonalCode(userId, prize, prefix, source, by) {
  let code = null;
  for (let t = 0; t < 6 && !code; t++) {
    const c = prefix + newOrderCode().replace(/-/g, "").slice(0, 6);
    const [hit] = await db.select({ id: discountCodes.id }).from(discountCodes).where(eq8(discountCodes.code, c)).limit(1);
    if (!hit) code = c;
  }
  if (!code) throw new Error("no free code");
  const amount = prize.kind === "amount";
  const [row] = await db.insert(discountCodes).values({
    code, kind: amount ? "amount" : "percent", value: Math.min(amount ? 1e7 : 100, Number(prize.value) || 0).toFixed(2),
    minPurchase: Number(prize.min) > 0 ? Number(prize.min).toFixed(2) : null, maxDiscount: !amount && Number(prize.cap) > 0 ? Number(prize.cap).toFixed(2) : null,
    products: [], expiresAt: Number(prize.days) > 0 ? new Date(Date.now() + Number(prize.days) * 864e5) : null,
    maxUses: 1, active: true, createdBy: by, userId, source
  }).returning();
  return row;
}
var prizeOk = (p) => p && ["percent", "amount"].includes(p.kind) && Number(p.value) > 0 && (p.kind === "amount" || Number(p.value) <= 100);
var prizeLabel = (p) => p ? (p.kind === "amount" ? `₱${Number(p.value)} off` : `${Number(p.value)}% off${Number(p.cap) > 0 ? ` (up to ₱${Number(p.cap)})` : ""}`) + (Number(p.min) > 0 ? ` on orders of ₱${Number(p.min)}+` : "") : "";
function cleanPrize(p, f) {
  p = p || {};
  const o = { kind: p.kind === "amount" ? "amount" : "percent", value: Number(p.value) || 0, min: Math.max(0, Number(p.min) || 0), cap: Math.max(0, Number(p.cap) || 0), days: Math.min(365, Math.max(0, Math.floor(Number(p.days) || 0))) };
  if (!prizeOk(o)) throw new HttpError(400, `${f}: enter ${o.kind === "amount" ? "pesos off above 0" : "a percent from 1 to 100"}.`);
  return o;
}

// ---------- Referrals: a personal link; both get a code once the friend's first order is delivered ----------
var REFERRAL_DEFAULT = { on: false, referrer: { kind: "percent", value: 10, min: 0, cap: 150, days: 30 }, friend: { kind: "percent", value: 10, min: 0, cap: 150, days: 30 } };
async function referralSettings() { const v = await getJsonSetting("referral_cfg", null).catch(() => null); return { ...REFERRAL_DEFAULT, ...v || {} }; }
async function refCodeFor(userId, create = true) {
  const [r] = await db.select({ code: rewards.code }).from(rewards).where(and4(eq8(rewards.kind, "refcode"), eq8(rewards.userId, userId))).limit(1);
  if (r || !create) return r?.code || null;
  for (let t = 0; t < 6; t++) {
    const c = newOrderCode().replace(/-/g, "").slice(0, 7);
    const [hit] = await db.select({ id: rewards.id }).from(rewards).where(and4(eq8(rewards.kind, "refcode"), eq8(rewards.code, c))).limit(1);
    if (hit) continue;
    try { await db.insert(rewards).values({ kind: "refcode", userId, sourceKey: "code", code: c }); return c; }
    catch { const [again] = await db.select({ code: rewards.code }).from(rewards).where(and4(eq8(rewards.kind, "refcode"), eq8(rewards.userId, userId))).limit(1); if (again) return again.code; }
  }
  throw new Error("no free referral code");
}
// At checkout: remember who invited this buyer, only for a first-time customer.
async function referralNote(ref, member, orderId) {
  const cfg = await referralSettings();
  if (!cfg.on) return;
  const code = ref.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  const [owner] = await db.select({ userId: rewards.userId }).from(rewards).where(and4(eq8(rewards.kind, "refcode"), eq8(rewards.code, code))).limit(1);
  if (!owner || owner.userId === member.id) return;
  const [[prev], [dl]] = await Promise.all([
    db.select({ n: sql3`count(*)`.mapWith(Number) }).from(shopOrders).where(and4(eq8(shopOrders.discordUserId, member.id), sql3`${shopOrders.id} <> ${orderId}`)),
    db.select({ n: sql3`count(*)`.mapWith(Number) }).from(auditLogs).where(and4(eq8(auditLogs.type, "DISPENSE"), sql3`${auditLogs.recipient} like ${"%(" + member.id + ")"}`))
  ]);
  if (prev.n > 0 || dl.n > 0) return;
  await db.insert(rewards).values({ kind: "referral", userId: owner.userId, sourceKey: "f:" + member.id, code: "o:" + orderId }).catch(() => {});
}
// When that first order is delivered: a code for the friend and one for the person who invited them.
async function referralReward(orderId) {
  const [r] = await db.select().from(rewards).where(and4(eq8(rewards.kind, "referral"), eq8(rewards.code, "o:" + orderId))).limit(1);
  if (!r) return;
  const cfg = await referralSettings();
  if (!cfg.on) return;
  const friendId = r.sourceKey.slice(2);
  const [done] = await db.update(rewards).set({ code: "done:" + orderId }).where(and4(eq8(rewards.id, r.id), eq8(rewards.code, "o:" + orderId))).returning({ id: rewards.id });
  if (!done) return; // already rewarded
  const [a, f] = await Promise.all([makePersonalCode(r.userId, cfg.referrer, "REF-", "referral", "Referrals"), makePersonalCode(friendId, cfg.friend, "WELCOME-", "referral", "Referrals")]);
  await db.update(rewards).set({ code: `done:${orderId}:${a.code}:${f.code}` }).where(eq8(rewards.id, r.id));
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Referral reward", admin: "Referrals", recipient: `(${r.userId})`, note: `Friend ${friendId}'s first order delivered: ${a.code} and ${f.code}` });
  const msg = (code, text) => ({ embeds: [{ title: "You got a reward", color: 3066993, description: `${text}\n\nYour code: \`${code.code}\`\n${codeLabel(code)}${code.expiresAt ? `\nUse it by ${manilaTime(code.expiresAt)}` : ""}` }], components: oauthReady() ? [{ type: 1, components: [{ type: 2, style: 5, label: "My account", url: `${siteUrl()}/account#rewards` }] }] : [] });
  await Promise.all([dmUser(r.userId, msg(a, "A friend you invited just got their first order. Thanks for sharing us!")).catch(() => {}), dmUser(friendId, msg(f, "Welcome! Here's a thank-you for your first order.")).catch(() => {})]);
}
async function referralView(userId) {
  const cfg = await referralSettings();
  if (!cfg.on) return { on: false };
  const [code, rows] = await Promise.all([refCodeFor(userId), db.select().from(rewards).where(and4(eq8(rewards.kind, "referral"), eq8(rewards.userId, userId))).orderBy(desc3(rewards.id)).limit(50)]);
  return { on: true, code, link: `${siteUrl()}/?ref=${code}`, you: prizeLabel(cfg.referrer), friend: prizeLabel(cfg.friend),
    friends: rows.map((x) => ({ at: manilaTime(x.createdAt), done: x.code.startsWith("done:") })) };
}

// ---------- Points: earned on delivered purchases and vouches, swapped for codes ----------
var POINTS_DEFAULT = { on: false, perHundred: 1, vouch: 5, rewards: [{ points: 100, kind: "amount", value: 20, min: 0, cap: 0, days: 30 }, { points: 250, kind: "percent", value: 10, min: 300, cap: 150, days: 30 }, { points: 500, kind: "amount", value: 120, min: 500, cap: 0, days: 30 }] };
async function pointsSettings() { const v = await getJsonSetting("points_cfg", null).catch(() => null); return { ...POINTS_DEFAULT, ...v || {} }; }
async function pointsFor(userId, cfg) {
  cfg = cfg || await pointsSettings();
  const [[sp], [vs], used] = await Promise.all([
    db.select({ total: sql3`coalesce(sum(${auditLogs.price}), 0)`.mapWith(Number) }).from(auditLogs).where(and4(eq8(auditLogs.type, "DISPENSE"), sql3`${auditLogs.recipient} like ${"%(" + userId + ")"}`)),
    db.select({ n: sql3`count(*)`.mapWith(Number) }).from(vouches).where(eq8(vouches.discordUserId, userId)),
    db.select({ sourceKey: rewards.sourceKey, code: rewards.code, at: rewards.createdAt }).from(rewards).where(and4(eq8(rewards.kind, "points"), eq8(rewards.userId, userId))).orderBy(desc3(rewards.id)).limit(200)
  ]);
  const earned = Math.floor(sp.total / 100 * Number(cfg.perHundred || 0)) + vs.n * Number(cfg.vouch || 0);
  const spent = used.reduce((a, x) => a + (Number(x.sourceKey.split(":")[2]) || 0), 0);
  return { earned, spent, balance: Math.max(0, earned - spent), history: used.map((x) => ({ at: manilaTime(x.at), points: Number(x.sourceKey.split(":")[2]) || 0, code: x.code })) };
}
async function pointsView(userId) {
  const cfg = await pointsSettings();
  if (!cfg.on) return { on: false };
  const p = await pointsFor(userId, cfg);
  return { on: true, ...p, perHundred: cfg.perHundred, vouch: cfg.vouch, rewards: cfg.rewards.map((r, i) => ({ i, points: r.points, label: prizeLabel(r), days: r.days })) };
}
var redeemLock = /* @__PURE__ */ new Set();
async function handlePointsRedeem(req) {
  needLogin(req);
  const w = readWho(req), cfg = await pointsSettings();
  if (!cfg.on) throw new HttpError(404, "Points aren't on right now.");
  const b = await req.json().catch(() => ({}));
  const r = cfg.rewards[Number(b.i)];
  if (!r) throw new HttpError(400, "Pick a reward.");
  if (redeemLock.has(w.id)) throw new HttpError(429, "One moment, your last swap is still going through.");
  redeemLock.add(w.id);
  try {
    const member = await formCustomer(req, null, shopGuildId());
    await assertNotBlocked(member);
    const p = await pointsFor(member.id, cfg);
    if (p.balance < r.points) throw new HttpError(409, `You need ${r.points} points; you have ${p.balance}.`);
    const code = await makePersonalCode(member.id, r, "PTS-", "points", "Points");
    await db.insert(rewards).values({ kind: "points", userId: member.id, sourceKey: `r:${Date.now()}:${r.points}`, code: code.code });
    await db.insert(auditLogs).values({ type: "CATALOG", item: `Discount code ${code.code}`, admin: "Points", recipient: `@${member.username} (${member.id})`, note: `Swapped ${r.points} points` });
    return json({ ok: true, code: code.code, label: codeLabel(code), expires: code.expiresAt ? manilaTime(code.expiresAt) : null, balance: p.balance - r.points });
  } finally { redeemLock.delete(w.id); }
}
// Vault: Customers → Referrals & points.
async function handleLoyaltyGet() {
  const [ref, pts, rows] = await Promise.all([referralSettings(), pointsSettings(), db.select().from(rewards).where(eq8(rewards.kind, "referral")).orderBy(desc3(rewards.id)).limit(40)]);
  return json({ referral: ref, points: pts, loginOn: oauthReady(), referrals: rows.map((x) => ({ referrer: x.userId, friend: x.sourceKey.slice(2), at: manilaTime(x.createdAt), done: x.code.startsWith("done:"), codes: x.code.startsWith("done:") ? x.code.split(":").slice(2) : [] })) });
}
async function handleLoyaltySave(req, me) {
  const b = await req.json().catch(() => ({}));
  if (b.referral) {
    const r = b.referral;
    await setSetting("referral_cfg", JSON.stringify({ on: !!r.on, referrer: cleanPrize(r.referrer, "Reward for the inviter"), friend: cleanPrize(r.friend, "Reward for the friend") }));
  }
  if (b.points) {
    const p = b.points, list = (Array.isArray(p.rewards) ? p.rewards : []).map((x, i) => { const pts = Math.floor(Number(x.points)); if (!(pts > 0)) throw new HttpError(400, `Reward ${i + 1}: enter how many points it costs.`); return { points: pts, ...cleanPrize(x, `Reward ${i + 1}`) }; }).sort((a, z) => a.points - z.points);
    if (p.on && !list.length) throw new HttpError(400, "Add at least one reward to swap points for.");
    await setSetting("points_cfg", JSON.stringify({ on: !!p.on, perHundred: Math.max(0, Number(p.perHundred) || 0), vouch: Math.max(0, Math.floor(Number(p.vouch) || 0)), rewards: list.slice(0, 8) }));
  }
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Referrals and points", admin: me, note: "Settings saved" });
  return handleLoyaltyGet();
}

// ---------- Discount wheel: logged-in customers spin for a one-time code ----------
// The owner sets the slices (prize, chance, limits) in the Vault. The server picks the result, so the page
// can't be tricked into a better prize, and each person spins once per day, week, month or ever.
var WHEEL_COLORS = ["#E5484D", "#F2C46D", "#3FAE7A", "#6FD3FF", "#9C74E0", "#F08A6B", "#E86A92", "#3BBFB0"];
var WHEEL_DEFAULT = {
  on: false, launcher: true, title: "Spin & win", text: "Spin the wheel for a discount code. One spin per day.", every: "day", pages: "all",
  slices: [
    { label: "5% OFF", kind: "percent", value: 5, chance: 30, min: 0, cap: 100, days: 3 },
    { label: "Try again", kind: "none", value: 0, chance: 20 },
    { label: "10% OFF", kind: "percent", value: 10, chance: 18, min: 200, cap: 150, days: 3 },
    { label: "₱20 OFF", kind: "amount", value: 20, chance: 15, min: 150, days: 3 },
    { label: "So close!", kind: "none", value: 0, chance: 10 },
    { label: "15% OFF", kind: "percent", value: 15, chance: 5, min: 300, cap: 200, days: 2 },
    { label: "₱50 OFF", kind: "amount", value: 50, chance: 1.5, min: 300, days: 2 },
    { label: "JACKPOT 25%", kind: "percent", value: 25, chance: 0.5, min: 500, cap: 500, days: 1 }
  ].map((x, i) => ({ ...x, color: WHEEL_COLORS[i % WHEEL_COLORS.length] }))
};
async function wheelSettings() {
  const v = await getJsonSetting("wheel_cfg", null).catch(() => null);
  return v && Array.isArray(v.slices) && v.slices.length ? { ...WHEEL_DEFAULT, ...v } : { ...WHEEL_DEFAULT, ...v || {}, slices: WHEEL_DEFAULT.slices };
}
// The current spin period: one row per person per period in the rewards table makes "once per day" exact.
function wheelPeriod(every, at = new Date()) {
  const d = manilaParts(at).day;
  if (every === "once") return { key: "once", next: null };
  if (every === "week") { const m = new Date(at.getTime() + 8 * 36e5), dow = (m.getUTCDay() + 6) % 7, mon = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth(), m.getUTCDate() - dow)); return { key: "w:" + mon.toISOString().slice(0, 10), next: new Date(mon.getTime() + 7 * 864e5 - 8 * 36e5) }; }
  if (every === "month") { const [y, mo] = d.split("-").map(Number); return { key: "m:" + d.slice(0, 7), next: new Date(Date.UTC(mo === 12 ? y + 1 : y, mo === 12 ? 0 : mo, 1) - 8 * 36e5) }; }
  const [y, mo, da] = d.split("-").map(Number);
  return { key: "d:" + d, next: new Date(Date.UTC(y, mo - 1, da + 1) - 8 * 36e5) };
}
var wheelPublic = (w) => ({ title: w.title, text: w.text, every: w.every, slices: w.slices.map((x) => ({ label: x.label, color: x.color, prize: x.kind !== "none" })) });
// A slice that gives one of the shop's existing codes: only while that code still works.
async function wheelExistingCode(text) {
  const c = await findCode(cleanCodeText(text));
  if (!c || c.userId || codeProblem(c)) return null;
  return c;
}
async function wheelLast(userId) {
  const [r] = await db.select().from(rewards).where(and4(eq8(rewards.kind, "wheel"), eq8(rewards.userId, userId))).orderBy(desc3(rewards.id)).limit(1);
  if (!r) return null;
  const [c] = r.code && r.code !== "-" ? await db.select().from(discountCodes).where(eq8(discountCodes.code, r.code)).limit(1) : [];
  return { at: manilaTime(r.createdAt), period: r.sourceKey, code: c ? c.code : null, label: c ? codeLabel(c) : null, used: c ? c.maxUses != null && c.uses >= c.maxUses : false, expires: c?.expiresAt ? manilaTime(c.expiresAt) : null };
}
async function handleWheelGet(req) {
  const w = await wheelSettings();
  if (!w.on || !oauthReady()) return json({ on: false });
  const who = readWho(req), out = { on: true, ...wheelPublic(w), loggedIn: !!who };
  if (who) {
    const p = wheelPeriod(w.every), last = await wheelLast(who.id);
    out.canSpin = !last || last.period !== p.key;
    out.last = last; out.nextAt = out.canSpin ? null : p.next ? p.next.toISOString() : null;
  }
  return json(out);
}
var spinHits = /* @__PURE__ */ new Map();
async function handleWheelSpin(req, context) {
  needLogin(req);
  const w = await wheelSettings();
  if (!w.on || !oauthReady()) throw new HttpError(404, "The wheel isn't on right now.");
  const key = createHash("sha256").update("spin:" + (context.ip || "x")).digest("hex"), now = Date.now();
  const hits = (spinHits.get(key) || []).filter((t) => now - t < 10 * 6e4);
  if (hits.length >= 10) throw new HttpError(429, "Too many tries. Please wait a few minutes.");
  hits.push(now); spinHits.set(key, hits); if (spinHits.size > 5e3) spinHits.clear();
  const member = await formCustomer(req, null, shopGuildId());
  await assertNotBlocked(member);
  const p = wheelPeriod(w.every);
  // Weighted pick with a secure random number.
  const total = w.slices.reduce((a, x) => a + Math.max(0, Number(x.chance) || 0), 0);
  let r = randomInt(0, Math.max(1, Math.round(total * 1000))) / 1000, idx = 0;
  for (; idx < w.slices.length - 1; idx++) { r -= Math.max(0, Number(w.slices[idx].chance) || 0); if (r < 0) break; }
  let slice = w.slices[idx];
  const shared = slice.kind === "code" ? await wheelExistingCode(slice.code) : null;
  if (slice.kind === "code" && !shared) slice = { ...slice, kind: "none" }; // that code ended: no prize rather than a broken code
  // One spin per period: the unique (kind, user, period) row is the lock.
  try { await db.insert(rewards).values({ kind: "wheel", userId: member.id, sourceKey: p.key, code: "-" }); }
  catch { throw new HttpError(409, p.next ? `You've already spun. Next spin ${manilaTime(p.next)}.` : "You've already used your spin."); }
  let code = null;
  if (shared) {
    await db.update(rewards).set({ code: shared.code }).where(and4(eq8(rewards.kind, "wheel"), eq8(rewards.userId, member.id), eq8(rewards.sourceKey, p.key)));
    await db.insert(auditLogs).values({ type: "CATALOG", item: `Discount code ${shared.code}`, admin: "Discount wheel", recipient: `@${member.username} (${member.id})`, note: `Won "${slice.label}" on the wheel` });
    return json({ index: idx, label: slice.label, prize: true, code: shared.code, codeLabel: codeLabel(shared), expires: shared.expiresAt ? manilaTime(shared.expiresAt) : null, nextAt: p.next ? p.next.toISOString() : null });
  }
  if (slice.kind !== "none" && Number(slice.value) > 0) {
    for (let t = 0; t < 5 && !code; t++) {
      const c = "SPIN-" + newOrderCode().replace(/-/g, "").slice(0, 6);
      const [hit] = await db.select({ id: discountCodes.id }).from(discountCodes).where(eq8(discountCodes.code, c)).limit(1);
      if (!hit) code = c;
    }
    const amount = slice.kind === "amount";
    const [row] = await db.insert(discountCodes).values({
      code, kind: amount ? "amount" : "percent", value: Math.min(amount ? 1e7 : 100, Number(slice.value)).toFixed(2),
      minPurchase: Number(slice.min) > 0 ? Number(slice.min).toFixed(2) : null, maxDiscount: !amount && Number(slice.cap) > 0 ? Number(slice.cap).toFixed(2) : null,
      products: [], expiresAt: Number(slice.days) > 0 ? new Date(Date.now() + Number(slice.days) * 864e5) : null,
      maxUses: 1, active: true, createdBy: "Discount wheel", userId: member.id, source: "wheel"
    }).returning();
    await db.update(rewards).set({ code }).where(and4(eq8(rewards.kind, "wheel"), eq8(rewards.userId, member.id), eq8(rewards.sourceKey, p.key)));
    await db.insert(auditLogs).values({ type: "CATALOG", item: `Discount code ${code}`, admin: "Discount wheel", recipient: `@${member.username} (${member.id})`, note: `Won "${slice.label}" on the wheel` });
    return json({ index: idx, label: slice.label, prize: true, code, codeLabel: codeLabel(row), expires: row.expiresAt ? manilaTime(row.expiresAt) : null, nextAt: p.next ? p.next.toISOString() : null });
  }
  return json({ index: idx, label: slice.label, prize: false, nextAt: p.next ? p.next.toISOString() : null });
}
// Vault: Website → Discount wheel.
async function handleWheelAdmin() {
  const w = await wheelSettings();
  const spins = await db.select({ userId: rewards.userId, code: rewards.code, at: rewards.createdAt }).from(rewards).where(eq8(rewards.kind, "wheel")).orderBy(desc3(rewards.id)).limit(30);
  const codes = spins.filter((x) => x.code && x.code !== "-").map((x) => x.code);
  const used = codes.length ? await db.select({ code: discountCodes.code, uses: discountCodes.uses }).from(discountCodes).where(inArray(discountCodes.code, codes)) : [];
  const [[tot]] = await Promise.all([db.select({ n: sql3`count(*)`.mapWith(Number), won: sql3`count(*) filter (where ${rewards.code} <> '-')`.mapWith(Number) }).from(rewards).where(eq8(rewards.kind, "wheel"))]);
  const allCodes = await db.select().from(discountCodes).where(and4(eq8(discountCodes.active, true), isNull2(discountCodes.userId))).orderBy(desc3(discountCodes.id)).limit(200);
  return json({ settings: w, loginOn: oauthReady(), codes: allCodes.filter((c) => !codeProblem(c)).map((c) => ({ code: c.code, label: codeLabel(c) })), stats: { spins: tot.n, won: tot.won }, recent: spins.map((x) => ({ userId: x.userId, code: x.code === "-" ? null : x.code, used: used.some((u) => u.code === x.code && u.uses > 0), at: manilaTime(x.at) })) });
}
async function handleWheelSave(req, me) {
  const b = await req.json().catch(() => ({}));
  const sl = Array.isArray(b.slices) ? b.slices : [];
  if (sl.length < 2 || sl.length > 12) throw new HttpError(400, "The wheel needs 2 to 12 slices.");
  const slices = sl.map((x, i) => {
    const kind = ["percent", "amount", "none", "code"].includes(x.kind) ? x.kind : "none", n = `Slice ${i + 1}`;
    const value = Number(x.value) || 0;
    if (kind === "code" && !cleanCodeText(x.code)) throw new HttpError(400, `${n}: pick which discount code it gives.`);
    if (kind === "percent" && !(value > 0 && value <= 100)) throw new HttpError(400, `${n}: percent off must be 1 to 100.`);
    if (kind === "amount" && !(value > 0)) throw new HttpError(400, `${n}: enter how many pesos off.`);
    const chance = Number(x.chance);
    if (!(chance >= 0 && chance <= 100)) throw new HttpError(400, `${n}: chance must be 0 to 100.`);
    return { code: kind === "code" ? cleanCodeText(x.code) : undefined, label: str(x.label, `${n} label`, 18), color: /^#[0-9a-fA-F]{6}$/.test(x.color || "") ? x.color : WHEEL_COLORS[i % WHEEL_COLORS.length], kind, value: kind === "none" ? 0 : value, chance,
      min: Math.max(0, Number(x.min) || 0), cap: kind === "percent" ? Math.max(0, Number(x.cap) || 0) : 0, days: Math.min(365, Math.max(0, Math.floor(Number(x.days) || 0))) };
  });
  if (!slices.some((x) => x.chance > 0)) throw new HttpError(400, "At least one slice needs a chance above 0.");
  for (const x of slices) if (x.kind === "code" && !await wheelExistingCode(x.code)) throw new HttpError(400, `The code ${x.code} doesn't exist, is personal, or has ended. Pick a working code.`);
  const w = { on: !!b.on, launcher: b.launcher !== false, title: str(b.title, "Title", 40) || "Spin & win", text: str(b.text, "Text", 160, false), every: ["day", "week", "month", "once"].includes(b.every) ? b.every : "day", pages: ["all", "home", "shop", "account"].includes(b.pages) ? b.pages : "all", slices };
  await setSetting("wheel_cfg", JSON.stringify(w));
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Discount wheel", admin: me, note: `${w.on ? "On" : "Off"}, ${slices.length} slices, once per ${w.every}` });
  return json({ ok: true, settings: w, loginOn: oauthReady() });
}

// ---------- Delivery DM: tells the customer their order was delivered, with links ----------
async function deliveryDm({ member, item, qty, ref, guildId, channelId, cat, prod, tier, total, subtotal, discount, code, order, keys }) {
  if (!(await opsSettings()).dmDelivery) return false;
  const w = await warrantyNotice([{ category: cat, product: prod, tier }]);
  const paid = Number(total) || 0;
  return dmUser(member.id, {
    embeds: [{
      title: await tx("dm_title"), color: 3066993,
      description: [
        "Your order has been delivered. Here are your details.",
        ...keys && keys.length ? ["---", `### ${keys.length > 1 ? `Your ${keys.length} keys` : "Your key"}`, keys.join("\n").length <= 1500 ? `\`\`\`\n${keys.join("\n")}\n\`\`\`` : "Your keys are too long for a DM. Open your ticket to copy them."] : [],
        ...w ? ["---", "### Warranty", w] : [],
        "---", ...cat === OPTI_CATEGORY ? [await tx("opti_review")] : [await tx("vouch_note"), await tx("dm_thanks")]
      ].join("\n"),
      fields: receiptFields({ product: prod, tier, qty, subtotal: subtotal ?? paid, discount: discount || 0, code, total: paid, ref, order }),
      ...oauthReady() ? { footer: { text: await tx("dm_account") } } : {}
    }],
    components: [{ type: 1, components: [
      { type: 2, style: 5, label: "View ticket", url: `https://discord.com/channels/${guildId}/${channelId}` },
      ...oauthReady() ? [{ type: 2, style: 5, label: "My account", url: `${siteUrl()}/account#purchases` }] : []
    ] }]
  });
}


// ---------- Reseller packages: bulk orders at the reseller's asking price, then a deal in a private ticket ----------
// Each product needs at least `min` pieces (5 by default). The reseller names the price per piece they want;
// staff and the reseller bargain in the ticket. Deals are kept in the Vault with their status.
var DEAL_DEFAULT = { on: true, min: 5 };
async function dealSettings() { const v = await getJsonSetting("reseller_deal_cfg", null).catch(() => null); return { ...DEAL_DEFAULT, ...v || {} }; }
async function dealList() { try { const v = JSON.parse(await getSetting("reseller_deals") || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } }
var dealHits = /* @__PURE__ */ new Map();
async function handleResellerDeal(req, context) {
  needLogin(req);
  const cfg = await dealSettings();
  if (!cfg.on) throw new HttpError(404, "Reseller packages are closed right now. Ask in our Discord.");
  const b = await req.json().catch(() => ({}));
  if (b.website) throw new HttpError(400, "Couldn't send your offer.");
  const key = createHash("sha256").update("deal:" + (context.ip || "x")).digest("hex"), now = Date.now();
  const hits = (dealHits.get(key) || []).filter((t) => now - t < 60 * 6e4);
  if (hits.length >= 4) throw new HttpError(429, "You've sent a few offers already. Continue in your open ticket.");
  const products = await shopProducts();
  const raw = Array.isArray(b.lines) ? b.lines.slice(0, 20) : [];
  if (!raw.length) throw new HttpError(400, "Add at least one product.");
  const lines = [], seen = new Set();
  for (const [i, l] of raw.entries()) {
    const p = products.find((x) => x.category === l.category && x.product === l.product), t = p?.tiers.find((x) => x.tier === l.tier);
    if (!t) throw new HttpError(400, `Line ${i + 1}: that product isn't available any more.`);
    const k = `${l.category}\n${l.product}\n${l.tier}`;
    if (seen.has(k)) throw new HttpError(400, `${l.product} (${l.tier}) is listed twice.`);
    seen.add(k);
    const qty = Math.floor(Number(l.qty));
    if (!(qty >= cfg.min)) throw new HttpError(400, `${l.product} (${l.tier}): at least ${cfg.min} pieces.`);
    if (qty > 10000) throw new HttpError(400, `${l.product} (${l.tier}): that's too many.`);
    const ask = Math.round(Number(l.ask) * 100) / 100;
    if (!(ask > 0)) throw new HttpError(400, `${l.product} (${l.tier}): enter the price you're asking per piece.`);
    lines.push({ category: l.category, product: l.product, tier: l.tier, qty, ask, regular: t.price != null ? Number(t.price) : null });
  }
  const note = str(b.note, "Message", 1000, false);
  const guild = await shopGuildId();
  const member = await formCustomer(req, b.discord, guild);
  await assertNotBlocked(member);
  const offer = lines.reduce((a, l) => a + l.ask * l.qty, 0), regular = lines.every((l) => l.regular != null) ? lines.reduce((a, l) => a + l.regular * l.qty, 0) : null;
  const th = await openThreadTicket("reseller", { id: String(member.id), username: String(member.username) }, `Package \xB7 ${lines.length} product${lines.length === 1 ? "" : "s"} \xB7 ${pesoShort(offer)}`, null);
  if (!th) throw new HttpError(503, "Reseller tickets aren't set up yet. Please message our staff on Discord.");
  const tbl = lines.map((l) => `**${md(l.product)}** \xB7 ${md(l.tier)}\n${l.qty} pcs \xD7 asking **${pesoShort(l.ask)}**${l.regular != null ? ` (regular ${pesoShort(l.regular)})` : ""} = **${pesoShort(l.ask * l.qty)}**`).join("\n\n");
  const msg = ticketOpenMessage(th.ticket, th.cfg);
  msg.embeds = [{
    title: "Reseller package offer", color: 0xa78bfa,
    description: cut(tbl, 3500),
    fields: [
      { name: "Their offer", value: `**${pesoShort(offer)}** for ${lines.reduce((a, l) => a + l.qty, 0)} pieces`, inline: true },
      ...regular != null ? [{ name: "Regular price", value: `${pesoShort(regular)}${regular > 0 ? ` (${Math.round((1 - offer / regular) * 100)}% less)` : ""}`, inline: true }] : [],
      ...note ? [{ name: "Message", value: cut(note, 1000), inline: false }] : [],
      { name: "Reseller", value: `<@${member.id}>`, inline: false }
    ],
    footer: { text: `Ticket #${th.ticket.id} \xB7 agree the price here, then mark the deal in the Vault (Resellers)` }, timestamp: (/* @__PURE__ */ new Date()).toISOString()
  }];
  await discordSend("POST", `/channels/${th.threadId}/messages`, msg);
  const deals = await dealList();
  const deal = { id: (deals.reduce((a, d) => Math.max(a, d.id || 0), 0) || 0) + 1, userId: String(member.id), username: String(member.username), lines, offer: Math.round(offer * 100) / 100, regular, note, status: "talking", agreed: null, ticketId: th.ticket.id, threadId: th.threadId, at: (/* @__PURE__ */ new Date()).toISOString() };
  await setSetting("reseller_deals", JSON.stringify([deal, ...deals].slice(0, 300)));
  hits.push(now); dealHits.set(key, hits); if (dealHits.size > 5e3) dealHits.clear();
  return json({ ok: true, url: `https://discord.com/channels/${guild}/${th.threadId}` });
}
async function handleDealAction(req, me) {
  const b = await req.json().catch(() => ({}));
  if (b.settings) {
    const min = Math.floor(Number(b.settings.min));
    if (!(min >= 1 && min <= 1000)) throw new HttpError(400, "Minimum pieces must be 1 to 1000.");
    await setSetting("reseller_deal_cfg", JSON.stringify({ on: b.settings.on !== false, min }));
    return json({ ok: true, settings: await dealSettings(), deals: await dealList() });
  }
  const deals = await dealList(), d = deals.find((x) => x.id === Number(b.id));
  if (!d) throw new HttpError(404, "That deal no longer exists.");
  if (b.action === "delete") { await setSetting("reseller_deals", JSON.stringify(deals.filter((x) => x !== d))); return json({ ok: true, deals: deals.filter((x) => x !== d) }); }
  if (!["talking", "agreed", "paid", "done", "declined"].includes(b.status)) throw new HttpError(400, "Pick a status.");
  d.status = b.status;
  if (b.agreed !== undefined) { const a = b.agreed === "" || b.agreed == null ? null : Math.round(Number(b.agreed) * 100) / 100; if (a != null && !(a >= 0)) throw new HttpError(400, "Enter the agreed total."); d.agreed = a; }
  d.by = me; d.updated = (/* @__PURE__ */ new Date()).toISOString();
  await setSetting("reseller_deals", JSON.stringify(deals));
  if (d.threadId) await discordSend("PATCH", `/channels/${d.threadId}`, { name: threadName("reseller", d.username, d.status === "done" ? "done" : d.status === "declined" ? "declined" : "pending") }).catch(() => {});
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Reseller deal #${d.id}`, admin: me, recipient: `@${d.username} (${d.userId})`, note: `${d.status}${d.agreed != null ? ` at ${pesoShort(d.agreed)}` : ""}` });
  return json({ ok: true, deals });
}

// ---------- Customer history: one person's orders, deliveries, tickets and codes ----------
// Used by the website's My account page (the customer's own) and the Vault's Customers page (staff).
var KIND_NAME = { checkout: "Order", inquiry: "Question", concern: "Concern", giveaway: "Giveaway", warranty: "Warranty", reseller: "Reseller deal", partner: "Partnership" };
async function customerHistory(userId, staff = false) {
  userId = String(userId || "");
  if (!/^\d{17,20}$/.test(userId)) throw new HttpError(400, "That isn't a Discord user ID.");
  const guild = await shopGuildId().catch(() => null);
  const link = (ch) => ch && guild ? `https://discord.com/channels/${guild}/${ch}` : null;
  const [orders, dls, tks, codes] = await Promise.all([
    db.select().from(shopOrders).where(eq8(shopOrders.discordUserId, userId)).orderBy(desc3(shopOrders.id)).limit(100),
    db.select({ id: auditLogs.id, code: auditLogs.code, item: auditLogs.item, qty: auditLogs.qty, price: auditLogs.price, recipient: auditLogs.recipient, webOrderId: auditLogs.webOrderId, admin: auditLogs.admin, createdAt: auditLogs.createdAt, vouchId: vouches.id, stars: vouches.stars })
      .from(auditLogs).leftJoin(vouches, eq8(vouches.orderLogId, auditLogs.id))
      .where(and4(eq8(auditLogs.type, "DISPENSE"), sql3`${auditLogs.recipient} like ${"%(" + userId + ")"}`)).orderBy(desc3(auditLogs.id)).limit(200),
    db.select({ id: tickets.id, kind: tickets.kind, threadId: tickets.threadId, subject: tickets.subject, orderRef: tickets.orderRef, status: tickets.status, createdAt: tickets.createdAt, closedAt: tickets.closedAt, userName: tickets.userName }).from(tickets).where(eq8(tickets.userId, userId)).orderBy(desc3(tickets.id)).limit(100),
    db.select().from(discountCodes).where(eq8(discountCodes.userId, userId)).orderBy(desc3(discountCodes.id)).limit(50)
  ]);
  const now = Date.now(), wcfg = await warrantySettings();
  const wsAll = await Promise.all(dls.map((d) => warrantyStatus(d, wcfg)));
  const refOf = new Map(orders.map((o) => [o.id, o.ref]));
  const keysOf = new Map();
  if (!staff && dls.length) {
    const ks = await db.select({ log: stockKeys.dispensedLogId, value: stockKeys.value }).from(stockKeys).where(inArray(stockKeys.dispensedLogId, dls.map((d) => d.id))).orderBy(asc4(stockKeys.id)).catch(() => []);
    for (const k of ks) { if (!keysOf.has(k.log)) keysOf.set(k.log, []); keysOf.get(k.log).push(k.value); }
  }
  const delivered = dls.map((d, i) => ({
    warranty: { state: wsAll[i].state, why: wsAll[i].why, until: wsAll[i].endsAt },
    category: String(d.item || "").split(" / ")[0], product: String(d.item || "").split(" / ")[1], tier: String(d.item || "").split(" / ").slice(2).join(" / "),
    ref: orderRef(d), item: d.item, qty: d.qty, price: d.price != null ? Number(d.price) : null, at: manilaTime(d.createdAt),
    noVouch: isOpti(d.item) || void 0, vouched: d.vouchId != null, stars: d.stars || null,
    order: d.webOrderId ? refOf.get(d.webOrderId) || null : null,
    ...staff ? { id: d.id, by: d.admin, webOrderId: d.webOrderId } : { keys: keysOf.get(d.id) || [] }
  }));
  const byOrder = new Map(); dls.forEach((d) => { if (d.webOrderId) byOrder.set(d.webOrderId, (byOrder.get(d.webOrderId) || 0) + 1); });
  const orderList = orders.map((o) => ({
    ...staff ? { id: o.id, note: o.note } : {},
    ref: o.ref, placed: manilaTime(o.createdAt),
    status: orderStatus(o), done: (o.items || []).filter((l) => l.delivered).length,
    items: (o.items || []).map((l) => ({ product: l.product, tier: l.tier, category: l.category, qty: l.qty, delivered: !!l.delivered })),
    total: Number(o.total), discount: Number(o.discount), code: o.discountCode,
    ticket: o.status === "open" ? link(o.channelId) : null
  }));
  const tkOrd = await orderStatusByTicket(tks.map((t) => t.id)).catch(() => new Map());
  const ticketList = tks.map((t) => ({
    ...staff ? { id: t.id, threadId: t.threadId } : {},
    kind: t.kind, kindName: KIND_NAME[t.kind] || "Ticket", subject: t.subject || "", orderRef: t.orderRef, status: t.status, orderStatus: tkOrd.get(t.id) || null,
    opened: manilaTime(t.createdAt), closed: t.closedAt ? manilaTime(t.closedAt) : null, url: t.status === "open" ? link(t.threadId) : null
  }));
  const codeList = codes.map((c) => {
    const used = c.maxUses != null && c.uses >= c.maxUses, expired = c.expiresAt && c.expiresAt.getTime() < now;
    return { ...staff ? { id: c.id } : {}, code: c.code, label: codeLabel(c), source: c.source || null, expires: c.expiresAt ? manilaTime(c.expiresAt) : null, status: !c.active ? "off" : used ? "used" : expired ? "expired" : "ready" };
  });
  const spent = delivered.reduce((a, d) => a + (d.price || 0), 0);
  // The name to show: the newest one we have on record.
  const nameFrom = orders[0]?.discordName?.replace(/^@/, "") || tks[0]?.userName || (dls[0]?.recipient || "").replace(/\s*\(\d+\)$/, "") || null;
  return {
    name: nameFrom,
    stats: { spent, purchases: delivered.length, orders: orderList.length, openOrders: orderList.filter((o) => o.status === "pending").length, tickets: ticketList.length, openTickets: ticketList.filter((t) => t.status === "open").length, vouches: delivered.filter((d) => d.vouched).length, codesReady: codeList.filter((c) => c.status === "ready").length, since: [orders.at(-1)?.createdAt, tks.at(-1)?.createdAt, dls.at(-1)?.createdAt].filter(Boolean).sort((a, b) => a - b)[0] ? manilaTime([orders.at(-1)?.createdAt, tks.at(-1)?.createdAt, dls.at(-1)?.createdAt].filter(Boolean).sort((a, b) => a - b)[0]) : null },
    orders: orderList, deliveries: delivered, tickets: ticketList, codes: codeList
  };
}
// Website: My account (the logged-in customer only).
async function handleAccount(req) {
  if (!oauthReady()) throw new HttpError(404, "Accounts aren't turned on.");
  const w = readWho(req);
  if (!w) throw new HttpError(401, "Please continue with Discord to see your account.");
  const [h, member, rc] = await Promise.all([customerHistory(w.id), shopGuildId().then((g) => resolveCustomer(w.id, g)).catch(() => null), resellerSettings().catch(() => null)]);
  const [referral, points] = await Promise.all([referralView(w.id).catch(() => ({ on: false })), pointsView(w.id).catch(() => ({ on: false }))]);
  return json({
    user: { username: w.username, display: w.display, avatar: w.avatar },
    inServer: !!member, reseller: member && rc ? isReseller(member, rc) : false,
    ...h, name: undefined, referral, points
  });
}
// Vault: everyone who has ordered, been delivered to or opened a ticket, newest first.
async function handleCustomers(req) {
  const q = String(new URL(req.url).searchParams.get("q") || "").trim().toLowerCase();
  const [orders, tks, dls, bl] = await Promise.all([
    db.select({ id: shopOrders.discordUserId, name: shopOrders.discordName, total: shopOrders.total, status: shopOrders.status, at: shopOrders.createdAt }).from(shopOrders).orderBy(desc3(shopOrders.id)).limit(3000),
    db.select({ id: tickets.userId, name: tickets.userName, status: tickets.status, at: tickets.createdAt }).from(tickets).orderBy(desc3(tickets.id)).limit(3000),
    db.select({ recipient: auditLogs.recipient, price: auditLogs.price, at: auditLogs.createdAt }).from(auditLogs).where(eq8(auditLogs.type, "DISPENSE")).orderBy(desc3(auditLogs.id)).limit(5000),
    blockList().catch(() => [])
  ]);
  const map = new Map();
  const get = (id, name, at) => {
    if (!id || !/^\d{17,20}$/.test(id)) return null;
    let c = map.get(id);
    if (!c) map.set(id, c = { id, name: null, spent: 0, spentMonth: 0, purchases: 0, orders: 0, openOrders: 0, tickets: 0, openTickets: 0, last: 0 });
    if (!c.name && name) c.name = String(name).replace(/^@/, "");
    if (at && at.getTime() > c.last) c.last = at.getTime();
    return c;
  };
  orders.forEach((o) => { const c = get(o.id, o.name, o.at); if (c) { c.orders++; if (o.status === "open") c.openOrders++; } });
  tks.forEach((t) => { const c = get(t.id, t.name, t.at); if (c) { c.tickets++; if (t.status === "open") c.openTickets++; } });
  const month = manilaParts().day.slice(0, 7);
  dls.forEach((d) => { const m = String(d.recipient || "").match(/^(.*?)\s*\((\d{17,20})\)$/); if (!m) return; const c = get(m[2], m[1], d.at); if (c) { c.purchases++; c.spent += Number(d.price || 0); if (manilaParts(d.at).day.slice(0, 7) === month) c.spentMonth += Number(d.price || 0); } });
  let list = [...map.values()].map((c) => ({ ...c, blocked: !!blockedEntry(bl, { id: c.id, username: c.name || "" }), lastAt: c.last ? manilaTime(new Date(c.last)) : null }));
  if (q) list = list.filter((c) => (c.name || "").toLowerCase().includes(q.replace(/^@/, "")) || c.id.includes(q));
  list.sort((a, b) => b.last - a.last);
  return json({ customers: list.slice(0, 500), total: map.size });
}
// Owner only: delete one entry from a customer's history, or everything about them (for test accounts).
// Drafts a Discord post for the sale running in the website pop-up: the discount, until when, the products it covers
// with old and new prices (capped prices included), the minimum purchase and the cap. Staff check it and post it.
var pesoS = (n) => peso(n).replace(".00", "");
async function handleSaleDraft() {
  const promo = await promoSettings();
  const ends = promo.endsAt ? new Date(promo.endsAt) : null;
  if (!promo.on || !promo.title || (ends && ends.getTime() < Date.now())) throw new HttpError(400, "There's no pop-up running right now. Turn one on in Promos & theme first.");
  const title = String(promo.title).replace(/\{name\}/g, promo.name || "").trim();
  const c = promo.reward !== "wheel" && promo.code ? await findCode(promo.code) : null;
  const site = siteUrl();
  const link = /^https?:/.test(promo.link || "") ? promo.link : site + (promo.link || "/shop");
  const until = (d) => manilaTime(d);
  const lines = [];
  const facts = [];
  let note = null;
  if (promo.reward === "wheel") {
    lines.push("Spin the discount wheel on our website for a code.");
  } else if (!c) {
    note = promo.code ? `The code ${promo.code} doesn't exist yet, so prices aren't listed.` : "This pop-up has no code, so prices aren't listed.";
    if (promo.text) lines.push(String(promo.text).replace(/\{name\}/g, promo.name || ""));
  } else {
    if (codeProblem(c)) note = codeProblem(c);
    const v = Number(c.value), pct = c.kind === "percent";
    const cap = pct && c.maxDiscount != null ? Number(c.maxDiscount) : null;
    const allowed = new Set(Array.isArray(c.products) ? c.products : []);
    const deal = (price) => { let off = pct ? price * v / 100 : v; if (cap != null) off = Math.min(off, cap); off = Math.min(off, price); return Math.round((price - off) * 100) / 100; };
    lines.push(`# ${pct ? `${v}% OFF` : `${pesoS(v)} OFF`}`);
    lines.push(`Use code \`${c.code}\` at checkout.`);
    const end = c.expiresAt || ends;
    if (end) lines.push(`-# Ends ${until(end)} (PH time)`);
    const { products } = await loadProducts();
    const byCat = new Map();
    for (const p of products) {
      const tiers = p.tiers.filter((t) => Number(t.price) > 0 && codeCovers(allowed, { category: p.category, product: p.product, tier: t.tier }));
      if (!tiers.length) continue;
      if (!byCat.has(p.category)) byCat.set(p.category, []);
      byCat.get(p.category).push({ name: p.product, tiers: tiers.map((t) => ({ tier: t.tier, was: Number(t.price), now: deal(Number(t.price)) })) });
    }
    const body = [];
    let shown = 0, total = 0;
    for (const [cat, prods] of byCat) for (const p of prods) total++;
    for (const [cat, prods] of byCat) {
      const block = [`### ${cat}`];
      for (const p of prods) {
        block.push(`**${p.name}**`);
        for (const t of p.tiers) block.push(`- ${t.tier} \xB7 ~~${pesoS(t.was)}~~ \u2192 **${pesoS(t.now)}**`);
      }
      const next = [...body, ...block].join("\n");
      if (next.length > 2300) break;
      body.push(...block); shown += prods.length;
    }
    if (body.length) lines.push("---", ...body);
    if (shown < total) lines.push(`-# \u2026and ${total - shown} more in the shop.`);
    if (!total) lines.push("---", "Applies to selected products. See the shop for prices.");
    if (c.minPurchase != null) facts.push(`**Minimum purchase:** ${pesoS(Number(c.minPurchase))}`);
    if (cap != null) facts.push(`**Discount cap:** up to ${pesoS(cap)} off per order`);
    if (c.maxUses != null) facts.push(`**Limited:** ${Math.max(0, c.maxUses - c.uses)} uses left`);
    if (!allowed.size) facts.push("**Covers:** every product");
    if (facts.length) lines.push("---", ...facts);
  }
  const image = promo.image ? (/^https?:/.test(promo.image) ? promo.image : site + promo.image) : "";
  const data = {
    title: title.slice(0, 200),
    body: lines.join("\n").slice(0, 3e3),
    image, color: "#ff5a7a",
    footer: `Prices in PHP${ends ? ` \xB7 Until ${until(ends)}` : ""}`.slice(0, 200),
    inside: true,
    buttons: [{ type: "link", label: (promo.button || "Shop now").slice(0, 80), url: link }, { type: "products", label: "Browse here", style: "secondary" }]
  };
  return json({ data, name: `Sale: ${title}`.slice(0, 80), note });
}
// Owner: load one table from the Netlify backup (export-db.mjs makes one JSON file per table).
async function handleRestoreTable(req, me) {
  const b = await req.json().catch(() => null);
  if (!b || typeof b.table !== "string" || !Array.isArray(b.rows)) throw new HttpError(400, "Send { table, rows }.");
  const t = ALL_TABLES.find((x) => tableNameD1(x) === b.table);
  if (!t) return json({ ok: true, skipped: true, inserted: 0 });
  if (b.first) await db.delete(t);
  const rows = b.rows.map((r) => rowFromBackupD1(t, r));
  let inserted = 0;
  try {
    for (const part of chunks(rows, 200)) inserted += (await db.insert(t).values(part).onConflictDoNothing().returning({ one: sql3`1` })).length;
  } catch (e) {
    console.error("restore", b.table, e);
    throw new HttpError(400, `Couldn't restore ${b.table.replace(/_/g, " ")}: ${String(e && e.message || e).replace(/^.*?:\s*/, "").slice(0, 120)}. Check that you picked the files from the same export.`);
  }
  if (b.last) await db.insert(auditLogs).values({ type: "IMPORT", item: `Restore: ${b.table}`, admin: me, note: `${b.total || inserted} rows from the Netlify backup` }).catch(() => {});
  return json({ ok: true, inserted });
}
async function handleCustomerWipe(req, me) {
  const b = await req.json().catch(() => ({}));
  const uid = String(b.userId || "");
  if (!/^\d{17,20}$/.test(uid)) throw new HttpError(400, "That isn't a Discord user ID.");
  const like = sql3`${auditLogs.recipient} like ${"%(" + uid + ")"}`;
  const restock = !!b.restock;
  const dropLogs = async (ids) => {
    if (!ids.length) return;
    if (restock) await db.update(stockKeys).set({ dispensedLogId: null, dispensedAt: null }).where(inArray(stockKeys.dispensedLogId, ids));
    else await db.delete(stockKeys).where(inArray(stockKeys.dispensedLogId, ids));
    await db.delete(vouches).where(inArray(vouches.orderLogId, ids)).catch(() => {});
    await db.delete(auditLogs).where(inArray(auditLogs.id, ids));
  };
  const id = Number(b.id) || 0;
  if (b.part === "order") {
    const [o] = await db.select().from(shopOrders).where(and4(eq8(shopOrders.id, id), eq8(shopOrders.discordUserId, uid))).limit(1);
    if (!o) throw new HttpError(404, "That order is already gone.");
    await db.delete(shopOrders).where(eq8(shopOrders.id, o.id));
  } else if (b.part === "delivery") {
    const [d] = await db.select({ id: auditLogs.id }).from(auditLogs).where(and4(eq8(auditLogs.id, id), eq8(auditLogs.type, "DISPENSE"), like)).limit(1);
    if (!d) throw new HttpError(404, "That purchase is already gone.");
    await dropLogs([d.id]);
  } else if (b.part === "ticket") {
    const [t] = await db.select().from(tickets).where(and4(eq8(tickets.id, id), eq8(tickets.userId, uid))).limit(1);
    if (!t) throw new HttpError(404, "That ticket is already gone.");
    if (t.threadId && t.status === "open") await discordSend("DELETE", `/channels/${t.threadId}`).catch(() => {});
    await db.delete(ticketFiles).where(eq8(ticketFiles.ticketId, t.id)).catch(() => {});
    await db.delete(tickets).where(eq8(tickets.id, t.id));
  } else if (b.part === "code") {
    await db.delete(discountCodes).where(and4(eq8(discountCodes.id, id), eq8(discountCodes.userId, uid)));
  } else if (b.part === "all") {
    const logs = await db.select({ id: auditLogs.id }).from(auditLogs).where(and4(eq8(auditLogs.type, "DISPENSE"), like));
    await dropLogs(logs.map((l) => l.id));
    const tks = await db.select().from(tickets).where(eq8(tickets.userId, uid));
    for (const t of tks) if (t.threadId && t.status === "open") await discordSend("DELETE", `/channels/${t.threadId}`).catch(() => {});
    if (tks.length) { await db.delete(ticketFiles).where(inArray(ticketFiles.ticketId, tks.map((t) => t.id))).catch(() => {}); await db.delete(tickets).where(eq8(tickets.userId, uid)); }
    await db.delete(shopOrders).where(eq8(shopOrders.discordUserId, uid));
    await db.delete(discountCodes).where(eq8(discountCodes.userId, uid));
    await db.delete(rewards).where(eq8(rewards.userId, uid)).catch(() => {});
    await db.delete(giveawayEntries).where(eq8(giveawayEntries.userId, uid)).catch(() => {});
    await db.delete(settings).where(sql3`${settings.key} like ${"gw_claim:%:" + uid}`).catch(() => {});
  } else throw new HttpError(400, "Pick what to remove.");
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Customer ${uid}`, admin: me, note: b.part === "all" ? `Wiped everything${restock ? ", keys back in stock" : ""}` : `Removed a ${b.part}${restock ? ", keys back in stock" : ""}` });
  return json({ ok: true });
}
// Owner only: the keys of each of a customer's deliveries (the same keys they see on their website account).
async function handleCustomerKeys(req) {
  const id = String(new URL(req.url).searchParams.get("id") || "");
  if (!/^\d{17,20}$/.test(id)) throw new HttpError(400, "That isn't a Discord user ID.");
  const logs = await db.select({ id: auditLogs.id }).from(auditLogs).where(and4(eq8(auditLogs.type, "DISPENSE"), sql3`${auditLogs.recipient} like ${"%(" + id + ")"}`)).orderBy(desc3(auditLogs.id)).limit(200);
  const out = {};
  for (const part of chunks(logs.map((l) => l.id), 90)) {
    const ks = await db.select({ id: stockKeys.id, log: stockKeys.dispensedLogId, value: stockKeys.value }).from(stockKeys).where(inArray(stockKeys.dispensedLogId, part)).orderBy(asc4(stockKeys.id));
    for (const k of ks) (out[k.log] = out[k.log] || []).push({ id: k.id, value: k.value });
  }
  return json({ keys: out });
}
async function handleCustomerOne(req) {
  const id = String(new URL(req.url).searchParams.get("id") || "");
  const [h, member, rc, bl] = await Promise.all([customerHistory(id, true), shopGuildId().then((g) => resolveCustomer(id, g)).catch(() => null), resellerSettings().catch(() => null), blockList().catch(() => [])]);
  const blk = blockedEntry(bl, member || { id, username: h.name || "" });
  const pc = await pointsSettings().catch(() => ({ on: false })), pts = pc.on ? await pointsFor(id, pc).catch(() => null) : null;
  const [[refs]] = await Promise.all([db.select({ n: sql3`count(*)`.mapWith(Number), done: sql3`count(*) filter (where ${rewards.code} like 'done:%')`.mapWith(Number) }).from(rewards).where(and4(eq8(rewards.kind, "referral"), eq8(rewards.userId, id)))]);
  return json({ id, ...h, points: pts, referrals: refs, member: member ? { username: member.username, display: member.display, avatar: member.avatar } : null, inServer: !!member, reseller: member && rc ? isReseller(member, rc) : false, blocked: blk ? { note: blk.note || "" } : null });
}

// ---------- What is in stock, in words (used by the stock channel) ----------
var leftText = (n) => n > 0 ? `${n.toLocaleString("en-US")} left` : "sold out";
function liveTier(t) {
  const s = t.live || { mode: "auto", n: 0 };
  if (t.discordShow === "restock") return "restocking";
  return s.mode === "in" ? "available" : s.mode === "out" ? "sold out" : leftText(s.n);
}
var stockCats = (products, cat) => products.filter((p) => p.category !== OPTI_CATEGORY && (!cat || p.category === cat));
// Sales since the last look, added up per product and length. Free deliveries (prizes, replacements) and PC Optimization aren't announced.
function soldLines(logs, products) {
  const byName = /* @__PURE__ */ new Map();
  for (const l of logs) {
    if (l.type !== "DISPENSE" || !(Number(l.price) > 0) || isOpti(l.item)) continue;
    byName.set(l.item, (byName.get(l.item) || 0) + Math.max(1, Number(l.qty) || 1));
  }
  const out = [];
  for (const [item, qty] of byName) {
    let hit = null;
    for (const p of products) for (const t of p.tiers) if (itemLabel(p.category, p.product, t.tier) === item) hit = { p, t };
    if (hit) out.push({ cat: hit.p.category, prod: hit.p.product, tier: hit.t.tier, one: nitroLine(hit.p), qty, left: liveTier(hit.t) });
  }
  return out;
}
// ---------- Daily report and unpaid-order reminders (run by the scheduled upkeep) ----------
async function opsSettings() {
  const [ch, hour, remind, dm, dmt] = await Promise.all([getSetting("report_channel_id"), getSetting("report_hour"), getSetting("remind_hours"), getSetting("dm_delivery"), getSetting("dm_ticket")]);
  return { reportChannelId: isId2(ch) ? ch : null, reportHour: Number.isFinite(Number(hour)) && hour !== null && hour !== "" ? Number(hour) : 9, remindHours: Number(remind) || 0, dmDelivery: dm !== "0", dmTicket: dmt !== "0" };
}
var manilaParts = (d = /* @__PURE__ */ new Date()) => { const m = new Date(d.getTime() + 8 * 36e5); return { day: m.toISOString().slice(0, 10), hour: m.getUTCHours() }; };
async function dailyReport(force = false) {
  const ops = await opsSettings();
  if (!ops.reportChannelId) return false;
  const nowP = manilaParts();
  if (!force && (nowP.hour !== ops.reportHour || await getSetting("report_last") === nowP.day)) return false;
  const since = new Date(Date.now() - 864e5);
  const [[sales], openOrders, [tk], [vs], lowLimit] = await Promise.all([
    db.select({ total: sql3`coalesce(sum(${auditLogs.price}), 0)`.mapWith(Number), n: sql3`count(*)`.mapWith(Number) }).from(auditLogs).where(and4(salesOnly(), gt2(auditLogs.createdAt, since))),
    db.select({ ref: shopOrders.ref, total: shopOrders.total, createdAt: shopOrders.createdAt, channelId: shopOrders.channelId }).from(shopOrders).where(eq8(shopOrders.status, "open")).orderBy(asc4(shopOrders.createdAt)).limit(10),
    db.select({ n: sql3`count(*)`.mapWith(Number) }).from(tickets).where(eq8(tickets.status, "open")),
    db.select({ n: sql3`count(*)`.mapWith(Number), avg: sql3`coalesce(avg(${vouches.stars}), 0)`.mapWith(Number) }).from(vouches).where(gt2(vouches.createdAt, since)),
    getSetting("lowstock_threshold")
  ]);
  const low = (await cmdLowStock()).embeds?.[0]?.description || "Nothing is running low.";
  const apps = (await resellerApps()).filter((a) => a.status === "pending").length;
  const age = (d) => { const h = Math.round((Date.now() - d.getTime()) / 36e5); return h < 24 ? `${h}h` : `${Math.round(h / 24)}d`; };
  const fields = [
    { name: "Last 24 hours", value: `**${pesoShort(Math.round(sales.total))}** from ${sales.n} deliver${sales.n === 1 ? "y" : "ies"}\n${vs.n} vouch${vs.n === 1 ? "" : "es"}${vs.n ? ` \xB7 ${vs.avg.toFixed(1)}\u2605 average` : ""}`, inline: true },
    { name: "Waiting on you", value: `${openOrders.length} open website order${openOrders.length === 1 ? "" : "s"}\n${tk.n} open ticket${tk.n === 1 ? "" : "s"}${apps ? `\n${apps} reseller application${apps === 1 ? "" : "s"}` : ""}`, inline: true },
    ...openOrders.length ? [{ name: "Oldest open orders", value: cut(openOrders.slice(0, 5).map((o) => `\`${o.ref}\` ${pesoShort(Number(o.total))} \xB7 ${age(o.createdAt)}${o.channelId ? ` \xB7 <#${o.channelId}>` : ""}`).join("\n"), 1024) }] : [],
    { name: `Low stock (${Number(lowLimit) || 3} or fewer)`, value: cut(low, 1024) }
  ];
  const r = await discordSend("POST", `/channels/${ops.reportChannelId}/messages`, { allowed_mentions: { parse: [] }, embeds: [{ title: `Daily report \xB7 ${nowP.day}`, color: BRAND_COLOR, fields, footer: { text: "Sent by the Vault" }, timestamp: (/* @__PURE__ */ new Date()).toISOString() }] });
  if (r.ok && !force) await setSetting("report_last", nowP.day);
  return r.ok;
}
async function unpaidReminders() {
  const ops = await opsSettings();
  if (!(ops.remindHours > 0)) return 0;
  let done = [];
  try { done = JSON.parse(await getSetting("reminded_orders") || "[]"); } catch {}
  const rows = await db.select({ id: shopOrders.id, ref: shopOrders.ref, channelId: shopOrders.channelId, discordUserId: shopOrders.discordUserId, total: shopOrders.total }).from(shopOrders)
    .where(and4(eq8(shopOrders.status, "open"), isNull2(shopOrders.flow), lt2(shopOrders.createdAt, new Date(Date.now() - ops.remindHours * 36e5)), gt2(shopOrders.createdAt, new Date(Date.now() - 14 * 864e5)))).limit(20);
  let n = 0;
  for (const o of rows) {
    if (done.includes(o.id) || !o.channelId) continue;
    const r = await discordSend("POST", `/channels/${o.channelId}/messages`, { content: `<@${o.discordUserId}> Just checking in: your order \`${o.ref}\` (${pesoShort(Number(o.total))}) is still waiting. Need help paying? Reply here and staff will help. Changed your mind? Tell us and we'll close it.`, allowed_mentions: { users: [o.discordUserId] } });
    if (r.ok || r.status === 404) { done.push(o.id); n++; }
  }
  if (n) await setSetting("reminded_orders", JSON.stringify(done.slice(-2e3)));
  return n;
}
async function handleOpsSave(req, me) {
  const b = await req.json().catch(() => ({}));
  const hour = Math.floor(Number(b.reportHour));
  if (!(hour >= 0 && hour <= 23)) throw new HttpError(400, "Pick an hour for the report.");
  const remind = Math.floor(Number(b.remindHours) || 0);
  if (remind < 0 || remind > 168) throw new HttpError(400, "Reminders must be between 0 and 168 hours.");
  const ch = String(b.reportChannelId || "");
  await setSetting("report_channel_id", isId2(ch) ? ch : "");
  await setSetting("report_hour", String(hour));
  await setSetting("remind_hours", String(remind));
  if (typeof b.dmDelivery === "boolean") await setSetting("dm_delivery", b.dmDelivery ? "1" : "0");
  if (typeof b.dmTicket === "boolean") await setSetting("dm_ticket", b.dmTicket ? "1" : "0");
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Reports and reminders", admin: me, note: `Report ${isId2(ch) ? `at ${hour}:00` : "off"}, reminders ${remind ? `after ${remind}h` : "off"}` });
  if (b.test && isId2(ch)) { if (!await dailyReport(true)) throw new HttpError(502, "Saved, but the test report couldn't be posted. Check the bot can send messages in that channel."); }
  return json({ ok: true, ...await opsSettings() });
}
async function handleResellersGet() {
  const cfg = await resellerSettings();
  const { products } = await loadProducts();
  return json({ settings: cfg, apps: await resellerApps(), deals: (await dealList()).map((d) => ({ ...d, at: manilaTime(new Date(d.at)) })), dealCfg: await dealSettings(), blocklist: await blockList(), products: products.map((p) => ({ category: p.category, product: p.product, tiers: p.tiers.map((t) => ({ tier: t.tier, price: t.price, bundleQty: t.bundleQty })) })) });
}
async function handleResellersSave(req, me) {
  const b = await req.json().catch(() => ({}));
  const users = (Array.isArray(b.users) ? b.users : String(b.users || "").split(/[\n,]+/)).map((u) => String(u).trim().replace(/^@+/, "")).filter(Boolean).slice(0, 500);
  if (users.some((u) => u.length > 40)) throw new HttpError(400, "A reseller name is too long.");
  const prices = {};
  for (const [k, v] of Object.entries(b.prices && typeof b.prices === "object" ? b.prices : {})) {
    if (v === "" || v == null) continue;
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0 || n > 1e7) throw new HttpError(400, "Reseller prices must be more than 0.");
    if (String(k).split("\n").length === 3) prices[String(k).slice(0, 300)] = Math.round(n * 100) / 100;
  }
  const minQty = Math.max(1, Math.min(1e4, Math.floor(Number(b.minQty) || 1)));
  const roleId = isId2(String(b.roleId || "")) ? String(b.roleId) : null;
  const v = { on: !!b.on, roleId, users, minQty, prices };
  await setSetting("resellers", JSON.stringify(v));
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Reseller prices", admin: me, note: `${v.on ? "On" : "Off"}, ${Object.keys(prices).length} price(s), ${users.length} reseller(s)${roleId ? " + role" : ""}` });
  return json({ ok: true, settings: v });
}

// ---------- Live updates: a tiny summary the Vault checks every few seconds to see if anything changed ----------
async function handlePulse() {
  const [[o], [t], [l], [k]] = await Promise.all([
    db.select({ max: sql3`coalesce(max(${shopOrders.id}), 0)`.mapWith(Number), open: sql3`count(*) filter (where ${shopOrders.status} = 'open')`.mapWith(Number), n: sql3`count(*)`.mapWith(Number), at: sql3`coalesce(max(json_extract(${shopOrders.flow}, '$.at')), 0)`.mapWith(Number) }).from(shopOrders),
    db.select({ max: sql3`coalesce(max(${tickets.id}), 0)`.mapWith(Number), open: sql3`count(*) filter (where ${tickets.status} = 'open')`.mapWith(Number) }).from(tickets),
    db.select({ max: sql3`coalesce(max(${auditLogs.id}), 0)`.mapWith(Number) }).from(auditLogs),
    db.select({ n: sql3`count(*) filter (where ${stockKeys.dispensedLogId} is null and ${stockKeys.dispensedAt} is null)`.mapWith(Number) }).from(stockKeys)
  ]);
  return json({ orders: { max: o.max, open: o.open, sig: `${o.max}:${o.open}:${o.n}:${o.at}` }, tickets: { max: t.max, open: t.open, sig: `${t.max}:${t.open}` }, logs: `${l.max}:${k.n}` }, 200, { "Cache-Control": "no-store" });
}
// ---------- Bot check: reads the bot's real setup from Discord and says what to fix ----------
var interactionsUrl = () => `${siteUrl()}/api/discord/interactions`;
async function handleBotCheck(req) {
  const checks = [];
  const add = (id, ok, title, detail, fix) => checks.push({ id, ok, title, detail, ...fix ? { fix } : {} });
  const pk = (Netlify.env.get("DISCORD_PUBLIC_KEY") || "").trim();
  if (!botToken()) { add("token", false, "Bot token", "DISCORD_BOT_TOKEN is missing in Cloudflare (Worker → Settings → Variables and Secrets)."); return json({ checks }); }
  const me = await discordGet("/users/@me").catch(() => null);
  if (!me || me.status !== 200) { add("token", false, "Bot token", "Discord didn't accept the bot token. Copy a fresh one from the Developer Portal (Bot, Reset Token) into DISCORD_BOT_TOKEN, then redeploy."); return json({ checks }); }
  add("token", true, "Bot token", `Signed in as ${me.data.username}.`);
  const app = await discordGet("/applications/@me").catch(() => null);
  const a = app?.status === 200 ? app.data : null;
  if (!a) add("app", false, "Application", "Couldn't read the bot's application settings.");
  else {
    add("key", !!pk && pk.toLowerCase() === String(a.verify_key || "").toLowerCase(), "Public key",
      !pk ? "DISCORD_PUBLIC_KEY is missing in Cloudflare (Worker \u2192 Settings \u2192 Variables and Secrets). Copy the Public Key from the Developer Portal (General Information), then redeploy."
        : pk.toLowerCase() === String(a.verify_key || "").toLowerCase() ? "Matches the Developer Portal." : "DISCORD_PUBLIC_KEY in Cloudflare doesn't match the Developer Portal's Public Key. Copy it again, then redeploy.");
    const want = interactionsUrl(), have = a.interactions_endpoint_url || "";
    add("endpoint", have === want, "Interactions endpoint", have === want ? `Buttons and commands go to ${want}.`
      : have ? `It's set to ${have}, but it must be ${want}. Buttons and commands can't reach the shop until this is fixed.` : `It's empty, so Discord doesn't send button clicks or commands anywhere. It must be ${want}.`,
      have === want ? null : { action: "endpoint", label: "Fix it for me" });
    const f = Number(a.flags || 0);
    add("members", (f & (1 << 14 | 1 << 15)) !== 0, "Server Members Intent", (f & (1 << 14 | 1 << 15)) ? "On." : "Off. Turn it on in the Developer Portal (Bot, Privileged Gateway Intents). Checkout and boost rewards need it to find members.");
    add("content", (f & (1 << 18 | 1 << 19)) !== 0, "Message Content Intent", (f & (1 << 18 | 1 << 19)) ? "On." : "Off. Turn it on in the Developer Portal (Bot, Privileged Gateway Intents), or customer messages show blank in Vault tickets.");
  }
  let guild = null;
  try { guild = await shopGuildId(); } catch {}
  add("guild", !!guild, "In your server", guild ? "The bot is in your server." : "The bot isn't in any server. Invite it with the invite link.");
  if (guild && a) {
    const c = await discordGet(`/applications/${a.id}/guilds/${guild}/commands`).catch(() => null);
    const n = Array.isArray(c?.data) ? c.data.length : 0;
    const wantN = (await allCommands()).length;
    add("commands", n >= wantN, "Slash commands", n >= wantN ? `${n} commands are set up.` : n ? `${n} of ${wantN} are set up.` : "Not set up yet.", n >= wantN ? null : { action: "commands", label: "Set them up" });
  }
  const tk = await ticketSettings();
  const set = Object.entries(tk.channels).filter(([, v]) => v).map(([k]) => TICKET_KINDS[k]);
  add("tickets", set.length > 0, "Ticket channels", set.length ? `Set for ${set.join(", ")}.` : "None set, so tickets open in the channel where the button was pressed. Set them in Discord settings, Tickets.");
  const here = siteOrigin(req), apex = here.replace("://www.", "://"), www = here.includes("://www.") ? here : here.replace("://", "://www.");
  const redirects = [...new Set([`${www}/api/auth/discord/callback`, `${apex}/api/auth/discord/callback`, `${siteUrl()}/api/auth/discord/callback`])].filter((u) => !/localhost|127\./.test(u));
  add("login", oauthReady(), "Website login (Continue with Discord)", (oauthReady() ? "On. " : "Off: add DISCORD_CLIENT_SECRET in Cloudflare. ") + `In the Developer Portal → OAuth2 → Redirects, add each of these exactly (no spaces, no slash at the end), then Save Changes: ${redirects.join("  ·  ")}`);
  return json({ checks, invite: a ? `https://discord.com/oauth2/authorize?client_id=${a.id}&permissions=361045814288&scope=bot+applications.commands` : null });
}
async function handleBotFix(req) {
  const b = await req.json().catch(() => ({}));
  if (b.action === "commands") { const r = await syncCommands(true); if (!r.ok) throw new HttpError(502, `Couldn't set up the commands: ${r.error}`); return json({ ok: true }); }
  if (b.action === "endpoint") {
    // Discord checks the address by sending it a test, so this only works on the live site.
    const r = await discordSend("PATCH", "/applications/@me", { interactions_endpoint_url: interactionsUrl() });
    if (!r.ok) throw new HttpError(502, `Discord didn't accept ${interactionsUrl()}: ${r.data?.message || r.status}. Check DISCORD_PUBLIC_KEY matches the Developer Portal, redeploy, then try again.`);
    return json({ ok: true });
  }
  throw new HttpError(400, "Unknown fix.");
}
// ---------- Custom commands: the owner's own slash commands, each replying with a card ----------
var CMD_NAME_RE = /^[a-z0-9_-]{1,32}$/;
async function customCommands() {
  try { const v = JSON.parse(await getSetting("custom_commands") || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
// Built-in commands can be turned off, re-described or made staff-only from the Vault.
var builtinOverrides = () => getJsonSetting("builtin_cmds", {}).catch(() => ({}));
async function builtinCommands() {
  const o = await builtinOverrides();
  return COMMANDS.filter((c) => o[c.name]?.on !== false).map((c) => {
    const x = o[c.name] || {}, { default_member_permissions, ...rest } = c;
    const staff = typeof x.staff === "boolean" ? x.staff : !!default_member_permissions;
    return { ...rest, description: x.description || c.description, ...staff ? { default_member_permissions: STAFF_PERMS } : {} };
  });
}
async function allCommands() {
  const custom = (await customCommands()).filter((c) => c.on !== false).map((c) => ({ type: 1, contexts: [0], name: c.name, description: c.description, ...c.staff ? { default_member_permissions: STAFF_PERMS } : {} }));
  // In Discord's own menu (right-click or hold a message, Apps). Members without staff permissions don't see it at all.
  return [...await builtinCommands(), ...custom, ...(await builtinOverrides()).close?.on === false ? [] : [{ type: 3, contexts: [0], name: "Close ticket", default_member_permissions: STAFF_PERMS }]];
}
async function handleBuiltinSave(req, me) {
  const b = await req.json().catch(() => ({}));
  const names = new Set(COMMANDS.map((c) => c.name)), out = {};
  for (const [name, x] of Object.entries(b.commands || {})) {
    if (!names.has(name) || !x || typeof x !== "object") continue;
    const description = str(x.description, `/${name} description`, 100, false);
    out[name] = { on: x.on !== false, staff: !!x.staff, ...description ? { description } : {} };
  }
  await setSetting("builtin_cmds", JSON.stringify(out));
  const r = await syncCommands(true);
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Built-in commands", admin: me, note: `${Object.values(out).filter((x) => x.on === false).length} turned off` });
  return json({ ok: true, synced: !!r.ok, syncError: r.ok ? null : r.error });
}
async function handleCustomCommandsSave(req, me) {
  const b = await req.json().catch(() => ({}));
  const list = Array.isArray(b.commands) ? b.commands : [];
  if (list.length > 20) throw new HttpError(400, "You can have up to 20 custom commands.");
  const builtin = new Set(COMMANDS.map((c) => c.name)), seen = new Set(), out = [];
  for (const [i, c] of list.entries()) {
    const name = String(c?.name || "").trim().toLowerCase().replace(/^\//, "");
    if (!CMD_NAME_RE.test(name)) throw new HttpError(400, `Command ${i + 1}: use 1 to 32 lowercase letters, numbers, - or _ (no spaces).`);
    if (builtin.has(name)) throw new HttpError(400, `/${name} is a built-in command. Pick another name.`);
    if (seen.has(name)) throw new HttpError(400, `/${name} is listed twice.`);
    seen.add(name);
    const description = str(c.description, `/${name} description`, 100);
    let card;
    try { card = cleanCard(c.card); } catch (e) { throw new HttpError(400, `/${name}: ${e.message}`); }
    out.push({ name, description, private: c.private !== false, on: c.on !== false, staff: !!c.staff, card });
  }
  await setSetting("custom_commands", JSON.stringify(out));
  const r = await syncCommands(true).catch((e) => ({ ok: false, error: e.message }));
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Custom commands", admin: me, note: `Saved ${out.length} command(s)` });
  return json({ ok: true, commands: out, synced: !!r.ok, syncError: r.ok ? null : r.error });
}
async function syncCommands(force = false) {
  const COMMANDS_NOW = await allCommands();
  const want = JSON.stringify(COMMANDS_NOW);
  const guild = await shopGuildId();
  if (!force && await getSetting("commands_synced") === guild + want) return { ok: true, skipped: true };
  const r = await discordSend("PUT", `/applications/${await botUserId()}/guilds/${guild}/commands`, COMMANDS_NOW);
  if (!r.ok) return { ok: false, error: r.data?.message || `Discord answered ${r.status}` };
  await setSetting("commands_synced", guild + want);
  return { ok: true };
}
// What each built-in command does, shown in the Vault.
var COMMAND_HELP = {
  claim: "Gives boosters every reward code they've earned. Only works in the boosts channel. Only they see the reply.",
  codes: "Lists the member's own unused reward codes (vouch and boost codes), with what each one gives.",
  shop: "Buttons to the shop, PC Optimization and the FAQ.",
  stock: "What's in stock right now, by category. Green = in stock, red = out of stock.",
  order: "Looks up one of the member's own orders by Transaction ID, with a Copy keys button.",
  ticket: "Buttons to open a private ticket (only the ticket types that have a channel set).",
  help: "Lists every command.",
  orders: "Staff only. Open website orders, oldest first, with links to their tickets.",
  lowstock: "Staff only. Products at or below your low-stock number, sold out first.",
  customer: "Staff only. A member's orders, money spent, vouches, unused codes, open tickets, and whether they're a reseller or blocked.",
  close: "Staff only. Asks first, then saves the transcript and removes the ticket. Only the staff member sees the question. Staff can also right-click any message in the ticket, then Apps, Close ticket."
};
async function handleCommandSync() {
  const r = await syncCommands(true);
  if (!r.ok) throw new HttpError(502, `Couldn't update the commands: ${r.error}`);
  return json({ ok: true, commands: (await allCommands()).map((c) => c.name) });
}
async function editOriginalData(i, data) {
  try {
    await fetch(`${DISCORD_API}/webhooks/${i.application_id}/${i.token}/messages/@original`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(styleMsg({ allowed_mentions: { parse: [] }, components: [], ...data })), signal: AbortSignal.timeout(8e3) });
  } catch {}
}
var linkBtn = (label, url) => ({ type: 2, style: 5, label, url });
async function cmdCodes(uid) {
  const now = /* @__PURE__ */ new Date();
  const rows = await db.select().from(discountCodes).where(and4(eq8(discountCodes.userId, uid), eq8(discountCodes.active, true))).orderBy(desc3(discountCodes.id)).limit(40);
  const left = rows.filter((c) => !codeProblem(c, now));
  if (!left.length) return { content: "You have no unused reward codes. You get one after vouching for an order, and for boosting the server." };
  return { content: `**Your unused codes** (each works once, only with your Discord account)\n` + left.slice(0, 15).map((c) => `\`${c.code}\` \xB7 ${rewardText(c)}`).join("\n"), components: [{ type: 1, components: [linkBtn("Shop", `${siteUrl()}/shop`)] }] };
}
// /stock: one column. Each category, then its products as sub-bullets with a coloured dot:
// green = more than 5, yellow = 1 to 5, red = out of stock. Products that show price only have no dot.
async function cmdStock() {
  const { products } = await loadProducts();
  const byCat = new Map();
  for (const p of products) {
    // The dot is the stock status, whatever each tier shows in Discord (Price only included).
    const tiers = p.tiers.filter((t) => !t.hidden);
    if (!byCat.has(p.category)) byCat.set(p.category, []);
    if (!tiers.length) continue;
    const counted = tiers.filter((t) => !t.bundleOf && typeof t.stock === "number");
    const n = counted.reduce((a, t) => a + Math.max(0, t.stock), 0);
    const any = tiers.some((t) => t.inStock), always = tiers.some((t) => t.stock === null && t.inStock);
    const dot = !any ? "\u{1F534}" : always || n > 5 ? "\u{1F7E2}" : "\u{1F7E1}";
    byCat.get(p.category).push(`- ${dot} ${md(p.product)}`);
  }
  const blocks = [...byCat].map(([cat, lines]) => `**${md(cat)}**\n${lines.join("\n")}`);
  let desc = "", left = 0;
  for (const b of blocks) { if ((desc + "\n\n" + b).length > 3900) { left++; continue; } desc += (desc ? "\n\n" : "") + b; }
  if (left) desc += `\n\n\u2026and ${left} more categor${left === 1 ? "y" : "ies"} on the website.`;
  return { embeds: [{ title: await tx("stock_title"), color: BRAND_COLOR, description: desc || await tx("stock_empty"), footer: { text: await tx("stock_legend") } }], components: [{ type: 1, components: [linkBtn("Shop", `${siteUrl()}/shop`)] }] };
}
async function cmdOrder(uid, text) {
  const key = parseOrderRef(text || "");
  if (!key) return { content: await tx("order_bad") };
  const [o] = await db.select({ id: auditLogs.id, code: auditLogs.code, item: auditLogs.item, qty: auditLogs.qty, recipient: auditLogs.recipient, createdAt: auditLogs.createdAt, type: auditLogs.type, vouchId: vouches.id }).from(auditLogs).leftJoin(vouches, eq5(vouches.orderLogId, auditLogs.id)).where("code" in key ? eq5(auditLogs.code, key.code) : eq5(auditLogs.id, key.id)).limit(1);
  if (!o || o.type !== "DISPENSE" || recipientId(o.recipient) !== uid) return { content: await tx("order_none") };
  const btns = o.code ? [{ type: 2, style: 2, label: "Copy keys", custom_id: `key:copy:${o.code}` }] : [];
  return { embeds: [{ title: `Order ${orderRef(o)}`, color: BRAND_COLOR, fields: [
    { name: "Item", value: cut(md(o.item || "-"), 1020), inline: true }, { name: "Quantity", value: String(o.qty || 1), inline: true },
    { name: "Date", value: manilaTime(o.createdAt), inline: true }, ...isOpti(o.item) ? [] : [{ name: "Vouch", value: o.vouchId != null ? "Done, thank you!" : "Not yet", inline: true }]
  ] }], components: btns.length ? [{ type: 1, components: btns }] : [] };
}
async function cmdOrders(guildId) {
  const rows = await db.select({ ref: shopOrders.ref, total: shopOrders.total, discordName: shopOrders.discordName, channelId: shopOrders.channelId, createdAt: shopOrders.createdAt }).from(shopOrders).where(eq8(shopOrders.status, "open")).orderBy(asc4(shopOrders.createdAt)).limit(20);
  if (!rows.length) return { content: "No open website orders. All caught up!" };
  const age = (d) => { const h = Math.round((Date.now() - d.getTime()) / 36e5); return h < 1 ? "just now" : h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`; };
  return { embeds: [{ title: `Open website orders (${rows.length})`, color: BRAND_COLOR, description: cut(rows.map((o) => `\`${o.ref}\` **${pesoShort(Number(o.total))}** \xB7 ${md(String(o.discordName || ""))} \xB7 ${age(o.createdAt)}${o.channelId ? ` \xB7 <#${o.channelId}>` : ""}`).join("\n"), 4e3) }] };
}
async function cmdLowStock() {
  const limit = Number(await getSetting("lowstock_threshold")) || 3;
  const rows = await db.select({ category: catalogItems.category, product: catalogItems.product, tier: catalogItems.tier, available: sql3`count(${stockKeys.id}) filter (where ${stockKeys.dispensedLogId} is null and ${stockKeys.dispensedAt} is null)`.mapWith(Number) })
    .from(catalogItems).leftJoin(stockKeys, eq8(stockKeys.itemId, catalogItems.id)).where(and4(eq8(catalogItems.stockMode, "auto"), eq8(catalogItems.hidden, false), isNull2(catalogItems.bundleQty))).groupBy(catalogItems.id);
  const low = rows.filter((r) => r.available <= limit).sort((a, b) => a.available - b.available);
  if (!low.length) return { content: `Nothing is at ${limit} keys or fewer.` };
  return { embeds: [{ title: `Low stock (${limit} or fewer)`, color: 0xffb547, description: cut(low.map((r) => `${r.available === 0 ? "\u{1F534}" : "\u{1F7E1}"} **${md(r.product)}** \xB7 ${md(r.tier)} (${md(r.category)}): ${r.available === 0 ? "sold out" : `${r.available} left`}`).join("\n"), 4e3) }] };
}
async function cmdCustomer(id, resolved) {
  if (!/^\d{17,20}$/.test(id)) return { content: "Pick a member." };
  const u = resolved?.users?.[id];
  const [orders, vs, tk, codes, rc, bl] = await Promise.all([
    db.select({ code: auditLogs.code, id: auditLogs.id, item: auditLogs.item, price: auditLogs.price, createdAt: auditLogs.createdAt }).from(auditLogs).where(and4(eq8(auditLogs.type, "DISPENSE"), sql3`${auditLogs.recipient} like ${"%(" + id + ")"}`)).orderBy(desc3(auditLogs.id)).limit(200),
    db.select({ stars: vouches.stars }).from(vouches).where(eq8(vouches.discordUserId, id)),
    db.select({ id: tickets.id, threadId: tickets.threadId, kind: tickets.kind }).from(tickets).where(and4(eq8(tickets.userId, id), eq8(tickets.status, "open"))),
    db.select().from(discountCodes).where(and4(eq8(discountCodes.userId, id), eq8(discountCodes.active, true))),
    resellerSettings(), blockList()
  ]);
  const spent = orders.reduce((a, o) => a + Number(o.price || 0), 0), avg = vs.length ? (vs.reduce((a, v) => a + v.stars, 0) / vs.length).toFixed(1) : null;
  const unused = codes.filter((c) => !codeProblem(c));
  const blocked = bl.find((x) => x.id === id || (u && x.name && x.name.toLowerCase() === String(u.username).toLowerCase()));
  const tags = [isReseller({ id, username: u?.username || "", roles: resolved?.members?.[id]?.roles || [] }, rc) ? "Reseller" : null, blocked ? "Blocked" : null].filter(Boolean);
  return { embeds: [{ title: u ? String(u.global_name || u.username) : "Member", color: blocked ? 0xff6b6b : BRAND_COLOR, description: `<@${id}>${tags.length ? " \xB7 " + tags.join(" \xB7 ") : ""}${blocked?.note ? `\nBlocked: ${md(blocked.note)}` : ""}`, fields: [
    { name: "Orders", value: `${orders.length} \xB7 ${pesoShort(Math.round(spent))}`, inline: true },
    { name: "Vouches", value: vs.length ? `${vs.length} \xB7 ${avg}\u2605` : "None", inline: true },
    { name: "Unused codes", value: String(unused.length), inline: true },
    { name: "Recent orders", value: cut(orders.slice(0, 5).map((o) => `\`${orderRef(o)}\` ${md(o.item || "")} \xB7 ${manilaTime(o.createdAt)}`).join("\n") || "None", 1024), inline: false },
    { name: "Open tickets", value: tk.length ? tk.map((t) => `<#${t.threadId}> (${TICKET_KINDS[t.kind] || t.kind})`).join(", ") : "None", inline: false }
  ] }] };
}
async function handleCommand(i, context) {
  const user = i.member?.user || i.user, name = i.data?.type === 3 && i.data?.name === "Close ticket" ? "close" : i.data?.name;
  const eph = (data) => Response.json({ type: 4, data: { flags: 64, allowed_mentions: { parse: [] }, ...data } });
  const later = (job) => { context.waitUntil(job().then((d) => editOriginalData(i, d)).catch(async (e) => { console.error("command", name, e); await editOriginalData(i, { content: "Something went wrong. Please try again in a minute." }); })); return Response.json({ type: 5, data: { flags: 64 } }); };
  if (!user || !i.guild_id) return eph({ content: "Please use this command inside the server." });
  const uid = String(user.id);
  const ov = (await builtinOverrides())[name];
  if (ov && ov.on === false) return eph({ content: "That command is turned off." });
  if (ov && ov.staff && !await isStaffMember(i).catch(() => false)) return eph({ content: "That command is for staff only." });
  if (name === "claim") {
    context.waitUntil(boostClaim(i).catch(async (e) => { console.error("claim", e); await editOriginal(i.application_id, i.token, "Something went wrong. Please try again in a minute."); }));
    return Response.json({ type: 5, data: { flags: 64 } });
  }
  if (STAFF_CMDS.has(name)) {
    if (!isStaffMember(i, (await ticketSettings().catch(() => ({}))).staffRoleId)) return eph({ content: "Only staff can use this command." });
    if (name === "orders") return later(() => cmdOrders(i.guild_id));
    if (name === "lowstock") return later(() => cmdLowStock());
    if (name === "customer") return later(() => cmdCustomer(String(i.data?.options?.find((o) => o.name === "member")?.value || ""), i.data?.resolved));
    if (name === "close") return later(async () => {
      const [t] = await db.select({ id: tickets.id, status: tickets.status }).from(tickets).where(eq8(tickets.threadId, String(i.channel_id))).limit(1);
      if (!t) return { content: "Use `/close` inside a ticket thread." };
      // A ticket that is closed but stuck in Discord is removed right away.
      if (t.status !== "closed") return await closeConfirm(t.id);
      try { await closeTicket(t.id, String(user.global_name || user.username)); } catch (e) { if (e instanceof HttpError) return { content: e.message }; throw e; }
      return { content: `Ticket #${t.id} closed. The transcript is saved in the Vault.` };
    });
  }
  if (name === "codes") return later(() => cmdCodes(uid));
  if (name === "stock") return later(() => cmdStock());
  if (name === "order") return later(() => cmdOrder(uid, i.data?.options?.find((o) => o.name === "transaction_id")?.value));
  if (name === "shop") return eph({ content: "**Shop**\nBrowse products, pick a tier and check out on the website.", components: [{ type: 1, components: [linkBtn("Open the shop", `${siteUrl()}/shop`), linkBtn("PC Optimization", `${siteUrl()}/optimization`), linkBtn("FAQ", `${siteUrl()}/faq`)] }] });
  if (name === "ticket") {
    const cfg = await ticketSettings();
    const kinds = Object.keys(TICKET_KINDS).filter((k) => cfg.channels[k]);
    if (!kinds.length) return eph({ content: "Tickets aren't set up yet. Please message staff." });
    return eph({ content: "**What do you need help with?**", components: [0, 5].map((n) => kinds.slice(n, n + 5)).filter((L) => L.length).map((L) => ({ type: 1, components: L.map((k) => ({ type: 2, style: k === "checkout" ? 1 : 2, label: TICKET_KINDS[k], custom_id: `tk:open:${k}` })) })) });
  }
  if (name === "help") return eph({ content: [
    "**Commands**",
    ...(await customCommands().catch(() => [])).filter((c) => c.on !== false && !c.staff).map((c) => `\`/${c.name}\` ${c.description}`),
    "`/shop` Open the shop", "`/stock` See what's in stock", "`/order` Look up one of your orders and copy its keys",
    "`/ticket` Open a support ticket", "`/codes` See your unused reward codes", "`/claim` Claim your server boost reward codes",
    ...isStaffMember(i, (await ticketSettings().catch(() => ({}))).staffRoleId) ? ["", "**Staff**", "`/orders` Open website orders", "`/lowstock` Products running low", "`/customer` A member's orders, vouches and codes", "`/close` Close the ticket you're in"] : [],
    "", "-# Boost rewards: 1 code per boost, then 1 more for every 30 days you keep boosting. Every code works once."
  ].join("\n") });
  const custom = (await customCommands()).find((c) => c.name === name && c.on !== false);
  if (custom?.staff && !isStaffMember(i, (await ticketSettings().catch(() => ({}))).staffRoleId)) return eph({ content: "Only staff can use this command." });
  if (custom) {
    const msg = buildCard(custom.card, i.guild_id);
    return Response.json({ type: 4, data: { ...msg, flags: msg.flags | (custom.private ? 64 : 0) } });
  }
  return eph({ content: "This command isn't available anymore." });
}

// ---------- Forms for the Question and Concern buttons ----------
var SUPPORT_TOPICS = {
  inquiry: ["A product", "Prices or promos", "Payment", "An order I placed", "PC Optimization", "Something else"],
  concern: ["My key or account doesn't work", "I haven't received my order", "Wrong item", "Payment problem", "A staff member or another customer", "Something else"]
};
var askWhere = (title, text, url, here) => ({ flags: 64, allowed_mentions: { parse: [] }, embeds: [{ title, description: text, color: BRAND_COLOR }],
  components: [{ type: 1, components: [{ type: 2, style: 5, label: "Open website", url }, here] }] });
var pickOne = (label, id, options, placeholder) => ({ type: 18, label, component: { type: 3, custom_id: id, placeholder, required: true, options: options.map((o) => ({ label: o, value: o })) } });
// ---------- Ordering inside Discord: a private panel with a cart ----------
// The cart is remembered per member for 2 hours (setting cart:<user id>). Every click redraws the same private message.
var CART_MAX = 5, CART_MS = 2 * 36e5, PAY_WITH = ["GCash", "PayPal"];
async function cartGet(uid) {
  const c = await getJsonSetting(`cart:${uid}`, null);
  return c && Date.now() - (c.at || 0) < CART_MS ? { items: [], code: "", cat: "", pid: 0, tier: "", ...c } : { items: [], code: "", cat: "", pid: 0, tier: "" };
}
var cartSave = (uid, c) => setSetting(`cart:${uid}`, JSON.stringify({ ...c, at: Date.now() }));
var cartDrop = (uid) => db.delete(settings).where(eq8(settings.key, `cart:${uid}`));
var canBuy = (t) => (t.webBuy ?? t.inStock) && t.price != null;
// ---------- Vault: give the member role to everyone already in the server ----------
// Works in small batches so it stays within Cloudflare's and Discord's limits; the Vault keeps calling until it's done.
async function handleMemberRole(req, me) {
  const b = await req.json().catch(() => ({}));
  const roleId = String(b.roleId || "");
  if (!isId2(roleId)) throw new HttpError(400, "Choose the role to give.");
  const guild = await shopGuildId();
  const after = /^\d{1,20}$/.test(String(b.after || "")) ? String(b.after) : "0";
  const r = await discordGet(`/guilds/${guild}/members?limit=1000&after=${after}`);
  if (r.status !== 200 || !Array.isArray(r.data)) throw new HttpError(502, r.status === 403 ? "Discord won't show the member list. Turn on Server Members Intent in the Developer Portal → Bot, then try again." : "Couldn't read the member list. Please try again in a minute.");
  const people = r.data.filter((m) => !m.user?.bot), need = people.filter((m) => !(m.roles || []).includes(roleId));
  const last = r.data.length ? String(r.data[r.data.length - 1].user.id) : after;
  const morePages = r.data.length === 1000;
  if (b.check) return json({ ok: true, members: people.length, missing: need.length, next: morePages ? last : null });
  let done = 0, wait = 0, cursor = after, failed = 0;
  for (const m of need.slice(0, 20)) {
    const x = await discordSend("PUT", `/guilds/${guild}/members/${m.user.id}/roles/${roleId}`);
    if (x.status === 429) { wait = Math.min(30, Math.ceil(Number(x.data?.retry_after) || 5)); break; }
    if (x.status === 403) throw new HttpError(400, "The bot can't give that role. In Server Settings → Roles, move the bot's role above it and give the bot Manage Roles.");
    if (x.ok) done++; else failed++;
    cursor = String(m.user.id);
  }
  const left = need.filter((m) => BigInt(m.user.id) > BigInt(cursor)).length;
  const next = left ? cursor : morePages ? last : null;
  if (done && !next) await db.insert(auditLogs).values({ type: "CATALOG", item: "Member role", admin: me, note: "Given to the members already in the server" });
  return json({ ok: true, done, failed, wait, next });
}

// ---------- Discord buttons: tickets and boost rewards ----------
async function handleSupportInteraction(i, context) {
  const id = i.data?.custom_id || "";
  if (!id.startsWith("tk:")) return null;
  const user = i.member?.user || i.user;
  const eph = (content, components = []) => Response.json({ type: 4, data: { content, flags: 64, components, allowed_mentions: { parse: [] } } });
  if (!user) return eph("Please use this inside the server.");
  if (i.type === 3 && id === "tk:form:inquiry") return formModal("inquiry", await ticketForm("inquiry"));
  if (i.type === 3 && id.startsWith("tk:open:")) {
    const kind = id.split(":")[2];
    const bl = await Promise.race([blockList(), new Promise((r) => setTimeout(() => r([]), 700))]).catch(() => []);
    if (blockedEntry(bl, user)) return eph(await tx("tk_blocked"));
    if (!TICKET_KINDS[kind]) return eph("This button isn't set up anymore.");
    const tform = FORM_DEFAULT[kind] ? await ticketForm(kind) : null;
    if (tform && !tform.on) return eph("This isn't open right now. Please check back later.");
    const open = await Promise.race([
      db.select({ threadId: tickets.threadId }).from(tickets).where(and4(eq8(tickets.userId, String(user.id)), eq8(tickets.kind, kind), eq8(tickets.status, "open"))).limit(1).then((r) => r[0]),
      new Promise((r) => setTimeout(() => r(null), 900))
    ]).catch(() => null);
    // Purchase and Question: the member chooses the website or a ticket here. The ticket always starts with a form.
    if (kind === "checkout" && await checkoutOpen().catch(() => false)) return privBox(whereBox());
    if (kind === "inquiry") return Response.json({ type: 4, data: askWhere("Where would you like to ask?",
      "**On the website:** read the FAQ first, then send your question there.\n**Here in Discord:** fill out a short form and a private ticket opens.",
      `${siteUrl()}/faq#ask`, { type: 2, style: 3, label: "Ask here", custom_id: "tk:form:inquiry" }) });
    if (kind === "concern") return formModal("concern", tform);
    // A winner with an open giveaway ticket can still claim: the new prize is added to that ticket below.
    if (open?.threadId && kind !== "giveaway") return eph(await tx("tk_already", { kind: TICKET_KINDS[kind].toLowerCase(), ticket: `<#${open.threadId}>` }));
    // Giveaway: only winners get a ticket. The bot checks the winner list itself, so no form and no screenshot.
    if (kind === "giveaway") {
      context.waitUntil((async () => {
        const done = (msg, components = []) => editOriginal(i.application_id, i.token, msg, components);
        try {
          const uid = String(user.id), wins = await giveawayWins(uid);
          if (!wins.length) return done(await tx("gw_not_winner"));
          const todo = wins.filter((w) => !w.claimed && !w.late);
          const goTo = (t) => [{ type: 1, components: [{ type: 2, style: 5, label: "View ticket", url: `https://discord.com/channels/${i.guild_id}/${t}` }] }];
          const claimedNow = async (ticketId) => {
            for (const w of todo) await setSetting(`gw_claim:${w.id}:${uid}`, String(ticketId));
            context.waitUntil((async () => { for (const w of todo) { const [g] = await db.select().from(giveaways).where(eq8(giveaways.id, w.id)).limit(1); if (g) await gwRefresh(g).catch(() => {}); } })());
          };
          const [mine] = await db.select({ id: tickets.id, threadId: tickets.threadId }).from(tickets).where(and4(eq8(tickets.userId, uid), eq8(tickets.kind, "giveaway"), eq8(tickets.status, "open"))).limit(1);
          if (mine?.threadId && !todo.length) return done(await tx("tk_already", { kind: TICKET_KINDS.giveaway.toLowerCase(), ticket: `<#${mine.threadId}>` }), goTo(mine.threadId));
          if (mine?.threadId) {
            const add = await discordSend("POST", `/channels/${mine.threadId}/messages`, { allowed_mentions: { parse: [] }, embeds: [{ title: "Another prize to claim", color: BRAND_COLOR, description: `<@${uid}> also won:\n${todo.map((w) => `- **${w.prize}**${w.endedAt ? ` · ended ${manilaTime(w.endedAt)}` : ""}`).join("\n")}\n-# Verified winner, checked by the bot` }] });
            if (add.ok) { await claimedNow(mine.id); return done(await tx("gw_opened", { prizes: todo.map((w) => `**${w.prize}**`).join(", "), ticket: `<#${mine.threadId}>` }), goTo(mine.threadId)); }
          }
          if (!todo.length && wins.some((w) => w.late)) return done(await tx("gw_late", { prizes: wins.filter((w) => w.late).map((w) => `**${w.prize}**`).join(", "), hours: String(wins.find((w) => w.late).claimHours) }));
          if (!todo.length) return done(await tx("gw_claimed", { prizes: wins.map((w) => `**${w.prize}**`).join(", ") }));
          const th = await openThreadTicket("giveaway", { id: uid, username: String(user.username) }, todo.map((w) => w.prize).join(", "), null, i.channel_id ? String(i.channel_id) : null);
          if (!th) return done(await tx("tk_off"));
          const msg = ticketOpenMessage(th.ticket, th.cfg);
          msg.embeds[0].description = [msg.embeds[0].description, `**Verified winner** (checked by the bot):\n${todo.map((w) => `- **${w.prize}**${w.endedAt ? ` · ended ${manilaTime(w.endedAt)}` : ""}`).join("\n")}`].filter(Boolean).join("\n\n");
          await discordSend("POST", `/channels/${th.threadId}/messages`, msg);
          await claimedNow(th.ticket.id);
          return done(await tx("gw_opened", { prizes: todo.map((w) => `**${w.prize}**`).join(", "), ticket: `<#${th.threadId}>` }), [{ type: 1, components: [{ type: 2, style: 5, label: "View ticket", url: `https://discord.com/channels/${i.guild_id}/${th.threadId}` }] }]);
        } catch (e) { console.error("giveaway claim", e); return done(e instanceof HttpError ? e.message : "Something went wrong. Please try again in a minute."); }
      })());
      return Response.json({ type: 5, data: { flags: 64 } });
    }
    if (tform) return formModal(kind, tform);
    return Response.json({ type: 9, data: { custom_id: `tk:new:${kind}`, title: `Open a ticket \xB7 ${TICKET_KINDS[kind]}`, components: [{
      type: 18,
      label: kind === "giveaway" ? "Which giveaway did you win?" : kind === "concern" ? "What's the problem?" : "What do you need help with?",
      component: { type: 4, custom_id: "subject", style: 2, min_length: 3, max_length: 400, required: true }
    }] } });
  }
  if (i.type === 5 && id.startsWith("tk:new:")) {
    const kind = id.split(":")[2];
    const vals = modalValues(i.data?.components), subject = (vals.subject || "").trim();
    context.waitUntil((async () => {
      const done = (msg, components = []) => editOriginal(i.application_id, i.token, msg, components);
      if (kind === "warranty") {
        try {
          const d = await findDeliveryFor(vals.ref, String(user.id));
          if (!d) return done(await tx("wa_not_found"));
          if (d.notYours) return done(await tx("wa_not_yours"));
          const wa = formAnswers(await ticketForm("warranty"), vals).filter((x) => x.id !== "ref"), main = wa.find((x) => x.id === "subject") || wa[0];
          const r = await openWarrantyClaim({ id: String(user.id), username: String(user.username) }, d, main?.a || "", i.channel_id ? String(i.channel_id) : null, wa.filter((x) => x !== main));
          if (!r) return done(await tx("wa_off"));
          return done(`${r.existing ? "Added to your warranty ticket" : "Your warranty ticket is open"}: <#${r.threadId}>\n${r.ws.why}`, ticketRow(i.guild_id, r.threadId));
        } catch (e) { console.error("warranty claim", e); return done(e instanceof HttpError ? e.message : "Something went wrong. Please try again."); }
      }
      try {
        const goTo = (threadId) => ticketRow(i.guild_id, threadId);
        if (["inquiry", "concern", "reseller", "partner"].includes(kind)) { const r = await openFormTicket(i, kind, vals); return done(r.text, r.threadId ? goTo(r.threadId) : []); }
        const th = await openThreadTicket(kind, { id: String(user.id), username: String(user.username) }, subject, null, i.channel_id ? String(i.channel_id) : null);
        if (!th) return done(await tx("tk_off"));
        const msg = ticketOpenMessage(th.ticket, th.cfg);
        if (kind === "giveaway") msg.embeds[0].description = [msg.embeds[0].description, await winnerNote(String(user.id))].filter(Boolean).join("\n\n");
        await discordSend("POST", `/channels/${th.threadId}/messages`, msg);
        return done(await tx("tk_opened", { ticket: `<#${th.threadId}>` }), ticketRow(i.guild_id, th.threadId));
      } catch (e) {
        console.error("ticket open", e);
        return done(e instanceof HttpError ? e.message : "Something went wrong opening your ticket. Please try again.");
      }
    })());
    return Response.json({ type: 5, data: { flags: 64 } });
  }
  if (i.type === 3 && id.startsWith("tk:done:")) {
    const tid = Number(id.split(":")[2]) || 0;
    const [t] = await db.select().from(tickets).where(eq8(tickets.id, tid)).limit(1);
    if (!t) return eph("This ticket isn't in the Vault anymore.");
    if (t.status === "closed") return eph("This ticket is already closed.");
    const cfg = await ticketSettings();
    if (!isStaffMember(i, cfg.staffRoleId)) return eph("Only staff can mark a ticket complete.");
    const by = String(user.global_name || user.username);
    context.waitUntil((async () => {
      await discordSend("PATCH", `/channels/${t.threadId}`, { name: threadName(t.kind, t.userName, "done") }).catch(() => {});
      await db.insert(auditLogs).values({ type: "CATALOG", item: `Ticket #${t.id}`, admin: by, note: "Marked complete" }).catch(() => {});
    })());
    return Response.json({ type: 4, data: { embeds: [{ title: "Ticket completed", description: `Marked complete by <@${user.id}>. Staff can still close the ticket when you're done here.`, color: 3066993 }], allowed_mentions: { parse: [] } } });
  }
  if (i.type === 3 && id.startsWith("tk:need:")) {
    const [t] = await db.select().from(tickets).where(eq8(tickets.id, Number(id.split(":")[2]) || 0)).limit(1);
    if (!t || t.status === "closed") return eph("This ticket is already closed.");
    if (t.userId !== String(user.id)) return eph("Only the customer can press this. To close the ticket, use `/close`.");
    context.waitUntil((async () => {
      await noteTicket(t.id, { c: Date.now(), next: 0 });
      const who = await staffPing((await ticketForm(t.kind).catch(() => ({}))).ping || "all");
      await discordSend("POST", `/channels/${t.threadId}/messages`, box90({ ping: who.text, users: who.users, roles: who.roles, title: "Still needs help", parts: [`<@${t.userId}> still needs help here. This ticket stays open.`] }));
    })().catch((e) => console.error("still needs help", e)));
    return Response.json({ type: 7, data: box90({ title: "Your ticket stays open", color: BRAND_COLOR, parts: ["We told our staff that you still need help. They'll reply in your ticket."], buttons: i.guild_id ? [] : [link90("View ticket", threadUrl(await shopGuildId(), t.threadId))] }) });
  }
  if (i.type === 3 && id === "tk:stay") return Response.json({ type: 7, data: box90({ priv: true, parts: ["The ticket stays open."] }) });
  if (i.type === 3 && (id.startsWith("tk:close:") || id.startsWith("tk:closeok:"))) {
    const tid = Number(id.split(":")[2]) || 0;
    const [t] = await db.select({ id: tickets.id, status: tickets.status, threadId: tickets.threadId }).from(tickets).where(eq8(tickets.id, tid)).limit(1);
    if (!t) return eph("This ticket isn't in the Vault anymore.");
    const cfg = await ticketSettings();
    if (!isStaffMember(i, cfg.staffRoleId)) return eph("Our staff close tickets when you're done here. If you don't need help anymore, just tell us.");
    if (id.startsWith("tk:close:") && t.status !== "closed") return privBox(await closeConfirm(t.id));
    const ask = t.status === "closed" ? null : await closeQuestion(t.id);
    if (ask) return Response.json({ type: 7, data: ask });
    const by = String(user.global_name || user.username);
    context.waitUntil(closeTicket(t.id, by).catch(async (e) => { console.error("ticket close", e); await editOriginalData(i, box90({ priv: true, title: "The ticket is still open", color: AMBER90, parts: [e instanceof HttpError ? e.message : "Something went wrong. Please try again in a minute."] })); }));
    return Response.json({ type: 7, data: box90({ priv: true, parts: [await tx("tk_closing")] }) });
  }
  return null;
}

// ---------- Vault: tickets ----------
// Pending / delivered / cancelled for tickets that belong to a website order.
async function orderStatusByTicket(ids) {
  const map = new Map(); if (!ids.length) return map;
  const os = await db.select({ ticketId: shopOrders.ticketId, status: shopOrders.status, items: shopOrders.items }).from(shopOrders).where(inArray(shopOrders.ticketId, ids));
  for (const o of os) map.set(o.ticketId, orderStatus(o));
  return map;
}
var ticketView = (t) => ({
  id: t.id, kind: t.kind, threadId: t.threadId, userId: t.userId, userName: t.userName, subject: t.subject, orderRef: t.orderRef,
  status: t.status, time: manilaTime(t.createdAt), closedAt: t.closedAt ? manilaTime(t.closedAt) : null, closedBy: t.closedBy
});
async function listTickets() {
  const rows = await db.select({
    id: tickets.id, kind: tickets.kind, threadId: tickets.threadId, userId: tickets.userId, userName: tickets.userName, subject: tickets.subject,
    orderRef: tickets.orderRef, status: tickets.status, createdAt: tickets.createdAt, closedAt: tickets.closedAt, closedBy: tickets.closedBy
  }).from(tickets).orderBy(desc3(tickets.id)).limit(500);
  const guildId = await shopGuildId().catch(() => null);
  const ords = await orderStatusByTicket(rows.map((t) => t.id));
  return json({ tickets: rows.map((t) => ({ ...ticketView(t), orderStatus: ords.get(t.id) || null })), kinds: TICKET_KINDS, guildId });
}
async function ticketMessages(req) {
  const q = new URL(req.url).searchParams;
  let t = null;
  if (q.get("id")) [t] = await db.select().from(tickets).where(eq8(tickets.id, Number(q.get("id")) || 0)).limit(1);
  else if (q.get("order")) {
    const [o] = await db.select().from(shopOrders).where(eq8(shopOrders.id, Number(q.get("order")) || 0)).limit(1);
    if (!o) throw new HttpError(404, "That order no longer exists.");
    if (o.ticketId) [t] = await db.select().from(tickets).where(eq8(tickets.id, o.ticketId)).limit(1);
    else if (o.channelId) return json({ ticket: { id: null, kind: "checkout", threadId: o.channelId, userName: o.discordName.replace(/^@/, ""), subject: `Website order ${o.ref}`, orderRef: o.ref, status: "open", time: manilaTime(o.createdAt) }, messages: await fetchMessages(o.channelId, 1), live: true });
    else throw new HttpError(404, "This order's ticket was closed before transcripts were saved.");
  }
  if (!t) throw new HttpError(404, "That ticket no longer exists.");
  // The website order in this ticket, for the dispenser in the ticket view.
  let order = null;
  if (t.orderRef) {
    const [o] = await db.select().from(shopOrders).where(eq8(shopOrders.ref, t.orderRef)).limit(1);
    if (o) order = { id: o.id, ref: o.ref, items: o.items, subtotal: Number(o.subtotal), discount: Number(o.discount), total: Number(o.total), status: o.status, discountCode: o.discountCode, note: o.note };
  }
  if (t.status === "closed") { const msgs = Array.isArray(t.transcript) ? t.transcript : []; return json({ ticket: ticketView(t), order, messages: msgs, live: false, issue: chatIssue(msgs) }); }
  const st = t.id ? ((await ticketNotes())[t.id] || {}).st : "", msgs = (await fetchMessages(t.threadId, 2)).filter((m) => m.id !== st);
  let issue = chatIssue(msgs);
  if (!msgs.length && t.threadId) {
    const r = await discordGet(`/channels/${t.threadId}/messages?limit=1`).catch(() => null);
    if (r && r.status === 403) issue = "The bot can't read this thread. In the ticket channel, give the bot View Channel, Read Message History and Manage Threads.";
    else if (r && r.status === 404) issue = "This thread was deleted in Discord.";
  }
  return json({ ticket: ticketView(t), order, messages: msgs, live: true, issue });
}
async function ticketReply(req, me) {
  const b = await req.json().catch(() => ({}));
  const e = b.embed && typeof b.embed === "object" ? b.embed : null;
  const content = e ? str(b.content, "Message", 2000, false) : str(b.content, "Message", 2000);
  let embeds;
  if (e) {
    const desc = str(e.description, "Text", 4e3, false);
    const embed = { title: str(e.title, "Title", 256, false) || void 0, description: desc || void 0, footer: e.footer ? { text: str(e.footer, "Footer", 200, false) } : void 0 };
    const color = cleanColor(e.color);
    embed.color = color ? parseInt(color.slice(1), 16) : BRAND_COLOR;
    const img = cleanUrl(e.image, "Image link");
    if (img) embed.image = { url: img };
    if (!embed.title && !embed.description) throw new HttpError(400, "Give the embed a title or some text.");
    embeds = [embed];
  }
  let channelId = null;
  if (b.id) {
    const [t] = await db.select().from(tickets).where(eq8(tickets.id, Number(b.id) || 0)).limit(1);
    if (!t) throw new HttpError(404, "That ticket no longer exists.");
    if (t.status === "closed") throw new HttpError(409, "This ticket is closed.");
    channelId = t.threadId;
  } else if (isId2(b.channelId)) {
    const [o] = await db.select({ id: shopOrders.id }).from(shopOrders).where(eq8(shopOrders.channelId, b.channelId)).limit(1);
    if (!o) throw new HttpError(404, "That ticket isn't linked to an order.");
    channelId = b.channelId;
  }
  if (!channelId) throw new HttpError(400, "Missing ticket.");
  // Sent as the bot, like every other message from the Vault.
  const r = await discordSend("POST", `/channels/${channelId}/messages`, { content: content || void 0, embeds, allowed_mentions: { parse: ["users"] } });
  if (!r.ok) throw new HttpError(502, r.status === 403 ? "The bot can't post in that ticket." : "Discord didn't accept the message. Try again.");
  if (b.id) await noteTicket(Number(b.id), { v: Date.now(), next: 0 }).catch((e) => console.error("ticket note", e));
  return json({ ok: true, message: msgView(r.data) });
}
async function ticketCloseRoute(req, me) {
  const b = await req.json().catch(() => ({}));
  const [o] = await db.select().from(shopOrders).where(and4(eq8(shopOrders.ticketId, Number(b.id) || 0), eq8(shopOrders.status, "open"))).limit(1);
  if (o && flowOf(o)) {
    if (!["cancel", "keep"].includes(b.order)) throw new HttpError(409, "This ticket's order isn't finished yet. Choose what should happen to it first.");
    if (b.order === "cancel") { await orderCancel(o.id, me); const [t2] = await db.select().from(tickets).where(eq8(tickets.id, Number(b.id))).limit(1); return json({ ok: true, ticket: ticketView(t2) }); }
  }
  const t = await closeTicket(Number(b.id) || 0, me, { kept: b.order === "keep" });
  return json({ ok: true, ticket: ticketView(t) });
}

// ---------- Vault: website and Discord settings (owner) ----------
async function getSettingsAll() {
  const [invite, checkout, tos, tk, vch, och, rv, rb, vr, ac, lc, lt, rsc, rsr, bch] = await Promise.all([
    getDiscordInvite(), getCheckoutSettings(), getSetting("tos_text"), ticketSettings(), getVouchChannelId(), getOrderChannelId(), rewardSettings("vouch"), rewardSettings("boost"),
    vouchRoles(), ticketRules(), getSetting("lowstock_channel_id"), getSetting("lowstock_threshold"), getSetting("restock_channel_id"), getSetting("restock_role_id"), getSetting("boost_channel_id")
  ]);
  return {
    website: { discordInvite: invite, checkoutEnabled: checkout.enabled, tos: tos || "" },
    discord: {
      staffRoleId: tk.staffRoleId, vouchChannelId: vch, orderChannelId: och, ticketChannels: tk.channels, welcome: tk.welcome, rewards: { vouch: rv, boost: rb },
      vouchRoles: vr, autoCloseHours: ac.quiet, doneCloseHours: ac.done, lowStock: { channelId: isId2(lc) ? lc : null, threshold: Number(lt) || 0 },
      restock: { channelId: isId2(rsc) ? rsc : null, roleId: isId2(rsr) ? rsr : null },
      ops: await opsSettings(), boostChannelId: isId2(bch) ? bch : null, verify: await verifySettings(), commands: await (async () => { const o = await builtinOverrides(); return COMMANDS.map((c) => ({ name: c.name, description: (o[c.name] || {}).description || c.description, defaultDescription: c.description, help: COMMAND_HELP[c.name] || "", staff: typeof (o[c.name] || {}).staff === "boolean" ? o[c.name].staff : !!c.default_member_permissions, defaultStaff: !!c.default_member_permissions, on: (o[c.name] || {}).on !== false })); })(),
      customCommands: await customCommands()
    },
    kinds: TICKET_KINDS
  };
}
async function handleSettingsGet() {
  const s = await getSettingsAll();
  let channels = [], roles = [], guildId = null, channelsError = null;
  const memberRole = await getSetting("verify_role_id");
  try {
    guildId = await shopGuildId();
    const [ch, ro] = await Promise.all([discordGet(`/guilds/${guildId}/channels`), discordGet(`/guilds/${guildId}/roles`)]);
    const cats = new Map((Array.isArray(ch.data) ? ch.data : []).filter((c) => c.type === 4).map((c) => [String(c.id), c]));
    // Staff-only = @everyone can't see it (on the channel, or on its category).
    const hidden = (c) => { const ow = (c?.permission_overwrites || []).find((o) => String(o.id) === String(guildId)); return ow ? staffOnly(c, ow, memberRole) : null; };
    channels = (Array.isArray(ch.data) ? ch.data : []).filter((c) => c.type === 0 || c.type === 5).map((c) => {
      const cat = c.parent_id ? cats.get(String(c.parent_id)) : null, own = hidden(c);
      return { id: String(c.id), name: String(c.name), category: cat ? String(cat.name) : "", priv: own === null ? hidden(cat) === true : own, cp: cat ? cat.position : -1, p: c.position };
    }).sort((a, b) => a.cp - b.cp || a.p - b.p).map(({ cp, p, ...c }) => c);
    roles = (Array.isArray(ro.data) ? ro.data : []).filter((r) => r.id !== guildId && !r.managed).sort((a, b) => b.position - a.position).map((r) => ({ id: String(r.id), name: String(r.name) }));
    if (ch.status !== 200) channelsError = ch.status === 403 ? "The bot isn't allowed to see your server's channels. Give its role View Channels, or invite it again." : `Discord answered ${ch.status} when loading channels.`;
  } catch (e) { channelsError = !botToken() ? "The bot token is missing in Cloudflare." : "The bot isn't in your Discord server yet, so channels can't be listed. Invite it, then reload."; }
  return json({ ...s, channels, roles, guildId, channelsError });
}
function cleanReward(v) {
  v = v && typeof v === "object" ? v : {};
  const num = (x, max) => { const n = Number(x); return Number.isFinite(n) && n >= 0 ? Math.min(max, Math.round(n * 100) / 100) : null; };
  const kind = v.kind === "amount" ? "amount" : "percent";
  const value = num(v.value, kind === "percent" ? 100 : 1e6);
  if (v.on && !(value > 0)) throw new HttpError(400, "Set the reward discount to more than 0.");
  return { on: !!v.on, kind, value: value || 0, cap: kind === "percent" ? num(v.cap, 1e6) : null, min: num(v.min, 1e6) || 0, days: Math.floor(num(v.days, 365) || 0), noOpti: !!v.noOpti };
}
async function handleSettingsSave(req, me) {
  const b = await req.json().catch(() => ({}));
  if (b.section === "website") {
    let invite = typeof b.discordInvite === "string" ? b.discordInvite.trim() : "";
    if (invite && !/^https?:\/\//i.test(invite)) invite = "https://" + invite.replace(/^\/+/, "");
    invite = invite.replace(/^http:/i, "https:").replace(/\/+$/, "");
    if (invite && !INVITE_RE.test(invite)) throw new HttpError(400, "Paste a Discord invite link like https://discord.gg/abc123.");
    await setSetting("discord_invite", invite);
    await setSetting("checkout_enabled", b.checkoutEnabled ? "1" : "0");
    await setSetting("tos_text", str(b.tos, "Terms of Service", 6e3, false));
    await db.insert(auditLogs).values({ type: "CATALOG", item: "Website settings", admin: me, note: b.checkoutEnabled ? "Saved (website orders on)" : "Saved (website orders paused)" });
  } else if (b.section === "discord") {
    const id = (v, label) => {
      const s = typeof v === "string" ? v.trim() : "";
      if (s && !isId2(s)) throw new HttpError(400, `Choose a valid ${label}.`);
      return s;
    };
    const vch = id(b.vouchChannelId, "vouch channel");
    await setSetting("checkout_staff_role_id", id(b.staffRoleId, "staff role"));
    if (vch) await setSetting("vouch_channel_id", vch);
    await setSetting("order_channel_id", id(b.orderChannelId, "order channel"));
    for (const k of Object.keys(TICKET_KINDS)) {
      const ch = id(b.ticketChannels?.[k], `${TICKET_KINDS[k]} ticket channel`);
      if (ch) {
        const r = await discordGet(`/channels/${ch}`);
        if (r.status !== 200) throw new HttpError(400, `The bot can't see the ${TICKET_KINDS[k]} ticket channel.`);
        if (r.data?.type !== 0) throw new HttpError(400, `The ${TICKET_KINDS[k]} ticket channel must be a normal text channel (forum posts can't be private).`);
      }
      await setSetting(`ticket_channel_${k}`, ch);
      await setSetting(k === "checkout" ? "checkout_welcome" : `ticket_welcome_${k}`, str(b.welcome?.[k], `${TICKET_KINDS[k]} message`, 600, false));
    }
    await setSetting("vouch_role_customer", id(b.vouchRoles?.customer, "customer role"));
    await setSetting("vouch_role_optimized", id(b.vouchRoles?.optimized, "optimized role"));
    for (const [k, v] of [["ticket_quiet_hours", b.autoCloseHours], ["ticket_done_hours", b.doneCloseHours]]) if (v !== undefined) {
      const hours = Math.floor(Number(v) || 0);
      if (hours < 0 || hours > 720) throw new HttpError(400, "Closing hours must be between 0 and 720.");
      await setSetting(k, String(hours));
    }
    await setSetting("lowstock_channel_id", id(b.lowStock?.channelId, "low-stock channel"));
    await setSetting("lowstock_threshold", String(Math.max(0, Math.min(1e4, Math.floor(Number(b.lowStock?.threshold) || 0)))));
    if (b.restock !== undefined) { await setSetting("restock_channel_id", id(b.restock?.channelId, "restock channel")); await setSetting("restock_role_id", id(b.restock?.roleId, "restock role")); }
    await setSetting("reward_vouch", JSON.stringify(cleanReward(b.rewards?.vouch)));
    await setSetting("reward_boost", JSON.stringify(cleanReward(b.rewards?.boost)));
    await setSetting("boost_channel_id", id(b.boostChannelId, "boosts channel"));
    await db.insert(auditLogs).values({ type: "CATALOG", item: "Discord settings", admin: me, note: "Saved" });
    await syncCommands().catch((e) => console.error("commands sync", e));
  } else throw new HttpError(400, "Unknown settings section.");
  return json({ ok: true, ...await getSettingsAll() });
}

// ---------- Permissions for admins ----------
var PERMS = ["dispense", "restock", "inventory", "orders", "tickets", "vouches", "discord", "logs"];
function permsOf(admin) {
  let p = Array.isArray(admin?.perms) ? admin.perms.filter((x) => PERMS.includes(x)) : [];
  if (!p.length) p = admin?.canRestock ? ["dispense", "restock"] : ["dispense"];
  return p;
}
var ROUTE_PERMS = {
  "POST /api/dispense": "dispense", "POST /api/restock": "restock",
  "POST /api/catalog": "inventory", "DELETE /api/catalog": "inventory", "POST /api/category-banner": "inventory", "POST /api/product": "inventory", "DELETE /api/product": "inventory",
  "POST /api/tier": "inventory", "GET /api/keys": "inventory", "POST /api/keys": "inventory", "DELETE /api/keys": "inventory",
  "POST /api/category": "inventory", "POST /api/order": "inventory",
  "GET /api/checkout": "orders", "POST /api/codes": "orders", "DELETE /api/codes": "orders", "POST /api/shop-orders": "orders",
  "GET /api/tickets": "tickets", "GET /api/tickets/messages": "tickets", "POST /api/tickets/reply": "tickets", "POST /api/tickets/close": "tickets",
  "POST /api/vouch-panel": "vouches", "POST /api/media": "discord", "DELETE /api/vouch": "vouches",
  "GET /api/giveaways": "discord", "POST /api/giveaways": "discord", "GET /api/giveaways/entries": "discord", "POST /api/giveaways/action": "discord",
  "POST /api/deliver-service": "orders", "POST /api/order-step": "orders", "POST /api/restock/many": "restock",
  "GET /api/panel-texts": "discord", "POST /api/panel-texts": "discord", "GET /api/forms": "discord", "POST /api/forms": "discord", "GET /api/staff-status": "discord", "POST /api/staff-status": "discord", "POST /api/panels/copy": "discord", "GET /api/boosts": "discord",
  "GET /api/customers": "orders", "GET /api/customers/one": "orders", "GET /api/warranty": "discord",
  "GET /api/finance": "logs", "POST /api/expenses": "logs", "DELETE /api/expenses": "logs",
  "GET /api/messages": "discord", "GET /api/announce/sale": "discord", "POST /api/messages": "discord", "DELETE /api/messages": "discord", "POST /api/messages/repost": "discord", "GET /api/discord/channels": "discord"
};


// ============================================================================
// Added Dec 2026 (round 2): giveaways, scheduled upkeep, code checker,
// service delivery, vouch roles, saved ticket files.
// ============================================================================
var secretFor = (what) => createHash3("sha256").update(`seershop-${what}:` + botToken()).digest("hex");
var unix = (d) => Math.floor(new Date(d).getTime() / 1e3);

// ---------- Public: discount code checker ----------
async function handleCodeCheck(req) {
  const b = await req.json().catch(() => ({}));
  const text = cleanCodeText(b.code);
  if (!/^[A-Z0-9_-]{3,24}$/.test(text)) return json({ found: false });
  const c = await findCode(text);
  if (!c) return json({ found: false });
  const problem = codeProblem(c);
  const v = Number(c.value);
  return json({
    found: true,
    code: c.code,
    discount: c.kind === "percent" ? `${v}% off${c.maxDiscount != null ? ` (up to ${pesoShort(Number(c.maxDiscount))})` : ""}` : `${pesoShort(v)} off`,
    minPurchase: c.minPurchase != null ? Number(c.minPurchase) : null,
    active: !problem,
    reason: problem,
    startsAt: c.startsAt?.toISOString() || null,
    expiresAt: c.expiresAt?.toISOString() || null,
    personal: !!c.userId
  });
}

// ---------- Saved ticket files (Discord's links expire) ----------
var FILE_MAX = 2 * 1024 * 1024, FILES_PER_TICKET = 15;
var fileSig = (id) => createHash3("sha256").update(secretFor("file") + ":" + id).digest("hex").slice(0, 32);
async function keepFiles(ticketId, messages) {
  let n = 0;
  for (const m of messages) {
    for (const a of m.attachments || []) {
      if (n >= FILES_PER_TICKET || !/^https:\/\/(cdn|media)\.discordapp\.(com|net)\//.test(a.url)) continue;
      try {
        const r = await fetch(a.url, { signal: AbortSignal.timeout(8e3) });
        const len = Number(r.headers.get("content-length") || 0);
        if (!r.ok || len > FILE_MAX) continue;
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length > FILE_MAX) continue;
        const [f] = await db.insert(ticketFiles).values({ ticketId, name: String(a.name).slice(0, 200), type: r.headers.get("content-type") || "application/octet-stream", data: buf.toString("base64") }).returning({ id: ticketFiles.id });
        a.url = `/api/tickets/file?id=${f.id}&t=${fileSig(f.id)}`;
        a.saved = true;
        n++;
      } catch {}
    }
  }
  return messages;
}
async function handleTicketFile(req) {
  const q = new URL(req.url).searchParams;
  const id = Number(q.get("id")) || 0;
  if (!id || q.get("t") !== fileSig(id)) return new Response("Not found", { status: 404 });
  const [f] = await db.select().from(ticketFiles).where(eq8(ticketFiles.id, id)).limit(1);
  if (!f) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(f.data, "base64"), { headers: { "Content-Type": f.type, "Content-Disposition": `inline; filename="${f.name.replace(/["\\\r\n]/g, "")}"`, "Cache-Control": "private, max-age=86400" } });
}

// ---------- Service delivery (no keys): gives a Transaction ID so the customer can vouch ----------
async function handleDeliverService(req, me) {
  const b = await req.json().catch(() => ({}));
  const [o] = await db.select().from(shopOrders).where(eq8(shopOrders.id, Number(b.orderId) || 0)).limit(1);
  if (!o) throw new HttpError(404, "That order no longer exists.");
  const line = Number(b.line);
  const l = Array.isArray(o.items) ? o.items[line] : null;
  if (!l) throw new HttpError(404, "That item isn't in the order.");
  if (l.delivered) throw new HttpError(409, "This item is already delivered.");
  if (!o.discordUserId) throw new HttpError(400, "This order has no Discord user.");
  const code = await freshOrderCode();
  const paid = Math.round((Number(l.line) - Number(l.discount || 0)) * 100) / 100;
  const unit = Math.round(paid / l.qty * 100) / 100;
  const [log] = await db.insert(auditLogs).values({
    type: "DISPENSE", code, item: itemLabel(l.category, l.product, l.tier), qty: l.qty, recipient: `${o.discordName} (${o.discordUserId})`,
    note: `Website order ${o.ref}`, admin: me, unit: unit.toFixed(2), price: paid.toFixed(2), channelId: o.channelId, webOrderId: o.id
  }).returning();
  let discord = { ok: false, error: "The ticket is closed" };
  if (o.channelId) {
    const r = await discordSend("POST", `/channels/${o.channelId}/messages`, {
      content: `<@${o.discordUserId}>`,
      allowed_mentions: { users: [o.discordUserId] },
      embeds: [{
        title: "Delivered", color: BRAND_COLOR,
        description: `**${l.product}${l.tier ? ` \xB7 ${l.tier}` : ""}** has been delivered.`,
        fields: receiptFields({ product: l.product, tier: l.tier, qty: l.qty, subtotal: Number(l.line), discount: Number(l.discount || 0), code: o.discountCode, total: paid, ref: code, order: o.ref }),
        footer: { text: `Keep your Transaction ID: you need it for your ${l.category === OPTI_CATEGORY ? "warranty" : "warranty and vouch"}` },
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      }]
    });
    discord = r.ok ? { ok: true } : { ok: false, error: r.data?.message || "Couldn't post in the ticket" };
  }
  await markLineDelivered(o.id, line, code);
  await db.update(auditLogs).set({ discordOk: discord.ok }).where(eq8(auditLogs.id, log.id));
  const guildId = await shopGuildId().catch(() => null);
  // They don't vouch, so the Optimized role comes with the delivery.
  if (guildId && isOpti(log.item)) await giveVouchRole(guildId, String(o.discordUserId), log.item).catch((e) => console.error("optimized role", e));
  if (guildId && o.channelId) await deliveryDm({ member: { id: o.discordUserId }, item: `${l.product} \xB7 ${l.tier}`, qty: l.qty, ref: code, guildId, channelId: o.channelId, cat: l.category, prod: l.product, tier: l.tier, total: paid, subtotal: Number(l.line), discount: Number(l.discount || 0), code: o.discountCode, order: o.ref }).catch(() => false);
  return json({ ok: true, orderId: code, discord });
}

// ---------- Roles: @customer after a product vouch, @optimized when a PC Optimization is delivered ----------
async function vouchRoles() {
  const [c, o] = await Promise.all([getSetting("vouch_role_customer"), getSetting("vouch_role_optimized")]);
  return { customer: isId2(c) ? c : null, optimized: isId2(o) ? o : null };
}
async function giveVouchRole(guildId, userId, item) {
  if (!guildId) return;
  const roles = await vouchRoles();
  const role = String(item || "").startsWith(OPTI_CATEGORY + " /") ? roles.optimized : roles.customer;
  if (!role) return;
  const r = await discordSend("PUT", `/guilds/${guildId}/members/${userId}/roles/${role}`);
  if (!r.ok) console.error("vouch role", r.status, r.data?.message);
  return r.ok;
}

// ---------- Giveaways ----------
var gwView = (g, entries) => ({
  id: g.id, prize: g.prize, description: g.description, channelId: g.channelId, messageId: g.messageId, winners: g.winners,
  endsAt: g.endsAt?.toISOString() || null, endsText: g.endsAt ? manilaTime(g.endsAt) : null, status: g.status,
  winnerIds: g.winnerIds || [], requiredRoleId: g.requiredRoleId, entries: entries ?? 0, createdBy: g.createdBy, time: manilaTime(g.createdAt)
});
// Extras for a giveaway, kept in settings: roles to ping, the banner, how long winners have to claim,
// each winner's claim deadline, everyone who has won it so far, and the reroll history.
var GW_CLAIM_HOURS = 12;
async function gwMeta(id) {
  const m = await getJsonSetting(`gw_meta:${id}`, null).catch(() => null);
  // allow: only members with one of these roles can join (empty = everyone). deny: members with any of these can't.
  return { roles: [], allow: [], deny: [], notify: true, image: "", claimHours: GW_CLAIM_HOURS, deadlines: {}, past: [], log: [], ...m && typeof m === "object" ? m : {} };
}
var gwMetaSave = (id, m) => setSetting(`gw_meta:${id}`, JSON.stringify(m));
var gwClaimed = async (gid, uid) => !!(await getSetting(`gw_claim:${gid}:${uid}`));
// The giveaway post once it's over: the winners, who has claimed, and one deadline line.
var oneLine = (t) => String(t || "").replace(/\s*\n\s*/g, " ");
// {prize}, {winners} and {count} work in every text of a giveaway.
var gwFill = (t, g, ws) => String(t || "").replace(/\{(prize|winners|count)\}/g, (x, k) => k === "prize" ? g.prize : k === "count" ? String(ws.length) : ws.map((w) => `<@${w}>`).join(" "));
async function gwEndedMessage(g, count, m, claimed, claimOn) {
  const ws = g.winnerIds || [], has = (w) => !!claimed && claimed.has(w), now = Date.now();
  const due = (w) => m.deadlines[w] && Date.parse(m.deadlines[w]) > now ? unix(new Date(m.deadlines[w])) : 0;
  const open = claimOn ? ws.filter((w) => !has(w) && due(w)) : [], done = ws.filter(has).length;
  const times = [...new Set(open.map(due))].sort((a, b) => a - b);
  const out = [`Ended <t:${unix(g.endedAt || now)}:f> \u00B7 ${count} ${count === 1 ? "entry" : "entries"}`, "---"];
  if (!ws.length) out.push("### No winner", m.skipped ? "Nobody who joined still has the role for this giveaway." : await tx("gw_none"));
  else {
    out.push(`### ${ws.length === 1 ? "Winner" : `${ws.length} winners`}`);
    ws.forEach((w, k) => out.push(`${ws.length > 1 ? `${k + 1}. ` : ""}<@${w}>${!claimOn ? "" : has(w) ? " \u00B7 **Claimed**" : due(w) ? ` \u00B7 Not claimed yet${times.length > 1 ? `, until <t:${due(w)}:t>` : ""}` : ""}`));
    if (open.length) out.push("---", `**Claim before** <t:${times[0]}:f> (<t:${times[0]}:R>)`, `-# ${oneLine(await tx("gw_after"))}`);
    else if (claimOn && done === ws.length) out.push("---", `-# ${oneLine(await tx("gw_all"))}`);
  }
  if (m.endText) out.push("---", gwFill(m.endText, g, ws));
  return {
    content: "", allowed_mentions: { parse: [] },
    embeds: [{ title: `${g.prize}`, description: out.join("\n"), color: open.length ? 0x5cf0b5 : 0x4e5058, ...m.image ? { image: { url: m.image } } : {}, timestamp: new Date(g.endedAt || g.endsAt).toISOString() }],
    components: open.length ? [{ type: 1, components: [{ type: 2, style: 3, label: "Claim prize", custom_id: "tk:open:giveaway:0" }] }] : []
  };
}
async function gwMessage(g, count, meta, claimed, claimOn) {
  if (g.status !== "running") return await gwEndedMessage(g, count, meta || { deadlines: {} }, claimed, claimOn);
  const m = meta || { roles: [], claimHours: GW_CLAIM_HOURS, deadlines: {} };
  const lines = [];
  if (g.description) lines.push(g.description, "");
  const allow = m.allow || [], deny = m.deny || [];
  lines.push(`**Who can join:** ${allow.length ? allow.map((r) => `<@&${r}>`).join(" ") : g.requiredRoleId ? `<@&${g.requiredRoleId}>` : "Everyone"}`);
  if (deny.length) lines.push(`**Can't join:** ${deny.map((r) => `<@&${r}>`).join(" ")}`);
  if (m.roles.length) lines.push(`**Notified:** ${m.roles.map((r) => `<@&${r}>`).join(" ")}`);
  lines.push("", `**Ends** <t:${unix(g.endsAt)}:R> (<t:${unix(g.endsAt)}:f>)`, `**Winners:** ${g.winners}`);
  lines.push(`**Entries:** ${count}`);
  lines.push("---", `-# Winners claim by pressing **Claim prize**, which opens a giveaway ticket. Claim within **${m.claimHours} hours** or the prize is rerolled.`);
  return {
    content: m.notify && m.roles.length ? m.roles.map((r) => `<@&${r}>`).join(" ") : "",
    allowed_mentions: m.notify && m.roles.length ? { roles: m.roles } : { parse: [] },
    embeds: [{ title: `${g.prize}`, description: lines.join("\n"), color: 0x3b82f6, ...m.image ? { image: { url: m.image } } : {}, footer: { text: "Press Enter to join" }, timestamp: new Date(g.endsAt).toISOString() }],
    components: [{ type: 1, components: [{ type: 2, style: 3, label: "Enter giveaway", custom_id: `gw:enter:${g.id}` }] }]
  };
}
var gwCount = async (id) => (await db.select({ n: sql3`count(*)`.mapWith(Number) }).from(giveawayEntries).where(eq8(giveawayEntries.giveawayId, id)))[0].n;
async function gwRefresh(g) {
  if (!g.messageId) return;
  const meta = await gwMeta(g.id);
  const claimed = new Set();
  for (const w of g.winnerIds || []) if (await gwClaimed(g.id, w)) claimed.add(w);
  const { content, allowed_mentions, ...rest } = await gwMessage(g, await gwCount(g.id), meta, claimed, g.status !== "running" && !!(await ticketSettings()).channels.giveaway);
  // An edit never pings anyone again.
  return await discordSend("PATCH", `/channels/${g.channelId}/messages/${g.messageId}`, { ...rest, allowed_mentions: { parse: [] } });
}
// The winners post. The names are tagged once above the box, so the box only says what to do and by when.
async function gwWinMessage(g, meta, winners, why = "") {
  const claimOn = !!(await ticketSettings()).channels.giveaway, one = winners.length === 1;
  const win = meta.winText ? gwFill(meta.winText, g, winners) : await tx("gw_win", { winners: winners.map((w) => `<@${w}>`).join(" "), prize: g.prize });
  const due = winners.map((w) => meta.deadlines[w]).find(Boolean), t = due ? unix(new Date(due)) : 0;
  const body = [win];
  if (claimOn && t) body.push("---", "### How to claim", meta.howText ? gwFill(meta.howText, g, winners) : await tx("gw_steps"), "---", `**Claim before** <t:${t}:f> (<t:${t}:R>)`, `-# ${oneLine(await tx("gw_after"))}`);
  if (why) body.push(...claimOn && t ? [] : ["---"], `-# ${why}`);
  const title = meta.winTitle ? gwFill(meta.winTitle, { ...g }, winners).replace(/<@\d+>/g, "").trim() : why ? `New winner${one ? "" : "s"}` : one ? "We have a winner" : `We have ${winners.length} winners`;
  return {
    content: winners.map((w) => `<@${w}>`).join(" "),
    allowed_mentions: { users: winners },
    embeds: [{ title, description: body.join("\n"), color: 0x5cf0b5 }],
    components: claimOn ? [{ type: 1, components: [{ type: 2, style: 3, label: "Claim prize", custom_id: "tk:open:giveaway:0" }] }] : []
  };
}
async function gwWinPost(g, meta, winners, why = "") {
  const r = await discordSend("POST", `/channels/${g.channelId}/messages`, { ...await gwWinMessage(g, meta, winners, why), ...g.messageId ? { message_reference: { message_id: g.messageId, fail_if_not_exists: false } } : {} });
  // Remembered so the post can be edited later.
  if (r.ok && r.data?.id) { meta.wins = [...meta.wins || [], { id: String(r.data.id), winners, why }].slice(-10); await gwMetaSave(g.id, meta).catch(() => {}); }
  return r;
}
// The winners posts of a giveaway. Ones sent before v77 weren't remembered, so they're found by their reply to the giveaway.
async function gwWinPosts(g, meta) {
  if (Array.isArray(meta.wins) && meta.wins.length) return meta.wins;
  if (!g.messageId || !g.endedAt) return [];
  const after = String(BigInt(new Date(g.endedAt).getTime() - 5e3 - 14200704e5) << 22n);
  const r = await discordGet(`/channels/${g.channelId}/messages?after=${after}&limit=100`).catch(() => null);
  return (Array.isArray(r?.data) ? r.data : []).filter((m) => m.author?.bot && String(m.message_reference?.message_id || "") === String(g.messageId)).map((m) => {
    const winners = [...new Set([...JSON.stringify([m.content, m.components]).matchAll(/<@(\d{17,20})>/g)].map((x) => x[1]))].filter((w) => (g.winnerIds || []).includes(w));
    const old = (meta.log || []).filter((l) => l.new && winners.includes(l.new));
    return { id: String(m.id), winners, why: old.length ? old.map((l) => `<@${l.old}>`).join(", ") + ` ${old[0].why}.` : "" };
  }).filter((x) => x.winners.length);
}
// Vault: Edit on a posted giveaway. A running one can change everything but its channel; an ended one its texts, banner and claim time.
async function editGiveaway(b, me) {
  const [g] = await db.select().from(giveaways).where(eq8(giveaways.id, Number(b.id) || 0)).limit(1);
  if (!g) throw new HttpError(404, "That giveaway no longer exists.");
  if (g.status === "cancelled") throw new HttpError(409, "This giveaway was cancelled.");
  if (!g.messageId) throw new HttpError(409, "This giveaway has no post to edit.");
  const running = g.status === "running", meta = await gwMeta(g.id), set = { prize: str(b.prize, "Prize", 200), description: str(b.description, "Description", 2e3, false) };
  const claimHours = Math.floor(Number(b.claimHours) || meta.claimHours);
  if (claimHours < 1 || claimHours > 72) throw new HttpError(400, "Claim time is 1 to 72 hours.");
  if (running) {
    const o = gwOptions(b); set.winners = o.winners;
    const endsAt = new Date(String(b.endsAt || ""));
    // The end time is only checked when it was changed, so a small text fix near the end still works.
    if (Number.isNaN(endsAt.getTime())) throw new HttpError(400, "Choose an end time.");
    if (Math.abs(endsAt - g.endsAt) >= 6e4) { if (endsAt.getTime() < Date.now() + 6e4) throw new HttpError(400, "Choose an end time at least a minute from now."); set.endsAt = endsAt; }
    Object.assign(meta, { roles: o.roles, allow: o.allow, deny: o.deny, notify: b.notify !== false });
    set.requiredRoleId = null;
  } else if (claimHours !== meta.claimHours) {
    const add = (claimHours - meta.claimHours) * 36e5, next = {};
    for (const w of g.winnerIds || []) if (meta.deadlines[w]) {
      const t = Date.parse(meta.deadlines[w]) + add;
      if (t < Date.now() + 6e4 && !(await gwClaimed(g.id, w))) throw new HttpError(400, "That claim time has already passed. Choose more hours.");
      next[w] = new Date(t).toISOString();
    }
    meta.deadlines = { ...meta.deadlines, ...next };
  }
  meta.claimHours = claimHours;
  if (b.image !== undefined) meta.image = b.image ? cleanUrl(b.image, "Banner") : "";
  Object.assign(meta, gwTexts(b));
  // Only if it's still in the same state, in case it ended while the form was open.
  const [row] = await db.update(giveaways).set(set).where(and4(eq8(giveaways.id, g.id), eq8(giveaways.status, g.status))).returning();
  if (!row) throw new HttpError(409, "This giveaway just ended. Open it again to edit it.");
  const posts = running ? [] : await gwWinPosts(row, meta);
  if (posts.length) meta.wins = posts;
  await gwMetaSave(g.id, meta);
  const r = await gwRefresh(row);
  await gwAnnounceEdit(row, meta);
  let wins = 0;
  for (const w of posts) {
    // A post whose winners were all replaced keeps what it said.
    if (!w.winners.some((u) => (row.winnerIds || []).includes(u))) continue;
    const x = await discordSend("PATCH", `/channels/${g.channelId}/messages/${w.id}`, { ...await gwWinMessage(row, meta, w.winners, w.why), allowed_mentions: { parse: [] } });
    if (x.ok) wins++;
  }
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Giveaway: ${row.prize}`, admin: me, note: "Edited" });
  if (r && !r.ok) throw new HttpError(502, r.status === 404 ? "Saved, but the giveaway post was deleted in Discord." : "Saved, but Discord didn't accept the change to the post. Try again in a minute.");
  return json({ ok: true, giveaway: gwView(row, await gwCount(g.id)), wins });
}
// The short post in another channel (like #chat) that points members to a giveaway. Only the first send pings.
async function gwAnnounceMessage(g, meta, ping) {
  const guild = await shopGuildId(), a = meta.announce, on = g.status === "running", allow = meta.allow || [];
  const lines = [`**${g.prize}**`];
  if (on) lines.push(`Ends <t:${unix(g.endsAt)}:R> \u00B7 ${g.winners} winner${g.winners === 1 ? "" : "s"}`, `Who can join: ${allow.length ? allow.map((r) => `<@&${r}>`).join(" ") : "Everyone"}`);
  else lines.push((g.winnerIds || []).length ? `Congratulations to ${g.winnerIds.map((w) => `<@${w}>`).join(" ")}!` : meta.skipped ? "Nobody who joined still has the role for it." : "Nobody joined this time.");
  const all = ping && a.ping === "everyone", role = ping && isId2(a.ping) ? a.ping : null;
  return {
    content: all ? "@everyone" : role ? `<@&${role}>` : "",
    allowed_mentions: all ? { parse: ["everyone"] } : role ? { roles: [role] } : { parse: [] },
    embeds: [{ title: on ? "New giveaway" : "Giveaway ended", description: lines.join("\n"), color: on ? 0x5cf0b5 : 0x4e5058 }],
    components: [{ type: 1, components: [{ type: 2, style: 5, label: on ? "Join the giveaway" : "See the winners", url: `https://discord.com/channels/${guild}/${g.channelId}/${g.messageId}` }] }]
  };
}
async function gwAnnounceEdit(g, meta) {
  const a = meta.announce;
  if (a?.id) await discordSend("PATCH", `/channels/${a.channelId}/messages/${a.id}`, await gwAnnounceMessage(g, meta, false)).catch((e) => console.error("giveaway announcement", e));
}
var gwTexts = (b) => ({ winTitle: str(b.winTitle, "Winners title", 150, false) || "", winText: str(b.winText, "Winners message", 1e3, false) || "", howText: str(b.howText, "How to claim", 1e3, false) || "", endText: str(b.endText, "Ended note", 1e3, false) || "" });
function gwOptions(b) {
  const winners = Math.floor(Number(b.winners) || 1);
  if (winners < 1 || winners > 20) throw new HttpError(400, "Winners must be between 1 and 20.");
  const roles = (Array.isArray(b.roles) ? b.roles : []).map(String).filter(isId2).slice(0, 5);
  const roleList = (v) => [...new Set((Array.isArray(v) ? v : []).map(String).filter(isId2))].slice(0, 15);
  const allow = roleList(b.allow), deny = roleList(b.deny);
  if (allow.some((r) => deny.includes(r))) throw new HttpError(400, "A role can't be in both \"Who can join\" and \"Can't join\".");
  return { winners, roles, allow, deny };
}
function pickWinners(ids, n) {
  const pool = [...ids], out = [];
  while (pool.length && out.length < n) out.push(pool.splice(randomBytes3(4).readUInt32BE(0) % pool.length, 1)[0]);
  return out;
}
// Role-only giveaways: a picked winner must still have an allowed role (and none of the blocked ones), and still be in the server.
// The first 10 are asked one by one, then the member list is read once, so a big draw stays within Cloudflare's limit.
// If Discord doesn't answer, the person counts as allowed.
async function gwPick(g, meta, ids, n) {
  const allow = [...meta.allow || [], ...g.requiredRoleId ? [g.requiredRoleId] : []], deny = meta.deny || [];
  if (!allow.length && !deny.length) return { won: pickWinners(ids, n), out: 0 };
  const guild = await shopGuildId(), won = [];
  let out = 0, asked = 0, list = null;
  for (const u of pickWinners(ids, ids.length)) {
    if (won.length >= n) break;
    let r = null;
    if (asked++ < 10) r = await discordGet(`/guilds/${guild}/members/${u}`).catch(() => null);
    else {
      if (!list) { const a = await discordGet(`/guilds/${guild}/members?limit=1000`).catch(() => null); list = new Map((a?.status === 200 && Array.isArray(a.data) ? a.data : []).map((x) => [String(x.user?.id), x])); }
      if (list.has(u)) r = { status: 200, data: list.get(u) }; else if (list.size && list.size < 1000) r = { status: 404 };
    }
    const mine = r?.status === 200 ? (r.data.roles || []).map(String) : null;
    if (r?.status === 404 || mine && (allow.length && !allow.some((x) => mine.includes(x)) || deny.some((x) => mine.includes(x)))) { out++; continue; }
    won.push(u);
  }
  return { won, out };
}
async function endGiveaway(id, by, reroll = false) {
  const [g] = await db.select().from(giveaways).where(eq8(giveaways.id, id)).limit(1);
  if (!g) throw new HttpError(404, "That giveaway no longer exists.");
  if (g.status === "cancelled") throw new HttpError(409, "This giveaway was cancelled.");
  if (g.status === "ended" && !reroll) return g;
  if (reroll) {
    const meta = await gwMeta(id), out = [];
    for (const w of g.winnerIds || []) if (!(await gwClaimed(id, w))) out.push(w);
    if (!out.length) throw new HttpError(409, "Every winner has already claimed, so there's nothing to reroll.");
    return (await gwReplace(g, meta, out, "was rerolled by staff", by)).row;
  }
  const meta = await gwMeta(id);
  const entries = await db.select({ userId: giveawayEntries.userId }).from(giveawayEntries).where(eq8(giveawayEntries.giveawayId, id));
  const { won: winnerIds, out: skipped } = await gwPick(g, meta, entries.map((e) => e.userId), g.winners);
  const until = new Date(Date.now() + meta.claimHours * 36e5).toISOString();
  for (const w of winnerIds) meta.deadlines[w] = until;
  if (skipped) meta.skipped = skipped;
  meta.past = [...new Set([...meta.past, ...winnerIds])];
  await gwMetaSave(id, meta);
  const [row] = await db.update(giveaways).set({ status: "ended", winnerIds, endedAt: /* @__PURE__ */ new Date() }).where(eq8(giveaways.id, id)).returning();
  await gwRefresh(row);
  await gwAnnounceEdit(row, meta);
  if (winnerIds.length) await gwWinPost(row, meta, winnerIds);
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Giveaway: ${g.prize}`, admin: by, note: skipped ? `Ended. ${skipped} skipped, they no longer have the role` : "Ended" });
  return row;
}
// Swap some winners for new ones picked from the other entrants (never someone who already won this giveaway).
async function gwReplace(g, meta, out, why, by) {
  const entries = await db.select({ userId: giveawayEntries.userId }).from(giveawayEntries).where(eq8(giveawayEntries.giveawayId, g.id));
  const taken = new Set([...meta.past, ...g.winnerIds || []]);
  const { won: fresh } = await gwPick(g, meta, entries.map((e) => e.userId).filter((u) => !taken.has(u)), out.length);
  const until = new Date(Date.now() + meta.claimHours * 36e5).toISOString();
  const winnerIds = (g.winnerIds || []).filter((w) => !out.includes(w)).concat(fresh);
  for (const w of out) delete meta.deadlines[w];
  for (const w of fresh) meta.deadlines[w] = until;
  meta.past = [...new Set([...meta.past, ...fresh])];
  meta.log = [...meta.log, ...out.map((w, k) => ({ old: w, new: fresh[k] || null, why, at: (/* @__PURE__ */ new Date()).toISOString() }))].slice(-50);
  await gwMetaSave(g.id, meta);
  const [row] = await db.update(giveaways).set({ winnerIds }).where(eq8(giveaways.id, g.id)).returning();
  await gwRefresh(row);
  await gwAnnounceEdit(row, meta);
  const reason = out.map((w) => `<@${w}>`).join(", ") + ` ${why}.`;
  if (fresh.length) await gwWinPost(row, meta, fresh, reason);
  else await discordSend("POST", `/channels/${g.channelId}/messages`, { embeds: [{ title: "No new winner", description: `**${g.prize}**\nNobody else who joined can win it.\n---\n-# ${reason}`, color: 0x4e5058 }], allowed_mentions: { parse: [] }, ...g.messageId ? { message_reference: { message_id: g.messageId, fail_if_not_exists: false } } : {} });
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Giveaway: ${g.prize}`, admin: by, note: `Rerolled ${out.length}: ${why}` });
  return { row, fresh };
}
// Every few minutes: winners whose claim time ran out without opening a ticket are rerolled, with the reason.
async function gwClaimUpkeep() {
  // Without a giveaway ticket channel nobody can claim, so nobody is rerolled for not claiming.
  if (!(await ticketSettings()).channels.giveaway) return 0;
  const rows = await db.select().from(giveaways).where(and4(eq8(giveaways.status, "ended"), gt2(giveaways.endedAt, new Date(Date.now() - 14 * 864e5)))).limit(30);
  let n = 0;
  for (const g of rows) {
    const meta = await gwMeta(g.id);
    if (!Object.keys(meta.deadlines).length) continue;
    // Giveaways that ended before the new look get their post redrawn once.
    if (meta.look !== 2) { meta.look = 2; await gwMetaSave(g.id, meta); await gwRefresh(g).catch((e) => console.error("giveaway look", e)); }
    const late = [];
    for (const w of g.winnerIds || []) { const dl = meta.deadlines[w]; if (dl && Date.parse(dl) <= Date.now() && !(await gwClaimed(g.id, w))) late.push(w); }
    if (!late.length) continue;
    await gwReplace(g, meta, late, `didn't claim within ${meta.claimHours} hours`, "Auto");
    n += late.length;
  }
  return n;
}
async function listGiveaways() {
  const rows = await db.select().from(giveaways).orderBy(desc3(giveaways.id)).limit(100);
  const counts = rows.length ? await db.select({ id: giveawayEntries.giveawayId, n: sql3`count(*)`.mapWith(Number) }).from(giveawayEntries).where(inArray(giveawayEntries.giveawayId, rows.map((r) => r.id))).groupBy(giveawayEntries.giveawayId) : [];
  const by = new Map(counts.map((c) => [c.id, c.n]));
  const winIds = [...new Set(rows.flatMap((g) => g.winnerIds || []))];
  const names = new Map(winIds.length ? (await db.select({ userId: giveawayEntries.userId, userName: giveawayEntries.userName }).from(giveawayEntries).where(inArray(giveawayEntries.userId, winIds))).map((e) => [e.userId, e.userName]) : []);
  // Every giveaway's extras and claims in one read, so a long list stays within Cloudflare's per-request limit.
  const extra = new Map((await db.select({ key: settings.key, value: settings.value }).from(settings).where(sql3`${settings.key} like 'gw_meta:%' or ${settings.key} like 'gw_claim:%'`)).map((r) => [r.key, r.value]));
  const metaOf = (id) => { let m = null; try { m = JSON.parse(extra.get(`gw_meta:${id}`) || "null"); } catch {} return { roles: [], allow: [], deny: [], notify: true, image: "", claimHours: GW_CLAIM_HOURS, deadlines: {}, past: [], log: [], ...m && typeof m === "object" ? m : {} }; };
  const metas = new Map(rows.map((g) => [g.id, metaOf(g.id)]));
  const more = [...new Set([...metas.values()].flatMap((m) => m.log.flatMap((l) => [l.old, l.new])).filter((u) => u && !names.has(u)))];
  if (more.length) for (const e of await db.select({ userId: giveawayEntries.userId, userName: giveawayEntries.userName }).from(giveawayEntries).where(inArray(giveawayEntries.userId, more))) names.set(e.userId, e.userName);
  const out = [];
  for (const g of rows) {
    const meta = metas.get(g.id);
    const claims = {};
    for (const w of g.winnerIds || []) claims[w] = extra.get(`gw_claim:${g.id}:${w}`) ? "claimed" : meta.deadlines[w] ? (Date.parse(meta.deadlines[w]) > Date.now() ? "waiting" : "late") : "";
    out.push({ ...gwView(g, by.get(g.id) || 0), winnerNames: (g.winnerIds || []).map((w) => names.get(w) || w), claims, deadlines: Object.fromEntries(Object.entries(meta.deadlines).map(([k, v]) => [k, manilaTime(new Date(v))])),
      claimHours: meta.claimHours, notify: meta.notify !== false, winTitle: meta.winTitle || "", winText: meta.winText || "", howText: meta.howText || "", endText: meta.endText || "", roles: meta.roles, allow: meta.allow || [], deny: meta.deny || [], image: meta.image, rerolls: meta.log.map((l) => ({ old: names.get(l.old) || l.old, new: l.new ? names.get(l.new) || l.new : null, why: l.why, time: manilaTime(new Date(l.at)) })) });
  }
  return json({ giveaways: out, announce: await getJsonSetting("gw_announce", null) });
}
async function giveawayEntriesRoute(req) {
  const id = Number(new URL(req.url).searchParams.get("id")) || 0;
  const rows = await db.select().from(giveawayEntries).where(eq8(giveawayEntries.giveawayId, id)).orderBy(asc4(giveawayEntries.id));
  return json({ entries: rows.map((e) => ({ userId: e.userId, userName: e.userName, time: manilaTime(e.createdAt) })) });
}
async function saveGiveaway(req, me) {
  const b = await req.json().catch(() => ({}));
  if (b.id) return await editGiveaway(b, me);
  const prize = str(b.prize, "Prize", 200);
  const description = str(b.description, "Description", 2e3, false);
  const channelId = typeof b.channelId === "string" ? b.channelId.trim() : "";
  if (!isId2(channelId)) throw new HttpError(400, "Choose a channel.");
  const { winners, roles, allow, deny } = gwOptions(b);
  const endsAt = new Date(String(b.endsAt || ""));
  if (Number.isNaN(endsAt.getTime()) || endsAt.getTime() < Date.now() + 6e4) throw new HttpError(400, "Choose an end time at least a minute from now.");
  const requiredRoleId = isId2(b.requiredRoleId) ? b.requiredRoleId : null;
  const claimHours = Math.floor(Number(b.claimHours) || GW_CLAIM_HOURS);
  if (claimHours < 1 || claimHours > 72) throw new HttpError(400, "Claim time is 1 to 72 hours.");
  const image = b.image ? cleanUrl(b.image, "Banner") : "";
  const [g] = await db.insert(giveaways).values({ prize, description, channelId, winners, endsAt, requiredRoleId, createdBy: me }).returning();
  const meta = { roles, allow, deny, notify: b.notify !== false, image, claimHours, deadlines: {}, past: [], log: [], look: 2, ...gwTexts(b) };
  await gwMetaSave(g.id, meta);
  const r = await discordSend("POST", `/channels/${channelId}/messages`, await gwMessage(g, 0, meta));
  if (!r.ok) {
    await db.delete(giveaways).where(eq8(giveaways.id, g.id));
    await db.delete(settings).where(eq8(settings.key, `gw_meta:${g.id}`)).catch(() => {});
    throw new HttpError(502, r.status === 403 ? "The bot can't post in that channel." : "Discord didn't accept the giveaway. Try again.");
  }
  const [row] = await db.update(giveaways).set({ messageId: String(r.data.id) }).where(eq8(giveaways.id, g.id)).returning();
  // Tell the chat channel about it. If that fails, the giveaway itself is still up.
  let warning = "";
  if (b.announce !== undefined) await setSetting("gw_announce", JSON.stringify({ channelId: isId2(b.announce?.channelId) ? b.announce.channelId : "", ping: b.announce?.ping === "everyone" || isId2(b.announce?.ping) ? String(b.announce.ping) : "none" }));
  if (isId2(b.announce?.channelId)) {
    meta.announce = { channelId: String(b.announce.channelId), ping: b.announce.ping === "everyone" || isId2(b.announce.ping) ? String(b.announce.ping) : "none" };
    const x = await discordSend("POST", `/channels/${meta.announce.channelId}/messages`, await gwAnnounceMessage(row, meta, true));
    if (x.ok && x.data?.id) meta.announce.id = String(x.data.id);
    else { delete meta.announce; warning = x.status === 403 ? "The giveaway is posted, but the bot can't send messages in the announcement channel." : "The giveaway is posted, but the announcement couldn't be sent."; }
    await gwMetaSave(g.id, meta);
  }
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Giveaway: ${prize}`, admin: me, note: `Posted, ${winners} winner(s), ends ${manilaTime(endsAt)}` });
  return json({ ok: true, giveaway: gwView(row, 0), warning });
}
async function giveawayAction(req, me) {
  const b = await req.json().catch(() => ({}));
  const id = Number(b.id) || 0;
  if (b.action === "end") return json({ ok: true, giveaway: gwView(await endGiveaway(id, me), await gwCount(id)) });
  if (b.action === "reroll") return json({ ok: true, giveaway: gwView(await endGiveaway(id, me, true), await gwCount(id)) });
  if (b.action === "cancel") {
    const [g] = await db.update(giveaways).set({ status: "cancelled", endedAt: /* @__PURE__ */ new Date() }).where(eq8(giveaways.id, id)).returning();
    if (!g) throw new HttpError(404, "That giveaway no longer exists.");
    if (g.messageId) await discordSend("DELETE", `/channels/${g.channelId}/messages/${g.messageId}`);
    const an = (await gwMeta(id)).announce;
    if (an?.id) await discordSend("DELETE", `/channels/${an.channelId}/messages/${an.id}`).catch(() => {});
    await db.insert(auditLogs).values({ type: "CATALOG", item: `Giveaway: ${g.prize}`, admin: me, note: "Cancelled" });
    return json({ ok: true });
  }
  throw new HttpError(400, "Unknown action.");
}
async function handleGiveawayInteraction(i, context) {
  const id = i.data?.custom_id || "";
  if (i.type !== 3 || !id.startsWith("gw:")) return null;
  const user = i.member?.user || i.user;
  const eph = (content, components = []) => Response.json({ type: 4, data: { content, flags: 64, components, allowed_mentions: { parse: [] } } });
  if (!user || !i.member) return eph("Please enter from inside the server.");
  const gid = Number(id.split(":")[2]) || 0;
  const [g] = await db.select().from(giveaways).where(eq8(giveaways.id, gid)).limit(1);
  if (!g || g.status !== "running" || g.endsAt.getTime() <= Date.now()) return eph("This giveaway has ended.");
  if (id.startsWith("gw:leave:")) {
    await db.delete(giveawayEntries).where(and4(eq8(giveawayEntries.giveawayId, gid), eq8(giveawayEntries.userId, String(user.id))));
    context.waitUntil(gwRefresh(g).catch(() => {}));
    return eph("You left the giveaway.");
  }
  if (g.requiredRoleId && !(i.member.roles || []).includes(g.requiredRoleId)) return eph(`You need the <@&${g.requiredRoleId}> role to enter.`);
  {
    const m = await gwMeta(gid), mine = i.member.roles || [];
    const blocked = (m.deny || []).find((r) => mine.includes(r));
    if (blocked) return eph(`This giveaway isn't open to members with the <@&${blocked}> role.`);
    if ((m.allow || []).length && !m.allow.some((r) => mine.includes(r))) return eph(`This giveaway is only for ${m.allow.map((r) => `<@&${r}>`).join(", ")}.`);
  }
  try {
    await db.insert(giveawayEntries).values({ giveawayId: gid, userId: String(user.id), userName: String(user.username) });
  } catch {
    return eph("You're already in this giveaway. Good luck!", [{ type: 1, components: [{ type: 2, style: 2, label: "Leave giveaway", custom_id: `gw:leave:${gid}` }] }]);
  }
  context.waitUntil(gwRefresh(g).catch(() => {}));
  return eph(`You're in! Winners are picked <t:${unix(g.endsAt)}:R>.`);
}
// A giveaway ticket says whether the member is on a recent winner list.
// Giveaways this member won in the last 30 days, and whether each prize was already claimed in a ticket.
async function giveawayWins(userId) {
  const recent = await db.select({ id: giveaways.id, prize: giveaways.prize, winnerIds: giveaways.winnerIds, endedAt: giveaways.endedAt }).from(giveaways).where(and4(eq8(giveaways.status, "ended"), gt2(giveaways.endedAt, new Date(Date.now() - 30 * 864e5)))).orderBy(desc3(giveaways.endedAt)).limit(50);
  const won = recent.filter((g) => (g.winnerIds || []).includes(userId));
  return Promise.all(won.map(async (g) => {
    const meta = await gwMeta(g.id), dl = meta.deadlines[userId];
    const claimed = await gwClaimed(g.id, userId);
    return { id: g.id, prize: g.prize, endedAt: g.endedAt, claimed, late: !claimed && !!dl && Date.parse(dl) <= Date.now(), claimHours: meta.claimHours };
  }));
}
async function winnerNote(userId) {
  const recent = await db.select({ prize: giveaways.prize, winnerIds: giveaways.winnerIds }).from(giveaways).where(and4(eq8(giveaways.status, "ended"), gt2(giveaways.endedAt, new Date(Date.now() - 30 * 864e5)))).orderBy(desc3(giveaways.id)).limit(50);
  const won = recent.filter((g) => (g.winnerIds || []).includes(userId)).map((g) => g.prize);
  return won.length ? `**Verified winner:** ${won.join(", ")}` : "**Not on a winner list** from the last 30 days. Staff will check.";
}

// ---------- Scheduled upkeep (called every 5 minutes by netlify/functions/maintenance.mjs) ----------
var snowflakeMs = (id) => Number(BigInt(id) >> 22n) + 14200704e5;
async function handleCron(req) {
  if (!botToken() || req.headers.get("x-cron-key") !== secretFor("cron")) return new Response("Forbidden", { status: 403 });
  const done = { giveaways: 0, closed: 0, lowStock: 0, boostReminders: 0 };
  await syncCommands().catch((e) => console.error("commands sync", e));
  done.boostReminders = await boostUpkeep().catch((e) => { console.error("boost upkeep", e); return 0; });

  await db.delete(settings).where(and4(sql3`${settings.key} like 'cart:%'`, lt2(settings.updatedAt, new Date(Date.now() - 864e5)))).catch((e) => console.error("old carts", e));
  done.report = await dailyReport().catch((e) => { console.error("daily report", e); return false; });
  done.unpaidReminders = await unpaidReminders().catch((e) => { console.error("unpaid reminders", e); return 0; });
  // 1. End giveaways whose time is up.
  const due = await db.select({ id: giveaways.id }).from(giveaways).where(and4(eq8(giveaways.status, "running"), lt2(giveaways.endsAt, /* @__PURE__ */ new Date()))).limit(10);
  for (const g of due) { await endGiveaway(g.id, "Auto").catch((e) => console.error("giveaway end", e)); done.giveaways++; }
  done.gwRerolls = await gwClaimUpkeep().catch((e) => { console.error("giveaway claims", e); return 0; });
  // 3. Low-stock alert, once per tier until it's restocked.
  const alertCh = await getSetting("lowstock_channel_id");
  const limit = Number(await getSetting("lowstock_threshold")) || 0;
  if (isId2(alertCh) && limit > 0) {
    const rows = await db.select({ id: catalogItems.id, category: catalogItems.category, product: catalogItems.product, tier: catalogItems.tier, available: sql3`count(${stockKeys.id}) filter (where ${stockKeys.dispensedLogId} is null and ${stockKeys.dispensedAt} is null)`.mapWith(Number) })
      .from(catalogItems).leftJoin(stockKeys, eq8(stockKeys.itemId, catalogItems.id)).where(and4(eq8(catalogItems.stockMode, "auto"), eq8(catalogItems.hidden, false), isNull2(catalogItems.bundleQty))).groupBy(catalogItems.id);
    let alerted = [];
    try { alerted = JSON.parse(await getSetting("lowstock_alerted") || "[]"); } catch {}
    const low = rows.filter((r) => r.available <= limit);
    const fresh = low.filter((r) => !alerted.includes(r.id));
    if (fresh.length) {
      const r = await discordSend("POST", `/channels/${alertCh}/messages`, { allowed_mentions: { parse: [] }, embeds: [{ title: "Low stock", color: 0xffb547, description: fresh.map((x) => `• **${x.product}** \xB7 ${x.tier} (${x.category}): ${x.available === 0 ? "**sold out**" : `${x.available} left`}`).join("\n").slice(0, 4e3) }] });
      if (r.ok) done.lowStock = fresh.length;
    }
    if (!fresh.length || done.lowStock) await setSetting("lowstock_alerted", JSON.stringify(low.map((r) => r.id)));
  }
  return json({ ok: true, ...done });
}

// ---------- Copy key: sends the keys alone, as plain text, so they can be long-pressed and copied ----------
async function keyCopy(i, code) {
  const user = i.member?.user || i.user;
  const eph = (content) => Response.json({ type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] } } });
  const [log] = await db.select().from(auditLogs).where(eq8(auditLogs.code, code)).limit(1);
  if (!log || log.type !== "DISPENSE") return eph("That order wasn't found.");
  if (recipientId(log.recipient) !== String(user?.id)) return eph("Only the customer who received this order can copy its keys.");
  const keys = await db.select({ value: stockKeys.value }).from(stockKeys).where(eq8(stockKeys.dispensedLogId, log.id)).orderBy(asc4(stockKeys.id));
  if (!keys.length) return eph("No keys are stored for this order. Ask staff in your ticket.");
  const text = keys.map((k) => k.value).join("\n");
  const body = text.length <= 1900 ? text : text.slice(0, 1900) + "\n\u2026 (the rest is in the file on your receipt)";
  return Response.json({ type: 4, data: { content: body, flags: 64, allowed_mentions: { parse: [] }, keepText: true } });
}

// ---------- Sales and expenses ----------
function rangeOf(req) {
  const q = new URL(req.url).searchParams;
  const from = q.get("from") ? new Date(q.get("from")) : null, to = q.get("to") ? new Date(q.get("to")) : null;
  return { from: from && !Number.isNaN(from.getTime()) ? from : null, to: to && !Number.isNaN(to.getTime()) ? to : null };
}
async function handleFinance(req) {
  const { from, to } = rangeOf(req);
  const inRange = (col) => and4(...[from ? gt2(col, from) : null, to ? lt2(col, to) : null].filter(Boolean));
  const salesWhere = from || to ? and4(salesOnly(), inRange(auditLogs.createdAt)) : salesOnly();
  const [sales] = await db.select({ total: sql3`coalesce(sum(${auditLogs.price}), 0)`.mapWith(Number), n: sql3`count(*)`.mapWith(Number) }).from(auditLogs).where(salesWhere);
  const top = await db.select({ item: auditLogs.item, total: sql3`coalesce(sum(${auditLogs.price}), 0)`.mapWith(Number), qty: sql3`coalesce(sum(${auditLogs.qty}), 0)`.mapWith(Number) })
    .from(auditLogs).where(salesWhere).groupBy(auditLogs.item).orderBy(sql3`2 desc`).limit(8);
  const ex = await db.select().from(expenses).where(from || to ? inRange(expenses.spentOn) : void 0).orderBy(desc3(expenses.spentOn), desc3(expenses.id)).limit(500);
  const spent = ex.reduce((a, e) => a + Number(e.amount), 0);
  return json({
    sales: sales.total, orders: sales.n, expenses: Math.round(spent * 100) / 100, net: Math.round((sales.total - spent) * 100) / 100,
    top: top.map((t) => ({ item: t.item, total: t.total, qty: t.qty })),
    list: ex.map((e) => ({ id: e.id, amount: Number(e.amount), category: e.category, note: e.note, date: e.spentOn.toISOString(), dateText: manilaTime(e.spentOn), by: e.createdBy }))
  });
}
async function saveExpense(req, me) {
  const b = await req.json().catch(() => ({}));
  const amount = Number(b.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e8) throw new HttpError(400, "Enter an amount more than 0.");
  const category = str(b.category, "Where it went", 40).toUpperCase();
  const note = str(b.note, "Note", 300, false);
  const spentOn = b.date ? new Date(String(b.date)) : /* @__PURE__ */ new Date();
  if (Number.isNaN(spentOn.getTime())) throw new HttpError(400, "Choose a valid date.");
  const [row] = await db.insert(expenses).values({ amount: amount.toFixed(2), category, note, spentOn, createdBy: me }).returning();
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Expense ${category}`, admin: me, note: `${peso(amount)}${note ? " \xB7 " + note : ""}` });
  return json({ ok: true, id: row.id });
}
async function deleteExpense(req, me) {
  const b = await req.json().catch(() => ({}));
  const [row] = await db.delete(expenses).where(eq8(expenses.id, Number(b.id) || 0)).returning();
  if (!row) throw new HttpError(404, "That expense no longer exists.");
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Expense ${row.category}`, admin: me, note: `Deleted ${peso(Number(row.amount))}` });
  return json({ ok: true });
}

// ---------- Owner only: delete single entries from a list ----------
async function handlePurge(req) {
  const b = await req.json().catch(() => ({}));
  const ids = [...new Set((Array.isArray(b.ids) ? b.ids : [b.id]).map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 500);
  if (!ids.length) throw new HttpError(400, "Nothing picked to delete.");
  const list = sql3.join(ids.map((n) => sql3`${n}`), sql3`, `);
  let n = 0;
  if (b.kind === "log") {
    // Keys sold in these orders are removed too, so they can't come back as available stock.
    await db.execute(sql3`DELETE FROM stock_keys WHERE dispensed_log_id IN (${list})`);
    n = (await db.delete(auditLogs).where(inArray(auditLogs.id, ids)).returning({ id: auditLogs.id })).length;
  } else if (b.kind === "ticket") {
    const rows = await db.select({ id: tickets.id, status: tickets.status }).from(tickets).where(inArray(tickets.id, ids));
    if (rows.some((t) => t.status === "open")) throw new HttpError(400, "Close open tickets before deleting them.");
    await db.execute(sql3`DELETE FROM ticket_files WHERE ticket_id IN (${list})`);
    n = (await db.delete(tickets).where(inArray(tickets.id, ids)).returning({ id: tickets.id })).length;
  } else if (b.kind === "order") {
    const rows = await db.select({ id: shopOrders.id, status: shopOrders.status }).from(shopOrders).where(inArray(shopOrders.id, ids));
    if (rows.some((o) => o.status === "open")) throw new HttpError(400, "Complete or cancel open orders before deleting them.");
    n = (await db.delete(shopOrders).where(inArray(shopOrders.id, ids)).returning({ id: shopOrders.id })).length;
  } else if (b.kind === "giveaway") {
    const rows = await db.select({ id: giveaways.id, status: giveaways.status }).from(giveaways).where(inArray(giveaways.id, ids));
    if (rows.some((g) => g.status === "running")) throw new HttpError(400, "End or cancel a running giveaway before deleting it.");
    n = (await db.delete(giveaways).where(inArray(giveaways.id, ids)).returning({ id: giveaways.id })).length;
  } else throw new HttpError(400, "Unknown list.");
  return json({ ok: true, deleted: n });
}

// ---------- Owner only: start fresh (clears data, keeps products, prices, settings and team) ----------
var RESET_PARTS = ["stock", "logs", "orders", "tickets", "expenses", "giveaways", "rewards"];
async function handleReset(req, me) {
  const b = await req.json().catch(() => ({}));
  if (b.confirm !== "RESET") throw new HttpError(400, "Type RESET to confirm.");
  const parts = new Set((Array.isArray(b.parts) ? b.parts : []).filter((p) => RESET_PARTS.includes(p)));
  if (!parts.size) throw new HttpError(400, "Pick at least one thing to clear.");
  const run = (q) => db.execute(q);
  const wipe = async (...names) => { for (const n of names) { await run(sql3.raw(`DELETE FROM "${n}"`)); await run(sql3.raw(`DELETE FROM sqlite_sequence WHERE name = '${n}'`)).catch(() => {}); } };
  if (parts.has("stock")) await wipe("stock_keys");
  if (parts.has("logs")) {
    // Sold keys point at log rows; drop them so they can't come back as "available".
    if (!parts.has("stock")) await run(sql3`DELETE FROM stock_keys WHERE dispensed_log_id IS NOT NULL OR dispensed_at IS NOT NULL`);
    await run(sql3`DELETE FROM vouches`);
    await run(sql3`DELETE FROM audit_logs`);
    await run(sql3`DELETE FROM sqlite_sequence WHERE name IN ('audit_logs', 'vouches')`).catch(() => {});
  }
  if (parts.has("orders")) await wipe("shop_orders");
  if (parts.has("tickets")) await wipe("ticket_files", "tickets");
  if (parts.has("expenses")) await wipe("expenses");
  if (parts.has("giveaways")) await wipe("giveaway_entries", "giveaways");
  if (parts.has("rewards")) {
    await wipe("rewards");
    await run(sql3`DELETE FROM discount_codes WHERE user_id IS NOT NULL`);
  }
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Start fresh", admin: me, note: `Cleared: ${[...parts].join(", ")}` });
  return json({ ok: true, cleared: [...parts] });
}

// ---------- Website content edited in the Vault (texts, FAQ, custom CSS, announcement bar) ----------
async function siteExtras() {
  const [content, css, announce, ask, guild, look, promo] = await Promise.all([getSetting("site_content"), getSetting("site_css"), getSetting("site_announce"), getSetting("ticket_channel_inquiry"), shopGuildId().catch(() => null), themeSettings(), promoSettings()]);
  let c = {};
  try { c = JSON.parse(content || "{}") || {}; } catch {}
  const wheel = await wheelSettings().catch(() => null), wheelOk = !!(wheel && wheel.on && oauthReady());
  const music = null; // v57: background music removed
  const pr = await livePromo(promo);
  if (pr && pr.reward === "wheel" && !wheelOk) pr.reward = "code";
  return { content: c, css: css || "", announce: announce || "", askUrl: isId2(ask) && guild ? `https://discord.com/channels/${guild}/${ask}` : null, theme: liveTheme(look), music, promo: pr, wheel: wheelOk ? { title: wheel.title, pages: wheel.pages, launcher: wheel.launcher !== false } : null, referral: (await referralSettings().catch(() => ({}))).on && oauthReady() ? true : false, deal: await dealSettings().catch(() => DEAL_DEFAULT) };
}
// ---------- Seasonal themes and the promo pop-up ----------
var THEMES = ["default", "christmas", "halloween", "newyear", "valentines", "summer"];
var THEME_DEFAULT = { theme: "default", auto: false, lights: true, particles: true, cardLights: true, scrollbar: true, scene: true, banner: true, bannerTitle: "", bannerText: "" };
var themeSettings = () => getJsonSetting("site_theme", THEME_DEFAULT);
// "Switch by date": Halloween Oct 15-31, Christmas Dec 1-26, New Year Dec 27 - Jan 7, Valentine's Feb 7-15 (Manila time).
function seasonFor(d = /* @__PURE__ */ new Date()) {
  const m = new Date(d.getTime() + 8 * 36e5), mo = m.getUTCMonth() + 1, day = m.getUTCDate();
  if (mo === 10 && day >= 15) return "halloween";
  if (mo === 12 && day <= 26) return "christmas";
  if ((mo === 12 && day >= 27) || (mo === 1 && day <= 7)) return "newyear";
  if (mo === 2 && day >= 7 && day <= 15) return "valentines";
  return "default";
}
function liveTheme(t) {
  const name = t.auto ? seasonFor() : THEMES.includes(t.theme) ? t.theme : "default";
  const hex = (v) => /^#[0-9a-fA-F]{6}$/.test(v || "") ? v : null;
  const colors = t.colors && t.colors.on && hex(t.colors.accent) ? { accent: hex(t.colors.accent), accent2: hex(t.colors.accent2) || hex(t.colors.accent) } : null;
  // Banner words belong to the season they were written for, so a Christmas greeting never shows on New Year.
  const own = !t.bannerFor || t.bannerFor === name;
  // Settings saved before v85 have no scene or banner yet: both start switched on.
  return { name, lights: !!t.lights, particles: !!t.particles, cardLights: !!t.cardLights, scrollbar: !!t.scrollbar, scene: t.scene !== false, banner: t.banner === false ? null : own ? { title: t.bannerTitle || "", text: t.bannerText || "" } : { title: "", text: "" }, colors };
}
var PROMO_DEFAULT = { on: false, style: "auto", badge: "", title: "", text: "", code: "", endsAt: null, button: "Shop now", link: "/shop", image: "", cats: [], badgeText: "", pages: "all", every: "visit", version: 1 };
var promoSettings = () => getJsonSetting("site_promo", PROMO_DEFAULT);
async function livePromo(p) {
  if (!p.on) return null;
  if (p.endsAt && Date.parse(p.endsAt) < Date.now()) return null;
  // A pop-up that hands out a code stops showing once the code no longer works.
  if (p.reward !== "wheel" && p.code) { const c = await findCode(p.code).catch(() => null); if (!c || codeProblem(c)) return null; }
  const { on, codeKind, codeValue, codeUses, ...rest } = p;
  return rest;
}
// Saving a pop-up with a code creates that code in Discount codes (or updates the one it made before).
async function promoCode(promo, me) {
  if (promo.reward === "wheel" || !promo.code || !(promo.codeValue > 0)) return null;
  const ends = promo.endsAt ? new Date(promo.endsAt) : null;
  const c = await findCode(promo.code);
  if (!c) {
    await db.insert(discountCodes).values({ code: promo.code, kind: promo.codeKind, value: String(promo.codeValue), expiresAt: ends, maxUses: promo.codeUses, active: true, source: "promo", createdBy: me });
    return "created";
  }
  if (c.source !== "promo") return "kept";
  await db.update(discountCodes).set({ kind: promo.codeKind, value: String(promo.codeValue), expiresAt: ends, maxUses: promo.codeUses, active: true }).where(eq8(discountCodes.id, c.id));
  return "updated";
}
async function handleAppearanceSave(req, me) {
  const b = await req.json().catch(() => ({}));
  const t = b.theme || {};
  const hx = (v) => /^#[0-9a-fA-F]{6}$/.test(v || "") ? v : null;
  const theme = { theme: THEMES.includes(t.theme) ? t.theme : "default", auto: !!t.auto, lights: t.lights !== false, particles: t.particles !== false, cardLights: t.cardLights !== false, scrollbar: t.scrollbar !== false,
    scene: t.scene !== false, banner: t.banner !== false, bannerTitle: String(t.bannerTitle || "").trim().slice(0, 60), bannerText: String(t.bannerText || "").trim().slice(0, 160), bannerFor: t.auto ? seasonFor() : THEMES.includes(t.theme) ? t.theme : "default",
    colors: t.colors && hx(t.colors.accent) ? { on: !!t.colors.on, accent: hx(t.colors.accent), accent2: hx(t.colors.accent2) || hx(t.colors.accent) } : null };
  const p = b.promo || {}, old = await promoSettings();
  const link = String(p.link || "/shop").trim();
  if (!/^(\/[^\s]*|https:\/\/[^\s]+)$/.test(link)) throw new HttpError(400, "The button link must start with / (a page on your site) or https://.");
  const endsAt = p.endsAt ? new Date(p.endsAt) : null;
  if (endsAt && Number.isNaN(endsAt.getTime())) throw new HttpError(400, "Pick a valid end date.");
  const image = String(p.image || "").trim();
  if (image && !/^https:\/\/|^\/api\/media\//.test(image)) throw new HttpError(400, "Upload the picture, or use an https:// link.");
  const promo = {
    on: !!p.on, style: ["auto", ...THEMES, "birthday"].includes(p.style) ? p.style : "auto",
    badge: str(p.badge, "Badge", 20, false), title: str(p.title, "Title", 80, !!p.on), text: str(p.text, "Text", 220, false),
    code: cleanCodeText(p.code).slice(0, 24), endsAt: endsAt ? endsAt.toISOString() : null,
    button: str(p.button, "Button text", 30, false) || "Shop now", link, image,
    cats: (Array.isArray(p.cats) ? p.cats : []).map((x) => String(x).slice(0, 60)).slice(0, 30), badgeText: str(p.badgeText, "Card badge", 12, false),
    pages: ["all", "home", "shop"].includes(p.pages) ? p.pages : "all", every: ["visit", "day", "once"].includes(p.every) ? p.every : "day",
    name: str(p.name, "Name", 30, false), reward: p.reward === "wheel" ? "wheel" : "code",
    codeKind: p.codeKind === "amount" ? "amount" : "percent",
    codeValue: Math.max(0, Math.min(p.codeKind === "amount" ? 1e5 : 100, Math.round(Number(p.codeValue) * 100) / 100 || 0)),
    codeUses: Number.isInteger(Number(p.codeUses)) && Number(p.codeUses) > 0 ? Number(p.codeUses) : null,
    colors: p.colors && p.colors.on && /^#[0-9a-fA-F]{6}$/.test(p.colors.accent || "") ? { on: true, accent: p.colors.accent, accent2: /^#[0-9a-fA-F]{6}$/.test(p.colors.accent2 || "") ? p.colors.accent2 : p.colors.accent } : null,
    version: old.version || 1
  };
  // A changed promo shows again to people who closed the old one.
  const seen = (x) => [x.title, x.text, x.code, x.badge, x.endsAt, x.image, x.name, x.reward].join("|");
  if (seen(promo) !== seen(old) || (promo.on && !old.on)) promo.version = (old.version || 1) + 1;
  let codeNote = null;
  if (promo.reward === "wheel") { const w = await wheelSettings(); if (!w.on) codeNote = "The pop-up is set to Spin the wheel, but the Discount wheel is off. Turn it on in Website → Discount wheel, or customers see the code instead."; else if (!oauthReady()) codeNote = "Spinning needs Discord login (DISCORD_CLIENT_SECRET). Until then customers see the code instead."; }
  else if (promo.code) {
    const made = await promoCode(promo, me);
    const c = await findCode(promo.code);
    codeNote = !c ? `Set how much ${promo.code} takes off, and it's created for you in Discount codes.` : made === "kept" ? (codeProblem(c) ? codeProblem(c) + " The pop-up stays hidden until it works." : null) : codeProblem(c);
    if (made === "created") codeNote = `Created ${promo.code} in Discount codes.`;
  }
  await setSetting("site_theme", JSON.stringify(theme));
  await setSetting("site_promo", JSON.stringify(promo));
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Website look", admin: me, note: `Theme ${theme.auto ? "by date" : theme.theme}; promo ${promo.on ? `"${promo.title}"` : "off"}` });
  return json({ ok: true, theme, promo, live: liveTheme(theme), codeNote });
}
async function handleAppearanceGet() {
  return json({ theme: await themeSettings(), promo: await promoSettings(), live: liveTheme(await themeSettings()), season: seasonFor() });
}
async function handleSiteContent(req, me) {
  const b = await req.json().catch(() => ({}));
  const set = [];
  if (b.content !== void 0) {
    const c = b.content && typeof b.content === "object" && !Array.isArray(b.content) ? b.content : {};
    const clean = {};
    for (const [k, v] of Object.entries(c)) {
      if (!/^[a-z0-9._-]{1,80}$/i.test(k)) continue;
      if (k === "faq" && Array.isArray(v)) clean.faq = v.slice(0, 60).map((x) => ({ cat: String(x?.cat || "").slice(0, 40), q: String(x?.q || "").slice(0, 200), a: String(x?.a || "").slice(0, 2e3) })).filter((x) => x.q && x.a);
      else if (typeof v === "string") clean[k] = v.slice(0, 2e3);
    }
    const out = JSON.stringify(clean);
    if (out.length > 15e4) throw new HttpError(400, "The website content is too long.");
    await setSetting("site_content", out);
    set.push(`${Object.keys(clean).length} text(s)`);
  }
  if (b.css !== void 0) { await setSetting("site_css", str(b.css, "Custom CSS", 2e4, false)); set.push("custom CSS"); }
  if (b.announce !== void 0) { await setSetting("site_announce", str(b.announce, "Announcement", 300, false)); set.push("announcement bar"); }
  if (!set.length) throw new HttpError(400, "Nothing to save.");
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Website content", admin: me, note: `Saved ${set.join(", ")}` });
  return json({ ok: true, ...await siteExtras() });
}

var vault_api_default = async (req, context) => {
  const path = new URL(req.url).pathname.replace(/\/+$/, "");
  const m = req.method;
  try {
    if (path === "/api/ping") return new Response(`ok \u00B7 ${SITE_VERSION}`, { headers: { "Cache-Control": "no-store" } });
    if (path === "/api/shop" && m === "GET") return await publicShop();
    if (path === "/api/code-check" && m === "POST") return await handleCodeCheck(req);
    if (path === "/api/cron" && m === "POST") return await handleCron(req);
    if (path === "/api/tickets/file" && m === "GET") return await handleTicketFile(req);
    if (path === "/api/banner" && m === "GET") return await handleBannerGet(req);
    if (path.startsWith("/api/media/") && m === "GET") return await handleMediaGet(path);
    if (/^\/api\/music\/[a-f0-9]{16}/.test(path) && m === "GET") return await handleSongGet(req, path);
    if (path === "/api/discord/interactions" && m === "POST") return await handleInteraction(req, context);
    if (path === "/api/checkout/quote" && m === "POST") return await handleQuote(req);
    if (path === "/api/me" && m === "GET") return await handleMe(req);
    if (path === "/api/account" && m === "GET") return await handleAccount(req);
    if (path === "/api/warranty-claim" && m === "POST") return await handleWarrantyClaim(req, context);
    if (path === "/api/reseller-deal" && m === "POST") return await handleResellerDeal(req, context);
    if (path === "/api/wheel" && m === "GET") return await handleWheelGet(req);
    if (path === "/api/wheel/spin" && m === "POST") return await handleWheelSpin(req, context);
    if (path === "/api/points/redeem" && m === "POST") return await handlePointsRedeem(req);
    if (path === "/api/auth/discord" && m === "GET") return await handleAuthStart(req);
    if (path === "/api/auth/discord/callback" && m === "GET") return await handleAuthCallback(req);
    if (path === "/api/auth/logout" && m === "POST") return handleAuthLogout();
    if (path === "/api/ask" && m === "POST") return await handleAsk(req, context);
    if (path === "/api/reseller-apply" && m === "POST") return await handleResellerApply(req, context);
    if (path === "/api/track" && m === "GET") return await handleTrack(req, context);
    if (path === "/api/checkout/member" && m === "POST") return await handleCheckoutMember(req, context);
    if (path === "/api/checkout" && m === "POST") return await handlePlaceOrder(req, context);
    if (path === "/api/login" && m === "POST") return await handleLogin(req, context);
    if (path === "/api/logout" && m === "POST") return await handleLogout(req);
    const staff = await requireStaff(req);
    checkAccess(staff, m, path);
    if (path === "/api/state" && m === "GET") return await handleState(staff);
    if (path === "/api/pulse" && m === "GET") return await handlePulse();
    const me = staff.name;
    if (CATALOG_CHANGES.has(path) && m !== "GET") {
      const res = await staffRoute(path, m, req, me);
      if (res.ok) context.waitUntil(refreshProductsPanels());
      return res;
    }
    return await staffRoute(path, m, req, me);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error("vault-api error", e);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
};
async function staffRoute(path, m, req, me) {
  if (path === "/api/restock" && m === "POST") return await handleRestock(req, me);
  if (path === "/api/restock/many" && m === "POST") return await handleRestockMany(req, me);
  if (path === "/api/order-step" && m === "POST") return await handleOrderStep(req, me);
  if (path === "/api/forms") return await handleForms(req, me);
  if (path === "/api/panel-texts") return await handlePanelTexts(req, me);
  if (path === "/api/pay-info") return await handlePayInfo(req, me);
  if (path === "/api/staff-status") return await handleStaffStatus(req, me);
  if (path === "/api/guard") return await handleGuard(req, me);
  if (path === "/api/boosts") return await handleBoosts(req, me);
  if (path === "/api/panels/copy" && m === "POST") return await handlePanelCopy(req, me);
  if (path === "/api/server" || path.startsWith("/api/server/") && m === "POST") return await handleServer(req, me, path);
  if (path === "/api/dispense" && m === "POST") return await handleDispense(req, me);
  if (path === "/api/catalog" && m === "POST") return await handleCatalogAdd(req, me);
  if (path === "/api/catalog" && m === "DELETE") return await handleCatalogRemove(req, me);
  if (path === "/api/product" && m === "POST") return await handleProductUpdate(req, me);
  if (path === "/api/product" && m === "DELETE") return await handleProductDelete(req, me);
  if (path === "/api/tier" && m === "POST") return await handleTierQuick(req, me);
  if (path === "/api/tiers/show" && m === "POST") return await handleShowAll(req, me);
  if (path === "/api/keys" && m === "GET") return await handleKeysList(req);
  if (path === "/api/keys" && m === "POST") return await handleKeyEdit(req, me);
  if (path === "/api/keys" && m === "DELETE") return await handleKeysDelete(req, me);
  if (path === "/api/admins" && m === "GET") return await listAdmins();
  if (path === "/api/admins" && m === "POST") return await saveAdmin(req, me);
  if (path === "/api/admins" && m === "DELETE") return await deleteAdmin(req, me);
  if (path === "/api/category" && m === "POST") return await handleCategoryRename(req, me);
  if (path === "/api/order" && m === "POST") return await handleOrder(req, me);
  if (path === "/api/vouch-panel" && m === "POST") return await handleVouchPanel(me);
  if (path === "/api/verify" && m === "POST") return await saveVerify(req, me);
  if (path === "/api/member-role" && m === "POST") return await handleMemberRole(req, me);
  if (path === "/api/vouch-channel" && m === "POST") return await handleVouchChannel(req, me);
  if (path === "/api/vouch" && m === "DELETE") return await handleVouchDelete(req, me);
  if (path === "/api/export" && m === "GET") return await handleExport();
  if (path === "/api/import" && m === "POST") return await handleImport(req, me);
  if (path === "/api/messages" && m === "GET") return await listMessages();
  if (path === "/api/announce/sale" && m === "GET") return await handleSaleDraft();
  if (path === "/api/messages" && m === "POST") return await saveMessage(req, me);
  if (path === "/api/messages" && m === "DELETE") return await deleteMessage(req, me);
  if (path === "/api/messages/repost" && m === "POST") return await repost(req, me);
  if (path === "/api/discord/channels" && m === "GET") return await listChannels();
  if (path === "/api/order-channel" && m === "POST") return await saveOrderChannel(req, me);
  if (path === "/api/site-settings" && m === "POST") return await handleSiteSettings(req, me);
  if (path === "/api/settings" && m === "GET") return await handleSettingsGet();
  if (path === "/api/settings" && m === "POST") return await handleSettingsSave(req, me);
  if (path === "/api/commands/sync" && m === "POST") return await handleCommandSync();
  if (path === "/api/commands/custom" && m === "POST") return await handleCustomCommandsSave(req, me);
  if (path === "/api/bot/check" && m === "GET") return await handleBotCheck(req);
  if (path === "/api/resellers" && m === "GET") return await handleResellersGet();
  if (path === "/api/media" && m === "POST") return await handleMediaUpload(req, me);
  if (path === "/api/keys/all" && m === "GET") return await handleKeysAll(req, me);
  if (path === "/api/keys/given" && m === "POST") return await handleKeyGivenFix(req, me);
  if (path === "/api/sales/fix-prices" && (m === "GET" || m === "POST")) return await handlePriceFix(req, me);
  if (path === "/api/bot-texts" && m === "GET") return await handleBotTextsGet();
  if (path === "/api/bot-texts" && m === "POST") return await handleBotTextsSave(req, me);
  if (path === "/api/music" && m === "GET") return json({ settings: await musicSettings() });
  if (path === "/api/music" && m === "POST") return await handleMusicSave(req, me);
  if (path === "/api/music/piece" && m === "POST") return await handleSongPiece(req);
  if (path === "/api/music/lookup" && m === "POST") return await handleMusicLookup(req);
  if (path === "/api/appearance" && m === "GET") return await handleAppearanceGet();
  if (path === "/api/appearance" && m === "POST") return await handleAppearanceSave(req, me);
  if (path === "/api/resellers/app" && m === "POST") return await handleResellerAppAction(req, me);
  if (path === "/api/resellers/deal" && m === "POST") return await handleDealAction(req, me);
  if (path === "/api/blocklist" && m === "POST") return await handleBlocklistSave(req, me);
  if (path === "/api/customers" && m === "GET") return await handleCustomers(req);
  if (path === "/api/warranty" && m === "GET") return await handleWarrantyGet();
  if (path === "/api/wheel/admin" && m === "GET") return await handleWheelAdmin();
  if (path === "/api/loyalty" && m === "GET") return await handleLoyaltyGet();
  if (path === "/api/commands/builtin" && m === "POST") return await handleBuiltinSave(req, me);
  if (path === "/api/loyalty" && m === "POST") return await handleLoyaltySave(req, me);
  if (path === "/api/wheel/admin" && m === "POST") return await handleWheelSave(req, me);
  if (path === "/api/warranty" && m === "POST") return await handleWarrantySave(req, me);
  if (path === "/api/customers/one" && m === "GET") return await handleCustomerOne(req);
  if (path === "/api/customers/keys" && m === "GET") return await handleCustomerKeys(req);
  if (path === "/api/customers/wipe" && m === "POST") return await handleCustomerWipe(req, me);
  if (path === "/api/ops" && m === "POST") return await handleOpsSave(req, me);
  if (path === "/api/resellers" && m === "POST") return await handleResellersSave(req, me);
  if (path === "/api/bot/fix" && m === "POST") return await handleBotFix(req);
  if (path === "/api/site-content" && m === "POST") return await handleSiteContent(req, me);
  if (path === "/api/category-banner" && m === "POST") return await handleBannerSave(req, me);
  if (path === "/api/finance" && m === "GET") return await handleFinance(req);
  if (path === "/api/expenses" && m === "POST") return await saveExpense(req, me);
  if (path === "/api/reset" && m === "POST") return await handleReset(req, me);
  if (path === "/api/purge" && m === "POST") return await handlePurge(req);
  if (path === "/api/expenses" && m === "DELETE") return await deleteExpense(req, me);
  if (path === "/api/tickets" && m === "GET") return await listTickets();
  if (path === "/api/tickets/messages" && m === "GET") return await ticketMessages(req);
  if (path === "/api/tickets/reply" && m === "POST") return await ticketReply(req, me);
  if (path === "/api/tickets/close" && m === "POST") return await ticketCloseRoute(req, me);
  if (path === "/api/giveaways" && m === "GET") return await listGiveaways();
  if (path === "/api/giveaways" && m === "POST") return await saveGiveaway(req, me);
  if (path === "/api/giveaways/entries" && m === "GET") return await giveawayEntriesRoute(req);
  if (path === "/api/giveaways/action" && m === "POST") return await giveawayAction(req, me);
  if (path === "/api/deliver-service" && m === "POST") return await handleDeliverService(req, me);
  if (path === "/api/checkout" && m === "GET") return await vaultCheckout();
  if (path === "/api/checkout/options" && m === "GET") return await vaultCheckoutOptions();
  if (path === "/api/checkout/settings" && m === "POST") return await saveCheckoutSettings(req, me);
  if (path === "/api/codes" && m === "POST") return await saveCode(req, me);
  if (path === "/api/codes" && m === "DELETE") return await deleteCode(req, me);
  if (path === "/api/shop-orders" && m === "POST") return await updateShopOrder(req, me);
  if (path === "/api/source" && m === "GET") return await handleSourceDownload();
  if (path === "/api/restore" && m === "POST") return await handleRestoreTable(req, me);
  return json({ error: "Not found" }, 404);
}
// Called by the Worker's cron trigger: sticky messages every minute, the rest every 5 minutes.
// Posts the bot sent before the newer layout still show their dividers as dashes. This goes through each post channel once
// and switches the bot's own recent posts over, with the same text and buttons. Nobody is pinged.
// What Discord returns for a message, reduced to what it accepts back.
var cleanParts = (c) => Array.isArray(c) ? c.map(cleanParts) : c && typeof c === "object" ? c.proxy_url !== void 0 && c.url ? { url: c.url } : Object.fromEntries(Object.entries(c).filter(([k, v]) => k !== "id" && v !== null).map(([k, v]) => [k, cleanParts(v)])) : c;
var logoPart = (c) => c.type === 9 && isLogoPic(c.accessory?.media?.url);
// The same post with the logo line where it belongs now; null when it is already right.
function rebrand(m) {
  if (!((m.flags || 0) & COMPONENTS_V2)) return null;
  const now = cleanParts(m.components || []);
  if (!now.some((b) => b.type === 17)) return null;
  const next = brandBoxes(now.map((b) => b.type !== 17 ? b : { ...b, components: b.components.flatMap((c) => logoPart(c) ? c.components : [c]) })).map((b) => b.type === 17 ? { ...b, keep: true } : b);
  const text = (l) => JSON.stringify(l, (k, v) => k === "keep" ? void 0 : v);
  return text(now) === text(next) ? null : { flags: COMPONENTS_V2, components: next, allowed_mentions: { parse: [] } };
}
async function upgradeOldPosts() {
  let st = await getJsonSetting("layout_upgrade101", {}).catch(() => ({})); const token = botToken();
  if (st.place !== logoPlace) st = { place: logoPlace };
  if (st.done || !token || !logoTag) return 0;
  const me = Buffer.from(token.split(".")[0], "base64").toString();
  const rows = await db.select({ c: botMessages.channelId }).from(botMessages).where(isNotNull(botMessages.messageId));
  const gws = await db.select({ c: giveaways.channelId }).from(giveaways).orderBy(desc3(giveaways.id)).limit(20);
  // v100: every channel and every open ticket, because edited posts could show the logo line twice.
  const tks = await db.select({ c: tickets.threadId }).from(tickets).where(eq8(tickets.status, "open")).orderBy(desc3(tickets.id)).limit(40);
  const g = await shopGuildId().then((id) => discordGet(`/guilds/${id}/channels`)).catch(() => null);
  const every = (Array.isArray(g?.data) ? g.data : []).filter((c) => c.type === 0 || c.type === 5).map((c) => String(c.id));
  const chans = [...new Set([...tks.map((r) => r.c), await getVouchChannelId(), (await staffChannels()).orders, await getSetting("verify_channel_id"), ...rows.map((r) => r.c), ...gws.map((r) => r.c), ...every].filter(isId2))];
  const seen = new Set(st.seen || []), bad = new Set(st.bad || []), todo = chans.filter((c) => !seen.has(c)).slice(0, 5);
  // Finished only when Discord really gave the list of channels.
  if (!todo.length) { if (every.length) await setSetting("layout_upgrade101", JSON.stringify({ done: 1, place: logoPlace })); return 0; }
  let n = 0, left = 8;
  for (const ch of todo) {
    if (left <= 0) break;
    const r = await discordGet(`/channels/${ch}/messages?limit=100`).catch(() => null);
    if (!r || r.status === 429 || r.status >= 500) break;
    const old = (Array.isArray(r?.data) ? r.data : []).filter((m) => String(m.author?.id) === me && !bad.has(m.id) && (rebrand(m) || twiceClassic(m) || !((m.flags || 0) & COMPONENTS_V2) && m.embeds?.length && m.embeds.every((e) => !e.type || e.type === "rich") && !m.attachments?.length));
    let again = old.length > left;
    for (const found of old.slice(0, left)) {
      // Older posts still say "Seer Shop"; the name is one word now.
      const m = JSON.parse(JSON.stringify(found).replace(/Seer ?Shop/g, SHOP_NAME));
      const pick = (e) => ({ title: e.title, url: e.url, description: e.description, color: e.color, fields: e.fields, timestamp: e.timestamp, image: e.image?.url ? { url: e.image.url } : void 0, thumbnail: e.thumbnail?.url ? { url: e.thumbnail.url } : void 0, author: e.author?.name ? { name: e.author.name } : void 0, footer: e.footer?.text ? { text: e.footer.text } : void 0 });
      const strip = cleanParts;
      const raw = rebrand(m) ? null : { content: m.content || "", embeds: m.embeds.map(pick), components: strip(m.components || []), allowed_mentions: { parse: [] } };
      const body = raw ? styleMsg(raw, { v2: !m.attachments?.length }) : rebrand(m);
      const x = (body.flags & COMPONENTS_V2) ? await discordSend("PATCH", `/channels/${ch}/messages/${m.id}`, body) : twiceClassic(m) ? await discordSend("PATCH", `/channels/${ch}/messages/${m.id}`, raw, true) : { ok: false };
      left--;
      if (x.ok) n++;
      // Each post is handled once, whether or not Discord took the change. If Discord was only busy, it's tried again.
      if (x.status === 429 || x.status >= 500) again = true; else bad.add(m.id);
    }
    if (!again) seen.add(ch);
  }
  await setSetting("layout_upgrade101", JSON.stringify({ place: logoPlace, seen: [...seen], bad: [...bad].slice(-300) }));
  return n;
}
async function scheduledTick(minute) {
  await ensureDbSchema();
  await loadLogo().catch(() => {});
  // Spam first. When there was a lot to clean up, everything else waits one minute.
  if (await guardRun(minute).catch((e) => { console.error("spam protection", e); return false; })) return;
  await restickAll().catch((e) => console.error("sticky messages", e));
  await uploadLogo().catch((e) => console.error("logo emoji", e));
  if (await getSetting("panel_look") !== `110${logoPlace}${logoTag ? 1 : 0}`) { await refreshProductsPanels(); await setSetting("panel_look", `110${logoPlace}${logoTag ? 1 : 0}`); }
  // The to do list is redrawn once, after all of this.
  const quiet = requestStore.getStore(); if (quiet) quiet.todoQuiet = true;
  await upgrade90().catch((e) => console.error("v90 upgrade", e));
  // When orders run out, the clean-up jobs below wait a minute, so it all stays inside the free plan.
  const busy = await orderUpkeep(minute % 5 === 0 ? 1 : 2).catch((e) => { console.error("order upkeep", e); return 1; });
  await moveAlerts92().catch((e) => console.error("alerts move", e));
  await boostReward93().catch((e) => console.error("boost reward", e));
  await ticketWatch().catch((e) => console.error("ticket watch", e));
  if (quiet) quiet.todoQuiet = false;
  await todoSync().catch((e) => console.error("to do list", e));
  await stockUpdates().catch((e) => console.error("stock channel", e));
  await allStaffPinged().catch((e) => console.error("ticket pings", e));
  await dropStatusChannel().catch((e) => console.error("status channel", e));
  await dropStaffStatus().catch((e) => console.error("staff status", e));
  await optiFaq110().catch((e) => console.error("faq", e));
  await mentionRule().catch((e) => console.error("mention rule", e));
  if (minute % 5 === 0) {
    await handleCron(new Request("https://worker.internal/api/cron", { method: "POST", headers: { "x-cron-key": secretFor("cron") } }));
    await fixShopName().catch((e) => console.error("shop name", e));
  }
  if (busy) return;
  if (minute % 5 === 2 || minute % 5 === 4) await todoMove().catch((e) => console.error("old order posts", e));
  if (minute % 5 !== 0) await upgradeOldPosts().catch((e) => console.error("old posts", e));
  // Quiet questions and delivered orders. One ticket at a time, on the minutes with less other work, so it stays inside the free plan.
  if (minute % 5 === 1 || minute % 5 === 3) await ticketRulesRun().catch((e) => console.error("ticket rules", e));
}
// The shop is written "seershop": saved texts (also ones restored from an older backup) are kept in line.
// v93: new boost codes are 20% off. Codes members already have are never changed, so a 25% code stays 25%.
// Codes that could already be claimed before this update are still 25% when they are claimed later.
async function boostReward93() {
  if (await getSetting("mig_boost_v93")) return;
  const cur = await getJsonSetting("reward_boost", {}) || {};
  await setSetting("boost_before", JSON.stringify({ until: Date.now(), kind: cur.kind === "amount" ? "amount" : "percent", value: Number(cur.value) > 0 ? Number(cur.value) : 25, cap: cur.cap === undefined ? BOOST_DEFAULT.cap : cur.cap }));
  await setSetting("reward_boost", JSON.stringify({ ...BOOST_DEFAULT, ...cur, kind: "percent", value: 20 }));
  await setSetting("mig_boost_v93", "1");
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Boost reward", admin: "Discord bot", note: "New codes are 20% off for every boost. Codes already given, and boosts made before this, keep the old discount" });
}
async function fixShopName() {
  await db.execute(sql3`update settings set value = replace(replace(value, 'Seer Shop', 'seershop'), 'SeerShop', 'seershop') where value like '%Seer Shop%' or value like '%SeerShop%'`);
  await db.execute(sql3`update bot_messages set data = replace(replace(data, 'Seer Shop', 'seershop'), 'SeerShop', 'seershop'), name = replace(name, 'Seer Shop', 'seershop') where data like '%Seer Shop%' or data like '%SeerShop%' or name like '%Seer Shop%'`);
}
// ============================================================================
// v90: orders step by step, the staff orders channel, the stock channel, staff status,
// boosts, ticket forms and the server tools in the Vault.
// ============================================================================
// Several settings in one database read.
async function getMany(keys) {
  const cfg = keys.some((k) => CFG_KEYS.has(k)) ? await cfgAll() : null, rest = cfg ? keys.filter((k) => !CFG_KEYS.has(k)) : keys;
  const rows = rest.length ? await db.select().from(settings).where(inArray(settings.key, rest)) : [];
  const map = new Map([...cfg || [], ...rows.map((r) => [r.key, r.value])]);
  return Object.fromEntries(keys.map((k) => [k, map.has(k) ? map.get(k) : null]));
}
var parseJson = (raw, fb) => { try { const v = JSON.parse(raw || ""); return v && typeof v === "object" ? v : fb; } catch { return fb; } };
var ASSET_V = "116";
var asset90 = (p) => `${siteUrl()}/assets/${p}?v=${ASSET_V}`;
var GREEN90 = 0x5cf0b5, AMBER90 = 0xffb547, GREY90 = 0x949ba4, PINK90 = 0xf47fff;
var btn90 = (label, custom_id, style = 2, disabled = false) => ({ type: 2, style, label: cut(label, 80), custom_id, ...disabled ? { disabled: true } : {} });
var link90 = (label, url) => ({ type: 2, style: 5, label, url });
var unixNow = () => Math.floor(Date.now() / 1e3);
// One box: mentions above it, text parts with lines between them, pictures inside, buttons under it.
function box90({ ping = "", users = [], roles = [], title, color = BRAND_COLOR, parts = [], buttons = [], priv = false, date = true, rows = [] }) {
  const inner = [];
  parts.filter(Boolean).forEach((p, k) => {
    if (k) inner.push({ type: 14, divider: true, spacing: 1 });
    for (const x of Array.isArray(p) ? p : [p]) {
      if (!x) continue;
      if (typeof x === "string") inner.push({ type: 10, content: (k === 0 && title && !inner.length ? `${priv ? "##" : "#"} ${title}\n` : "") + x });
      else if (x.img) inner.push({ type: 12, items: [{ media: { url: x.img } }] });
      else inner.push(x);
    }
  });
  if (title && !(inner[0]?.type === 10 && inner[0].content.startsWith("#"))) inner.unshift({ type: 10, content: `${priv ? "##" : "#"} ${title}` });
  if (date && !priv) inner.push({ type: 14, divider: true, spacing: 1 }, { type: 10, content: `-# <t:${unixNow()}:D> at <t:${unixNow()}:t>` });
  const list = [];
  for (let k = 0; k < buttons.length; k += 5) list.push({ type: 1, components: buttons.slice(k, k + 5) });
  return {
    flags: COMPONENTS_V2 | (priv ? 64 : 0),
    allowed_mentions: { parse: [], users: [...new Set(users.map(String))].slice(0, 100), roles: [...new Set(roles.map(String))].slice(0, 100) },
    components: [...ping ? [{ type: 10, content: ping }] : [], { type: 17, keep: true, ...color != null ? { accent_color: color } : {}, components: inner }, ...rows, ...list]
  };
}
// A private message after a button was pressed.
async function follow90(i, payload) {
  const body = styleMsg(typeof payload === "string" ? box90({ priv: true, parts: [payload] }) : payload);
  try {
    const r = await fetch(`${DISCORD_API}/webhooks/${i.application_id}/${i.token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, flags: (body.flags || 0) | 64 }), signal: AbortSignal.timeout(8e3) });
    return r.ok;
  } catch { return false; }
}
// The same message without its buttons (a step that is done).
var withoutRows = (m) => ({ flags: COMPONENTS_V2, allowed_mentions: { parse: [] }, components: cleanParts(m.components || []).filter((c) => c.type !== 1).map((c) => c.type === 17 ? { ...c, keep: true } : c) });
async function dropButtons(msg, channelId) {
  if (!msg?.id || !((msg.flags || 0) & COMPONENTS_V2) || !(msg.components || []).some((c) => c.type === 1)) return;
  await discordSend("PATCH", `/channels/${channelId}/messages/${msg.id}`, withoutRows(msg)).catch(() => {});
}
async function dropButtonsAt(ref) {
  if (!ref?.c || !ref?.m) return;
  const r = await discordGet(`/channels/${ref.c}/messages/${ref.m}`).catch(() => null);
  if (r?.status === 200 && r.data) await dropButtons({ flags: COMPONENTS_V2, ...r.data }, ref.c);
}

// ---------- Orders: every step is kept in the order itself (shop_orders.flow) ----------
// new -> pay -> receipt -> paid -> (session -> progress) -> done
var flowOf = (o) => o && o.flow && typeof o.flow === "object" && o.flow.v ? o.flow : null;
var optiOrder = (o) => (Array.isArray(o?.items) ? o.items : []).some((l) => l.category === OPTI_CATEGORY);
var STAGE_TEXT = { new: "Not paid yet", pay: "Not paid yet", receipt: "Check the receipt", paid: "Paid", session: "Session booked", progress: "In a session", done: "Delivered" };
var PAY_HOURS = 6;
async function payHours() { const v = await getSetting("pay_hours"); const n = Number(v); return v == null || v === "" || !Number.isFinite(n) ? PAY_HOURS : n; }
async function orderById(id) { const [o] = await db.select().from(shopOrders).where(eq8(shopOrders.id, Number(id) || 0)).limit(1); return o || null; }
// Moves an order on only if it is still where we think it is, so a double press can't do a step twice.
async function stepOrder(id, from, patch, extra = {}) {
  const o = await orderById(id), f = flowOf(o);
  if (!o || !f || o.status !== "open" || !from.includes(f.stage)) return null;
  const [row] = await db.update(shopOrders).set({ flow: { ...f, ...patch, at: Date.now() }, ...extra }).where(and4(eq8(shopOrders.id, o.id), eq8(shopOrders.status, "open"), sql3`json_extract(${shopOrders.flow}, '$.stage') = ${f.stage}`)).returning();
  return row || null;
}
async function patchFlow(id, patch) {
  const o = await orderById(id), f = flowOf(o);
  if (!f) return null;
  const [row] = await db.update(shopOrders).set({ flow: { ...f, ...patch, at: Date.now() } }).where(eq8(shopOrders.id, o.id)).returning();
  return row || null;
}
// ---- keys on hold: open orders placed since v90 keep their keys until they are delivered or cancelled
async function heldUnits(maxId = 0) {
  const rows = await db.select({ id: shopOrders.id, items: shopOrders.items }).from(shopOrders).where(and4(eq8(shopOrders.status, "open"), isNotNull(shopOrders.flow), ...maxId ? [lt2(shopOrders.id, maxId + 1)] : []));
  const map = new Map();
  for (const o of rows) for (const l of Array.isArray(o.items) ? o.items : []) {
    if (l.delivered || l.category === OPTI_CATEGORY) continue;
    const k = `${l.category}\0${l.product}\0${l.tier}`;
    map.set(k, (map.get(k) || 0) + (Number(l.qty) || 0));
  }
  return map;
}
// Takes the held keys off each tier's count (a bundle holds its base tier's keys). Runs before bundles are worked out.
function applyHolds(items, held) {
  if (!held.size) return;
  const by = new Map(items.map((x) => [`${x.category}\0${x.product}\0${x.tier}`, x]));
  for (const [k, n] of held) {
    const it = by.get(k); if (!it) continue;
    const base = isBundle(it) ? by.get(`${it.category}\0${it.product}\0${it.bundleOf}`) : it;
    if (base) base.held = (base.held || 0) + n * (isBundle(it) ? Number(it.bundleQty) : 1);
  }
  for (const it of items) if (it.held) { it.over = it.held > it.available; it.available = Math.max(0, it.available - it.held); }
}
// ---- texts used in several boxes
var itemLines = (o) => cut((o.items || []).map((l) => `**${md(l.category)} \u203A ${md(l.product)}**${l.tier ? `, ${md(l.tier)}` : ""}\nQty ${l.qty} \xD7 ${peso(l.unit)} = ${peso(l.line)}`).join("\n\n"), 1200);
var itemShort = (o) => cut((o.items || []).map((l) => `${l.qty > 1 ? `${l.qty} \xD7 ` : ""}${md(l.product)}${l.tier && !l.product.startsWith(l.tier) ? `, ${md(l.tier)}` : ""}`).join("; "), 400);
var sumLines = (o) => Number(o.discount) > 0 ? `Subtotal: ${peso(Number(o.subtotal))}\nCoupon${o.discountCode ? ` \`${o.discountCode}\`` : ""}: \u2212${peso(Number(o.discount))}` : "";
function statusPart(o, k) {
  const opti = optiOrder(o), names = opti ? ["Order placed", "Payment", "Confirmation", "Your session", "Completed"] : ["Order placed", "Payment", "Confirmation", "Preparing order", "Delivered"];
  return [`**Order status:** level ${k + 1} of 5, **${names[k]}**`, { img: asset90(`status/${opti ? "o" : "p"}${k + 1}.png`) }];
}
var answersText = (list) => (list || []).map(([q, a]) => `**${md(String(q).replace(/[?:]\s*$/, ""))}:** ${md(cut(String(a), 400))}`).join("\n");
var noteText = (o) => { const n = String(flowOf(o)?.note || "").trim(); return n ? `**Note:** ${md(cut(n, 400))}` : ""; };
var threadUrl = (guildId, ch) => `https://discord.com/channels/${guildId}/${ch}`;
// ---- the staff orders channel
async function staffChannels() {
  const v = await getSetting("staff_orders_channel_id"), id = isId2(v) ? v : null;
  return { orders: id, own: !!id };
}
function staffInfo(o) {
  const f = flowOf(o) || {};
  return [`**Customer:** <@${o.discordUserId}> (${o.discordName})\n**Item:** ${itemShort(o)}\n**Total:** ${peso(Number(o.total))}${f.pay ? ` by ${f.pay}` : ""}\n**Order:** \`${o.ref}\`${o.channelId ? `\n**Ticket:** <#${o.channelId}>` : ""}`, f.answers?.length ? `**Their answers**\n${answersText(f.answers)}` : "", noteText(o)].filter(Boolean).join("\n\n");
}
// Posts the next staff step, removes the buttons from the last one, and remembers the new message.
async function postStaff(o, { title, color, extra = "", img = "", buttons = [], ping = true }) {
  // With a staff channel, the order's step shows in the list there.
  if ((await staffChannels()).own) { await todoSync(); return true; }
  // Without a staff channel the steps still work: they show in the ticket until a channel is chosen in the Vault.
  const ch = o.channelId;
  const f = flowOf(o) || {};
  if (f.staff) await dropButtonsAt(f.staff);
  if (!ch) return null;
  const who = ping ? await staffPing(optiOrder(o) ? "opti" : "prod") : { text: "", users: [], roles: [] };
  const r = await discordSend("POST", `/channels/${ch}/messages`, box90({ ping: who.text, users: who.users, roles: who.roles, title, color, parts: [[staffInfo(o), ...img ? [{ img }] : []], extra], buttons }));
  if (!r.ok) console.error("staff orders", r.status, JSON.stringify(r.data).slice(0, 300));
  await patchFlow(o.id, { staff: r.ok && buttons.length ? { c: ch, m: String(r.data.id) } : null });
  return r.ok;
}
var toTicket = (o, msg) => o.channelId ? discordSend("POST", `/channels/${o.channelId}/messages`, msg) : Promise.resolve({ ok: false, status: 404 });
// ---- 1. the order is placed
async function orderOpenBox(o, welcome, staff = []) {
  const f = flowOf(o), opti = optiOrder(o), key = opti ? "book_new" : "order_new", v = { ...orderVars(o), status: statusPart(o, 0) };
  const box = await tpl91(key, v, { ping: [o.discordUserId, ...staff].map((x) => `<@${x}>`).join(" "), users: [o.discordUserId, ...staff], buttons: [...Number(o.total) <= 0 ? [] : f.pay ? [{ k: "pay", id: `o:pay:${o.id}` }] : PAY_WITH.map((p) => ({ k: "pay", label: `Pay with ${p}`, id: `o:pay:${o.id}:${p}` }))] });
  // A first message set in the ticket settings still replaces the first line, until this text is edited itself.
  if (welcome && !(await texts91())[key]) { const c = box.components.find((x) => x.type === 17).components[0], d = PANELS91[key].b.split("\n")[0]; c.content = c.content.replace(d, () => welcome); }
  return box;
}
async function orderPlaced(o, { guildId, welcome }) {
  const f = flowOf(o), opti = optiOrder(o);
  const first = await toTicket(o, await orderOpenBox(o, welcome, await allStaff(o.discordUserId)));
  if (!first.ok) return false;
  if ((await opsSettings()).dmTicket) await dmUser(o.discordUserId, await tpl91(opti ? "book_dm" : "order_dm", orderVars(o), { buttons: [{ k: "view", url: threadUrl(guildId, o.channelId) }] })).catch((e) => console.error("order dm", e));
  await postStaff(o, { title: opti ? "New booking" : "New order", extra: opti ? "" : await stockNote(o), buttons: [btn90("Cancel order", `o:cx:${o.id}`, 4)] }).catch((e) => console.error("staff new order", e));
  // A free order (100% coupon) has nothing to pay: it goes straight to staff.
  if (Number(o.total) <= 0) { const p = await stepOrder(o.id, ["new"], { stage: "receipt", due: 0 }); if (p) await orderMarkPaid(o.id, "the bot (nothing to pay)").catch((e) => console.error("free order", e)); }
  return true;
}
async function stockNote(o) {
  try {
    const { products } = await loadProducts();
    return (o.items || []).slice(0, 8).map((l) => { const t = products.find((p) => p.category === l.category && p.product === l.product)?.tiers.find((x) => x.tier === l.tier); return t?.live?.mode === "auto" ? `**Stock:** ${l.qty} on hold for this order, ${t.live.n} free${o.items.length > 1 ? ` (${md(l.product)}, ${md(l.tier)})` : ""}` : ""; }).filter(Boolean).join("\n");
  } catch { return ""; }
}
// ---- 2. Pay now
var PAY_DEFAULT = { GCash: { img: "", label: "GCash number", text: "0938 076 0638" }, PayPal: { img: "", label: "PayPal email", text: "aureliusjay15@gmail.com" } };
async function payInfo() { const v = await getJsonSetting("pay_info", null).catch(() => null) || {}; return Object.fromEntries(PAY_WITH.map((p) => [p, { ...PAY_DEFAULT[p], ...v[p] || {}, img: v[p]?.img || asset90(`pay/${p.toLowerCase()}.png`) }])); }
async function orderPay(id, method) {
  const o0 = await orderById(id), f0 = flowOf(o0);
  if (!f0) throw new HttpError(404, "This order isn't active anymore.");
  const pay = PAY_WITH.includes(f0.pay) ? f0.pay : PAY_WITH.includes(method) ? method : PAY_WITH[0];
  const o = await stepOrder(id, ["new"], { stage: "pay", pay, askAt: Date.now() });
  if (!o) throw new HttpError(409, o0.status !== "open" ? "This order isn't active anymore." : "The payment details are already in this ticket.");
  const p = (await payInfo())[pay];
  const r = await toTicket(o, await tpl91("pay", { ...orderVars(o), card: [{ img: p.img }], account: p.text ? `**${md(p.label || pay)}:** \`${String(p.text).replace(/`/g, "")}\`` : "", status: statusPart(o, 1) }, { buttons: [{ k: "paid", id: `o:paid:${o.id}` }] }));
  if (!r.ok) { await stepOrder(id, ["pay"], { stage: "new" }); throw new HttpError(502, "Discord didn't take the payment details. Please press the button again."); }
}
// ---- 3. I've paid: looks for a picture the customer sent after the payment details
async function findReceipt(o) {
  const f = flowOf(o), r = await discordGet(`/channels/${o.channelId}/messages?limit=100`).catch(() => null);
  const mine = (Array.isArray(r?.data) ? r.data : []).filter((m) => String(m.author?.id) === String(o.discordUserId) && Date.parse(m.timestamp) >= (f.askAt || 0) - 3e3 && !(f.lastPic && BigInt(m.id) <= BigInt(f.lastPic)));
  for (const m of mine) for (const a of m.attachments || []) if (/^image\//.test(a.content_type || "") || /\.(png|jpe?g|webp|gif|heic)$/i.test(a.filename || "")) return { url: a.url, mid: m.id };
  for (const m of mine) for (const a of m.attachments || []) if (/pdf$/i.test(a.content_type || a.filename || "")) return { url: "", file: true, mid: m.id };
  // Discord hides pictures from the bot while Message Content Intent is off: then staff check the ticket by eye.
  if (mine.length && mine.every((m) => !m.content && !(m.attachments || []).length && !(m.embeds || []).length && !(m.sticker_items || []).length)) return { url: "", hidden: true, mid: mine[0].id };
  return null;
}
async function orderPaid(id) {
  const o0 = await orderById(id), f0 = flowOf(o0);
  if (!f0 || o0.status !== "open") throw new HttpError(409, "This order isn't active anymore.");
  if (f0.stage !== "pay") throw new HttpError(409, "We already have your receipt and we're checking it.");
  const pic = await findReceipt(o0);
  if (!pic) return { missing: true };
  const o = await stepOrder(id, ["pay"], { stage: "receipt", left: f0.due ? Math.max(0, f0.due - Date.now()) : 0, due: 0, lastPic: pic.mid });
  if (!o) throw new HttpError(409, "We already have your receipt and we're checking it.");
  await toTicket(o, await tpl91("receipt", { ...orderVars(o), hours: f0.due ? f0.hours : "", status: statusPart(o, 2) }));
  await postStaff(o, { title: "Check this receipt", color: AMBER90, img: pic.url, extra: pic.url ? "" : pic.hidden ? "The bot can't see pictures, because **Message Content Intent** is off in the Discord Developer Portal. Open the ticket to check the receipt." : "The receipt is a file. Open the ticket to check it.", buttons: [btn90("Mark as paid", `o:ok:${o.id}`, 3), btn90("Payment not received", `o:no:${o.id}`, 4)] });
  return { ok: true };
}
// ---- 4. staff: paid, or not received
async function orderMarkPaid(id, by) {
  const o = await stepOrder(id, ["receipt", "pay", "new"], { stage: "paid", due: 0, paidBy: by, paidAt: Date.now() });
  if (!o) throw new HttpError(409, "This order was already handled.");
  const opti = optiOrder(o);
  await toTicket(o, await tpl91(opti ? "book_paid" : "paid", { ...orderVars(o), status: statusPart(o, 3) }, toCustomer(o)));
  if (opti) await postStaff(o, { title: "Set the session time", extra: `**Payment confirmed by:** ${md(by)}`, buttons: [btn90("Set session time", `o:st:${o.id}`, 3)] });
  else await postStaff(o, { title: "Deliver this order", extra: `**Payment confirmed by:** ${md(by)}\n\nPress **Deliver order** to send the key from your stock.`, buttons: [btn90("Deliver order", `o:dl:${o.id}`, 3)], ping: false });
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Order ${o.ref}`, admin: by, note: "Payment confirmed" });
  return o;
}
async function orderNotPaid(id, by) {
  const o0 = await orderById(id), f0 = flowOf(o0);
  const due = f0?.hours && !optiOrder(o0) ? Date.now() + Math.max(36e5, f0.left || 0) : 0;
  const o = await stepOrder(id, ["receipt"], { stage: "pay", due, warned: due ? due - Date.now() <= 37e5 : false, askAt: Date.now() });
  if (!o) throw new HttpError(409, "This order was already handled.");
  await toTicket(o, await tpl91("nopay", { ...orderVars(o), pay_before: due ? `<t:${Math.floor(due / 1e3)}:t> (<t:${Math.floor(due / 1e3)}:R>)` : "", status: statusPart(o, 1) }, { ...toCustomer(o), buttons: [{ k: "paid", id: `o:paid:${o.id}` }] }));
  await postStaff(o, { title: "Waiting for a new receipt", color: GREY90, extra: `${md(by)} asked the customer for the correct receipt.`, buttons: [btn90("Cancel order", `o:cx:${o.id}`, 4)], ping: false });
}
// ---- 5. staff: deliver. Takes every key first, so an order is delivered whole or not at all.
async function takeOrderKeys(o, by, byHand) {
  const items = o.items || [], todo = items.map((l, k) => ({ l, k })).filter((x) => !x.l.delivered && x.l.category !== OPTI_CATEGORY);
  const cat = await db.select({ id: catalogItems.id, category: catalogItems.category, product: catalogItems.product, tier: catalogItems.tier, bundleOf: catalogItems.bundleOf, bundleQty: catalogItems.bundleQty }).from(catalogItems).where(inArray(catalogItems.product, [...new Set(todo.map((x) => x.l.product))].concat("")));
  const find = (c, p, t) => cat.find((x) => x.category === c && x.product === p && x.tier === t);
  const plan = [], taken = [];
  for (const x of todo) {
    const it = find(x.l.category, x.l.product, x.l.tier), base = it && isBundle(it) ? find(it.category, it.product, it.bundleOf) : it;
    const need = x.l.qty * (it && isBundle(it) ? Number(it.bundleQty) : 1);
    let ids = [];
    if (!byHand) {
      const free = base ? await db.select({ id: stockKeys.id }).from(stockKeys).where(and4(eq8(stockKeys.itemId, base.id), isNull2(stockKeys.dispensedLogId), isNull2(stockKeys.dispensedAt), ...taken.length ? [sql3`${stockKeys.id} not in (select value from json_each(${JSON.stringify(taken)}))`] : [])).orderBy(asc4(stockKeys.id)).limit(need) : [];
      if (free.length < need) { const e = new HttpError(409, `There ${free.length === 1 ? "is" : "are"} only ${free.length} of ${need} key${need === 1 ? "" : "s"} in stock for **${md(x.l.product)}, ${md(x.l.tier)}**. Nothing was sent.`); e.noStock = true; throw e; }
      ids = free.map((k) => k.id); taken.push(...ids);
    }
    plan.push({ ...x, ids });
  }
  const logs = [];
  try {
    for (const x of plan) {
      const paid = Math.round((Number(x.l.line) - Number(x.l.discount || 0)) * 100) / 100, code = await freshOrderCode();
      const [log] = await db.insert(auditLogs).values({ type: "DISPENSE", code, item: itemLabel(x.l.category, x.l.product, x.l.tier), qty: x.l.qty, recipient: `${o.discordName} (${o.discordUserId})`, note: byHand ? `Order ${o.ref}, sent by hand` : `Order ${o.ref}`, admin: by, unit: (paid / x.l.qty).toFixed(2), price: paid.toFixed(2), channelId: o.channelId, webOrderId: o.id, discordOk: true }).returning();
      logs.push(log);
      if (x.ids.length) {
        const got = await db.update(stockKeys).set({ dispensedLogId: log.id, dispensedAt: /* @__PURE__ */ new Date() }).where(and4(inArray(stockKeys.id, x.ids), isNull2(stockKeys.dispensedLogId), isNull2(stockKeys.dispensedAt))).returning({ id: stockKeys.id });
        if (got.length < x.ids.length) throw new HttpError(409, "Someone else delivered from this stock at the same moment. Nothing was sent. Please press the button again.");
      }
    }
  } catch (e) {
    for (const l of logs) { await db.update(stockKeys).set({ dispensedLogId: null, dispensedAt: null }).where(eq8(stockKeys.dispensedLogId, l.id)); await db.delete(auditLogs).where(eq8(auditLogs.id, l.id)); }
    throw e;
  }
  return logs;
}
async function orderDeliver(id, by, byHand = false) {
  const lock = await stepOrder(id, ["paid"], { stage: "sending", sendAt: Date.now() });
  if (!lock) throw new HttpError(409, "This order was already handled.");
  try { await takeOrderKeys(lock, by, byHand); }
  catch (e) { await stepOrder(id, ["sending"], { stage: "paid" }); throw e; }
  const f = flowOf(lock);
  const [o] = await db.update(shopOrders).set({ status: "completed", items: (lock.items || []).map((l) => ({ ...l, delivered: true })), flow: { ...f, stage: "done", doneBy: by, doneAt: Date.now(), byHand: byHand || void 0 } }).where(eq8(shopOrders.id, lock.id)).returning();
  await finishOrder(o, by);
}
// The receipt with the keys in the ticket and in a DM, then the last staff step.
async function finishOrder(o, by) {
  const opti = optiOrder(o), f = flowOf(o) || {};
  const logs = await db.select({ id: auditLogs.id, code: auditLogs.code, item: auditLogs.item }).from(auditLogs).where(and4(eq8(auditLogs.webOrderId, o.id), eq8(auditLogs.type, "DISPENSE"))).orderBy(asc4(auditLogs.id));
  const keys = logs.length ? await db.select({ log: stockKeys.dispensedLogId, value: stockKeys.value }).from(stockKeys).where(inArray(stockKeys.dispensedLogId, logs.map((l) => l.id))).orderBy(asc4(stockKeys.id)) : [];
  const total = Number(o.total), w = opti ? "" : await warrantyNotice(o.items || []);
  const groups = logs.map((l) => ({ name: l.item.split(" / ").slice(1).join(", "), code: l.code, keys: keys.filter((k) => k.log === l.id).map((k) => k.value) })).filter((g) => g.keys.length);
  const all = groups.flatMap((g) => g.keys), size = groups.reduce((n, g) => n + g.keys.join("\n").length + g.name.length + 14, 0), big = size > 1500 || all.some((k) => k.includes("```"));
  const keyText = !groups.length ? f.byHand ? "Staff sent your order in this ticket." : "" : big ? "Your keys are in the file above. They are also on your seershop account." : groups.map((g) => `**${groups.length > 1 ? md(g.name) : g.keys.length > 1 ? `Your ${g.keys.length} keys` : "Your key"}**\n\`\`\`\n${g.keys.join("\n")}\n\`\`\``).join("\n");
  const receipt = [itemLines(o), sumLines(o), `**Total paid: ${peso(total)}**${f.pay ? ` by ${f.pay}` : ""}`, `**Order:** \`${o.ref}\`${logs.length === 1 ? `\n**Transaction ID:** \`${logs[0].code}\`` : logs.length ? `\n**Transaction IDs:** ${logs.map((l) => `\`${l.code}\``).join(", ")}` : ""}`].filter(Boolean).join("\n\n");
  const vouch = logs.find((l) => !isOpti(l.item)), guildId = await shopGuildId().catch(() => null);
  const reviews = opti ? await reviewsTag() : "";
  const reviewId = /<#(\d+)>/.exec(reviews)?.[1];
  const last = opti ? reviewId && guildId ? [{ k: "review", url: threadUrl(guildId, reviewId) }] : [] : vouch ? [{ k: "vouch", id: `vouch:open:${vouch.code}` }] : [];
  const roleId = opti ? (await vouchRoles()).optimized : null;
  const optiDay = opti ? Math.max(...(o.items || []).map((l) => optiDays(l.product))) : 0;
  const warranty = opti ? optiDay > 0 ? `**Warranty:** ${optiDay} days, while the tweaks stay unchanged` : "" : w;
  const tkey = opti ? "book_done" : "done", tv = { receipt, key: keyText, warranty, role: roleId ? `<@&${roleId}>` : "", reviews, vouch_note: vouch ? await tx("vouch_note") : "" };
  if (opti && guildId) await giveVouchRole(guildId, String(o.discordUserId), logs[0]?.item || `${OPTI_CATEGORY} / `).catch((e) => console.error("optimized role", e));
  if (o.channelId) {
    if (big && groups.length) for (const g of groups) await postToDiscord({ channelId: o.channelId, member: { id: o.discordUserId }, product: g.name, tier: "", qty: g.keys.length, total, orderId: g.code, keys: [...g.keys, ...g.keys.join("\n").length <= 3500 ? [] : []], order: o.ref }).catch(() => {});
    const r = await toTicket(o, await tpl91(tkey, { ...tv, status: statusPart(o, 4) }, { ...toCustomer(o), buttons: [...last, ...!big ? groups.slice(0, 3).map((g) => btn90(groups.length > 1 ? `Copy ${g.name}` : g.keys.length > 1 ? "Copy keys" : "Copy key", `key:copy:${g.code}`)) : []] }));
    if (!r.ok) console.error("delivered box", r.status, JSON.stringify(r.data).slice(0, 300));
    await discordSend("PATCH", `/channels/${o.channelId}`, { name: threadName("checkout", String(o.discordName).replace(/^@/, ""), "delivered") }).catch(() => {});
  }
  if ((await opsSettings()).dmDelivery) await dmUser(o.discordUserId, await tpl91(tkey, { ...tv, key: big && groups.length ? "Your keys are too long for a DM. Open your ticket or your seershop account to copy them." : keyText }, { buttons: last })).catch((e) => console.error("delivered dm", e));
  await referralReward(o.id).catch((e) => console.error("referral", e));
  await postStaff(o, { title: "Done", color: GREEN90, extra: `**${opti ? "Session by" : "Delivered by"}:** ${md(by)}\n\nClose the ticket when you are done. The transcript is saved automatically.`, buttons: o.channelId ? [btn90("Close ticket", `o:cl:${o.id}`, 4)] : [], ping: false });
}
// ---- PC Optimization sessions
async function orderSession(id, by, when90, len) {
  const o0 = await orderById(id), again = flowOf(o0)?.stage === "session";
  const o = await stepOrder(id, ["paid", "session"], { stage: "session", when: when90, len });
  if (!o) throw new HttpError(409, "This order was already handled.");
  const set = await tpl91("book_set", { session_time: md(when90), length: md(len || ""), status: statusPart(o, 3) }, toCustomer(o));
  if (again && !(await texts91()).book_set) { const c = set.components.find((x) => x.type === 17).components[0]; c.content = c.content.replace("Your session is set", "Your session time changed"); }
  await toTicket(o, set);
  await postStaff(o, { title: "Session booked", extra: `**Session:** ${md(when90)}${len ? `, about ${md(len)}` : ""}`, buttons: [btn90("Start session", `o:go:${o.id}`, 3), btn90("Change time", `o:st:${o.id}`)], ping: false });
}
async function orderStart(id) {
  const o = await stepOrder(id, ["session", "paid"], { stage: "progress" });
  if (!o) throw new HttpError(409, "This order was already handled.");
  await toTicket(o, await tpl91("book_start", {}, toCustomer(o)));
  await postStaff(o, { title: "Session in progress", color: AMBER90, extra: "Press **Finish session** when you are done.", buttons: [btn90("Finish session", `o:fin:${o.id}`, 3)], ping: false });
}
async function orderFinish(id, by) {
  const lock = await stepOrder(id, ["progress", "session"], { stage: "sending" });
  if (!lock) throw new HttpError(409, "This order was already handled.");
  for (const l of (lock.items || []).filter((x) => !x.delivered)) {
    const paid = Math.round((Number(l.line) - Number(l.discount || 0)) * 100) / 100;
    await db.insert(auditLogs).values({ type: "DISPENSE", code: await freshOrderCode(), item: itemLabel(l.category, l.product, l.tier), qty: l.qty, recipient: `${lock.discordName} (${lock.discordUserId})`, note: `Order ${lock.ref}`, admin: by, unit: (paid / l.qty).toFixed(2), price: paid.toFixed(2), channelId: lock.channelId, webOrderId: lock.id, discordOk: true });
  }
  const [o] = await db.update(shopOrders).set({ status: "completed", items: (lock.items || []).map((l) => ({ ...l, delivered: true })), flow: { ...flowOf(lock), stage: "done", doneBy: by, doneAt: Date.now() } }).where(eq8(shopOrders.id, lock.id)).returning();
  await finishOrder(o, by);
}
// ---- cancelling: frees the keys on hold and gives the coupon use back
async function giveCouponBack(o) {
  const f = flowOf(o);
  if (!o.discountCode || !f || f.codeBack) return false;
  const row = await patchFlow(o.id, { codeBack: true });
  if (!row) return false;
  await db.update(discountCodes).set({ uses: sql3`max(${discountCodes.uses} - 1, 0)` }).where(eq8(discountCodes.code, o.discountCode));
  return true;
}
async function orderCancel(id, by, { auto = false, close = true, reason = "" } = {}) {
  const o0 = await orderById(id);
  if (!o0) throw new HttpError(404, "That order no longer exists.");
  if (o0.status !== "open" || flowOf(o0)?.stage === "sending") throw new HttpError(409, "This order was already handled.");
  const [o] = await db.update(shopOrders).set({ status: "cancelled" }).where(and4(eq8(shopOrders.id, o0.id), eq8(shopOrders.status, "open"))).returning();
  if (!o) throw new HttpError(409, "This order was already handled.");
  const back = await giveCouponBack(o).catch(() => false), f = flowOf(o);
  const why = reason || (auto ? `Order \`${o.ref}\` wasn't paid within ${f?.hours || PAY_HOURS} hours, so it was cancelled.` : `Order \`${o.ref}\` was cancelled by staff.`);
  const msg = (dm) => tpl91("cancel", { reason: why, coupon_code: back ? `\`${o.discountCode}\`` : "" }, dm ? {} : toCustomer(o));
  if (o.channelId) await toTicket(o, await msg(false)).catch(() => {});
  if ((await opsSettings()).dmTicket) await dmUser(o.discordUserId, await msg(true)).catch(() => {});
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Order ${o.ref}`, admin: by, note: auto ? `Cancelled automatically, not paid in ${f?.hours || PAY_HOURS} hours` : "Cancelled" });
  const own = (await staffChannels()).own;
  if (f && !own) await postStaff(o, { title: "Order cancelled", color: GREY90, extra: `**Cancelled by:** ${auto ? `automatic, not paid in ${f.hours || PAY_HOURS} hours` : md(by)}${optiOrder(o) ? "" : "\n\nThe keys on hold are free again."}`, ping: false }).catch(() => {});
  const shut = close && o.ticketId ? await closeTicket(o.ticketId, by, { quiet: true }).catch((e) => { console.error("close after cancel", e); return null; }) : null;
  if (f && own) { if (shut || !o.ticketId) await orderFinishedLine(o, auto ? `Cancelled, not paid in ${f.hours || PAY_HOURS} hours` : `Cancelled by ${md(by)}`, GREY90, shut?.id); await todoSync().catch((e) => console.error("to do list", e)); }
  return o;
}
async function orderClosed(o, by, t, count, kept) {
  if ((await staffChannels()).own) {
    const f = flowOf(o) || {};
    if (!kept) await orderFinishedLine(o, o.status === "cancelled" ? "Cancelled" : o.status === "refunded" ? `Refunded ${peso(Number(o.refund || 0))}` : `${optiOrder(o) ? "Session by" : "Delivered by"} ${md(f.doneBy || by)}`, o.status === "completed" ? GREEN90 : GREY90, t.id);
    return await todoSync();
  }
  await postStaff(o, { title: "Ticket closed", color: GREY90, extra: `**Closed by:** ${md(by)}${kept ? "\n**Order:** still pending, its keys stay on hold" : ""}\n\n**Transcript saved**\n${count} message${count === 1 ? " is" : "s are"} in the Vault, under Orders.`, buttons: [link90("View transcript", `${siteUrl()}/vault#tickets/${t.id}`)], ping: false });
}
// Every minute: a warning an hour before the limit, then the order is cancelled.
async function orderUpkeep(most = 2) {
  const rows = await db.select().from(shopOrders).where(and4(eq8(shopOrders.status, "open"), isNotNull(shopOrders.flow), sql3`json_extract(${shopOrders.flow}, '$.stage') in ('new','pay','sending')`, sql3`(coalesce(json_extract(${shopOrders.flow}, '$.due'), 0) between 1 and ${Date.now() + 36e5} or json_extract(${shopOrders.flow}, '$.stage') = 'sending')`)).orderBy(asc4(shopOrders.id)).limit(12);
  let n = 0;
  for (const o of rows) {
    const f = flowOf(o);
    // A delivery that was cut off half-way goes back to staff.
    if (f.stage === "sending") { if (Date.now() - (f.sendAt || 0) > 3e5) await stepOrder(o.id, ["sending"], { stage: optiOrder(o) ? "progress" : "paid" }); continue; }
    if (Date.now() >= f.due) { if (n >= most) continue; n++; await orderCancel(o.id, "Automatic", { auto: true }).catch((e) => console.error("auto cancel", o.ref, e)); }
    else if (!f.warned && await stepOrder(o.id, [f.stage], { warned: true })) await toTicket(o, await tpl91("warn", orderVars(o), { ...toCustomer(o), buttons: [f.stage === "pay" ? { k: "paid", id: `o:paid:${o.id}` } : { k: "pay", id: `o:pay:${o.id}${f.pay ? "" : ":GCash"}` }] })).catch(() => {});
  }
  return n;
}
// ---- the buttons of all these steps
var deferEdit = () => Response.json({ type: 6 }), privBox = (payload) => Response.json({ type: 4, data: payload });
var modal90 = (custom_id, title, components) => Response.json({ type: 9, data: { custom_id, title: cut(title, 45), components } });
var textIn = (label, id, o = {}) => ({ type: 18, label: cut(label, 45), ...o.hint ? { description: cut(o.hint, 100) } : {}, component: { type: 4, custom_id: id, style: o.long ? 2 : 1, required: o.required !== false, max_length: o.max || 100, ...o.min ? { min_length: o.min } : {}, ...o.value ? { value: o.value } : {}, ...o.ph ? { placeholder: cut(o.ph, 100) } : {} } });
async function handleOrderButtons(i, context) {
  const id = i.data?.custom_id || "";
  if (!id.startsWith("o:")) return null;
  const [, act, oid, arg] = id.split(":"), user = i.member?.user || i.user, ch = String(i.channel_id || i.channel?.id || "");
  const by = String(user?.global_name || user?.username || "Staff");
  const no = (t) => privBox(box90({ priv: true, color: AMBER90, parts: [t] }));
  const customer = act === "pay" || act === "paid";
  if (customer) {
    const o = await orderById(oid);
    if (!o || o.status !== "open") return no("This order isn't active anymore.");
    if (String(o.discordUserId) !== String(user?.id)) return no("Only the customer who placed this order can press this.");
  } else {
    const cfg = await ticketSettings();
    if (!isStaffMember(i, cfg.staffRoleId)) return no("Only staff can do this.");
  }
  const run = (fn, { drop = true } = {}) => {
    context.waitUntil((async () => {
      try { const r = await fn(); if (drop && !(r && r.missing)) await dropButtons(i.message, ch); if (r && r.say) await follow90(i, r.say); }
      catch (e) {
        if (!(e instanceof HttpError)) console.error("order step", act, e);
        if (e.noStock) return follow90(i, box90({ priv: true, title: "Not enough stock", color: AMBER90, parts: [`${e.message}\n\nAdd stock in the Vault, then press **Deliver order** again. If you already sent it yourself in the ticket, press the button below.`], buttons: [btn90("I sent it by hand", `o:hand:${oid}`, 1)] }));
        await follow90(i, box90({ priv: true, color: AMBER90, parts: [e instanceof HttpError ? e.message : "Something went wrong. Please try again."] }));
      }
    })());
    return deferEdit();
  };
  if (act === "pay") return run(async () => { await orderPay(oid, arg); });
  if (act === "paid") return run(async () => { const r = await orderPaid(oid); return r.missing ? { missing: true, say: box90({ priv: true, title: "No receipt attached yet", color: AMBER90, parts: ["Please attach a photo of your payment receipt in this ticket.\n\nThen press **I've paid** again."] }) } : r; });
  if (act === "ok") return run(() => orderMarkPaid(oid, by));
  if (act === "no") return privBox(box90({ priv: true, title: "Payment not received?", color: AMBER90, parts: ["The customer is asked to check the payment and attach the correct receipt."], buttons: [btn90("Yes, ask again", `o:noy:${oid}`, 4), btn90("Go back", `o:back:${oid}`)] }));
  if (act === "cx") { const o = await orderById(oid); return privBox(box90({ priv: true, title: "Cancel this order?", color: AMBER90, parts: [`Order \`${o?.ref || ""}\` is cancelled and its ticket is closed.${o && optiOrder(o) ? "" : " The keys on hold are freed."} The customer gets their coupon back.`], buttons: [btn90("Yes, cancel it", `o:cxy:${oid}`, 4), btn90("Go back", `o:back:${oid}`)] })); }
  // Answers to a private question: the question is replaced by the result.
  const answer = (fn, done) => {
    context.waitUntil((async () => {
      let msg;
      try { await fn(); msg = box90({ priv: true, color: GREEN90, parts: [done] }); } catch (e) { if (!(e instanceof HttpError)) console.error("order answer", act, e); msg = box90({ priv: true, color: AMBER90, parts: [e instanceof HttpError ? e.message : "Something went wrong. Please try again."] }); }
      await editOriginalData(i, msg);
    })());
    return deferEdit();
  };
  if (act === "back") return Response.json({ type: 7, data: box90({ priv: true, parts: ["Nothing was changed."] }) });
  if (act === "noy") return answer(() => orderNotPaid(oid, by), "The customer was asked for the correct receipt.");
  if (act === "cxy") return answer(() => orderCancel(oid, by), "The order was cancelled and the ticket was closed.");
  if (act === "hand") return answer(() => orderDeliver(oid, by, true), "Marked as delivered. The customer got their receipt.");
  if (act === "dl") return run(() => orderDeliver(oid, by));
  if (act === "cl") return run(async () => { const o = await orderById(oid); if (!o?.ticketId) throw new HttpError(404, "This ticket is already closed."); await closeTicket(o.ticketId, by); });
  if (act === "keep") return answer(async () => { const o = await orderById(oid); if (!o?.ticketId) throw new HttpError(404, "This ticket is already closed."); await closeTicket(o.ticketId, by, { kept: true }); }, "The ticket was closed. The order stays pending in the Vault.");
  // PC Optimization sessions belong to the staff who do them.
  if (["st", "stok", "go", "gook", "fin"].includes(act)) {
    const p = await staffPeople();
    if (p.set && p.list.some((x) => x.opti) && !p.list.some((x) => x.opti && x.id === String(user.id))) return no(`${p.list.filter((x) => x.opti).map((x) => `<@${x.id}>`).join(" or ")} does this step. You can still check the payment.`);
    if (i.type === 3 && act === "st") return modal90(`o:stok:${oid}`, "Session time", [textIn("Date and time (PH time)", "when", { ph: "December 28, 7:00 PM", max: 80 }), textIn("How long, about", "len", { ph: "2 hours", max: 40, required: false })]);
    const v = modalValues(i.data?.components);
    if (act === "stok") return run(() => orderSession(oid, by, String(v.when || "").trim(), String(v.len || "").trim()));
    if (act === "go" || act === "gook") return run(() => orderStart(oid));
    if (act === "fin") return run(() => orderFinish(oid, by));
  }
  return no("This button isn't active anymore.");
}
// Closing a ticket whose order isn't finished asks what should happen to the order.
// Closing always asks first, and only the staff member sees the question.
async function closeConfirm(ticketId) {
  return await closeQuestion(ticketId) || box90({ priv: true, title: "Close this ticket?", color: AMBER90, parts: [await tx("tk_close_ask")], buttons: [btn90("Close ticket", `tk:closeok:${ticketId}`, 4), btn90("Keep it open", "tk:stay")] });
}
async function closeQuestion(ticketId) {
  const [o] = await db.select().from(shopOrders).where(and4(eq8(shopOrders.ticketId, ticketId), eq8(shopOrders.status, "open"))).limit(1);
  if (!o) return null;
  return box90({ priv: true, title: "Close this ticket?", color: AMBER90, parts: [`Order \`${o.ref}\` isn't finished yet. What should happen to it?\n\nCancelling frees the keys on hold and gives the coupon back.`], buttons: [btn90("Cancel the order too", `o:cxy:${o.id}`, 4), btn90("Keep it pending", `o:keep:${o.id}`, 1), btn90("Go back", `o:back:${o.id}`)] });
}

// ============================================================================
// v109: staff orders is one list of what staff still need to do.
// The list is always one message. Staff open an order from it privately, one after another.
// An order someone has open is marked for 10 minutes, so two staff don't do the same one.
// ============================================================================
var HOLD109 = 6e5, FINISHED109 = "Finished orders";
var TODO109 = [
  ["receipt", "Check the receipt", 12], ["deliver", "Deliver", 12], ["time", "Set the session time", 8], ["reply", "Reply to their ticket", 8], ["partner", "Partnership applications", 6],
  ["progress", "Session in progress", 5], ["session", "Session booked", 8], ["talk", "Partnerships, still talking", 5], ["close", "Ticket still open", 5], ["pay", "Waiting for payment", 6]
];
var TODO_WORK = ["receipt", "deliver", "time", "reply", "partner"];
var todoName = (n) => String(n || "customer").replace(/^@/, "");
var itemPlain = (o) => (o.items || []).map((l) => `${l.qty > 1 ? `${l.qty} \xD7 ` : ""}${l.product}${l.tier && !l.product.startsWith(l.tier) ? `, ${l.tier}` : ""}`).join("; ");
var todoQuiet = () => !!requestStore.getStore()?.todoQuiet;
// Everything that is open right now, in the order of the list. The one waiting longest is first in its group.
async function todoItems(notes) {
  const orders = await db.select().from(shopOrders).where(and4(eq8(shopOrders.status, "open"), isNotNull(shopOrders.flow))).orderBy(asc4(shopOrders.id)).limit(200);
  const open = await db.select({ t: tickets, order: shopOrders }).from(tickets).leftJoin(shopOrders, eq8(shopOrders.ticketId, tickets.id)).where(eq8(tickets.status, "open")).orderBy(asc4(tickets.id)).limit(300);
  const out = [];
  for (const o of orders) {
    const f = flowOf(o); if (!f) continue;
    const opti = optiOrder(o), g = f.stage === "receipt" ? "receipt" : f.stage === "paid" ? opti ? "time" : "deliver" : f.stage === "sending" ? opti ? "progress" : "deliver" : f.stage === "session" ? "session" : f.stage === "progress" ? "progress" : f.stage === "done" ? "" : "pay";
    if (g) out.push({ k: `o${o.id}`, g, at: (g === "deliver" || g === "time" ? f.paidAt : 0) || f.at || new Date(o.createdAt).getTime(), name: todoName(o.discordName), what: itemPlain(o), sig: g === "receipt" ? `${g}:${f.lastPic || ""}` : g, busy: f.stage === "sending", opti, o, ch: o.channelId });
  }
  for (const { t, order } of open) {
    if (!t.threadId) continue;
    const n = notes[t.id] || {}, base = { k: `t${t.id}`, name: todoName(t.userName), t, ch: t.threadId };
    if (order) { if (order.status !== "open") out.push({ ...base, g: "close", sig: "close", at: flowOf(order)?.doneAt || flowOf(order)?.at || new Date(t.createdAt).getTime(), what: itemPlain(order), o: order, opti: optiOrder(order) }); continue; }
    if (n.dv) { out.push({ ...base, g: "close", sig: "close", at: n.dv.at || 0, what: String(n.dv.what || "") }); continue; }
    if (t.kind === "checkout") continue;
    const w = n.w === void 0 ? new Date(t.createdAt).getTime() : n.w;
    // A partnership stays on the list until staff accept or decline it.
    if (t.kind === "partner" && !n.pt) { const g = w ? "partner" : "talk"; out.push({ ...base, g, sig: g, at: w || new Date(t.createdAt).getTime(), what: "Partnership" }); continue; }
    if (w) out.push({ ...base, g: "reply", sig: "reply", at: w, what: TICKET_ONE[t.kind] || "Ticket" });
  }
  const rank = Object.fromEntries(TODO109.map(([g], k) => [g, k]));
  return out.sort((a, b) => rank[a.g] - rank[b.g] || a.at - b.at);
}
var TICKET_ONE = { inquiry: "Inquiry", concern: "Concern", giveaway: "Giveaway prize", warranty: "Warranty claim", reseller: "Reseller deal", partner: "Partnership" };
var holdOn = (holds, x) => { const h = holds[x.k]; return h && h.s === x.sig && Date.now() - h.a < HOLD109 ? h : null; };
// One staff member per order: this only succeeds when nobody else has it open. Whatever they had open before is let go.
async function todoClaim(x, uid, by, holds) {
  const now = Date.now(), drop = Object.entries(holds).filter(([k, h]) => k !== x.k && (h.u === uid || now - h.a >= HOLD109)).map(([k]) => `$.${k}`), h = { u: uid, n: cut(by, 40), a: now, s: x.sig }, at = (p) => sql3`json_extract(${settings.value}, ${`$.${x.k}.${p}`})`;
  const base = drop.length ? sql3`json_remove(${settings.value}, ${sql3.join(drop.map((p) => sql3`${p}`), sql3`, `)})` : sql3`${settings.value}`;
  const r = await db.insert(settings).values({ key: "todo_hold", value: JSON.stringify({ [x.k]: h }) }).onConflictDoUpdate({ target: settings.key, set: { value: sql3`json_set(${base}, ${`$.${x.k}`}, json(${JSON.stringify(h)}))` }, where: sql3`${at("u")} is null or ${at("u")} = ${uid} or ${at("a")} < ${now - HOLD109} or ${at("s")} <> ${x.sig}` }).returning({ key: settings.key });
  if (!r.length) return false;
  for (const p of drop) delete holds[p.slice(2)];
  holds[x.k] = h;
  return true;
}
async function todoFree(uid) {
  const holds = parseJson(await getSetting("todo_hold"), {}), mine = Object.entries(holds).filter(([, h]) => h.u === uid).map(([k]) => `$.${k}`);
  if (mine.length) await db.update(settings).set({ value: sql3`json_remove(${settings.value}, ${sql3.join(mine.map((p) => sql3`${p}`), sql3`, `)})` }).where(eq8(settings.key, "todo_hold"));
}
// ---- the list itself
function todoBox(items, holds, th, ping) {
  const out = [], ago = (ms) => `<t:${Math.floor(ms / 1e3)}:R>`; let room = 3300;
  for (const [g, title, max] of TODO109) {
    const L = items.filter((x) => x.g === g); if (!L.length) continue;
    const lines = [];
    for (const x of L.slice(0, max)) {
      const h = holdOn(holds, x), f = flowOf(x.o) || {};
      const end = h ? `**${md(h.n)} is on it**` : g === "pay" ? f.due ? `cancels ${ago(f.due)}` : "" : g === "session" ? md(cut(f.when || "", 40)) : g === "progress" ? "" : ago(x.at);
      const line = `${lines.length + 1}. **${md(cut(x.name, 32))}**, ${md(cut(x.what, 70))}${end ? `, ${end}` : ""}`;
      if (line.length > room) break;
      room -= line.length + 1; lines.push(line);
    }
    if (!lines.length) continue;
    const more = L.length - lines.length;
    if (out.length) out.push({ type: 14, divider: false, spacing: 1 });
    out.push(`**${title} (${L.length})**\n${lines.join("\n")}${more ? `\nand ${more} more` : ""}`); room -= title.length + 30;
  }
  const todo = items.filter((x) => TODO_WORK.includes(x.g)), label = Object.fromEntries(TODO109.map(([g, t]) => [g, t]));
  const menu = items.filter((x) => !x.busy).slice(0, 25);
  return box90({
    ...ping || {}, title: "To do", color: todo.length ? BRAND_COLOR : GREEN90, date: false,
    parts: [out.length ? out : ["Nothing to do right now.\nNew orders and tickets show up here by themselves."]],
    rows: menu.length ? [{ type: 1, components: [{ type: 3, custom_id: "td:menu", placeholder: "Choose an order", options: menu.map((x) => { const h = holdOn(holds, x); return { label: cut(`${x.name}, ${x.what}`, 100), value: x.k, description: cut(h ? `${h.n} is on it` : label[x.g], 100) }; }) }] }] : [],
    buttons: [...todo.length ? [btn90("Start with the first", "td:start", 3)] : [], ...th?.id ? [link90(FINISHED109, threadUrl(th.g, th.id))] : []]
  });
}
// Redraws the list. Many changes at the same moment are put together: one runs, the others only say that something changed.
async function todoSync() {
  if (todoQuiet()) return;
  const me = Math.random().toString(36).slice(2), V = settings.value, now = Date.now(), free = sql3`coalesce(json_extract(${V}, '$.at'), 0) < ${now - 15e3}`;
  const [got] = await db.insert(settings).values({ key: "todo_lock", value: JSON.stringify({ n: 1, at: now, id: me }) }).onConflictDoUpdate({ target: settings.key, set: { value: sql3`json_object('n', coalesce(json_extract(${V}, '$.n'), 0) + 1, 'at', case when ${free} then ${now} else json_extract(${V}, '$.at') end, 'id', case when ${free} then ${me} else json_extract(${V}, '$.id') end)` } }).returning({ value: settings.value });
  let st = parseJson(got?.value, {});
  if (st.id !== me) return;
  const mine = sql3`json_extract(${V}, '$.id') = ${me}`, lock = (set, ...w) => db.update(settings).set({ value: set }).where(and4(eq8(settings.key, "todo_lock"), mine, ...w)).returning({ value: settings.value });
  try {
    for (let k = 0; k < 4; k++) {
      await todoDraw();
      if ((await lock(sql3`json_set(${V}, '$.at', 0, '$.id', '')`, sql3`json_extract(${V}, '$.n') = ${st.n}`)).length) return;
      const [again] = await lock(sql3`json_set(${V}, '$.at', ${Date.now()})`);
      if (!again) return;
      st = parseJson(again.value, {});
    }
  } finally { await lock(sql3`json_set(${V}, '$.at', 0, '$.id', '')`).catch(() => {}); }
}
async function todoDraw() {
  const { orders: ch } = await staffChannels(), s = await getMany(["todo", "todo_hold", "todo_thread", "ticket_notes"]), st = parseJson(s.todo, {}), holds = parseJson(s.todo_hold, {});
  if (!ch) { if (st.id) { await discordSend("DELETE", `/channels/${st.c}/messages/${st.id}`); await setSetting("todo", ""); } return; }
  const th = await todoThread(ch, parseJson(s.todo_thread, null)), items = await todoItems(parseJson(s.ticket_notes, {})), now = Date.now(), first = !st.c;
  // Who still has to be told: new receipts, bookings that need a time, orders the bot marked as paid, and anything that waited an hour.
  const need = [];
  for (const x of items) {
    if (!["receipt", "time", "deliver"].includes(x.g) || x.busy) continue;
    const id = `${x.k}:${x.sig}`, held = holdOn(holds, x);
    if (x.g !== "deliver" || /^the bot/.test(flowOf(x.o)?.paidBy || "")) need.push({ id, x, held, age: now - x.at });
    if (now - x.at >= 36e5) need.push({ id: `${id}:1h`, x, held, age: now - x.at });
  }
  const told = new Set((st.told || []).filter((id) => need.some((n) => n.id === id))), owed = first ? [] : need.filter((n) => !told.has(n.id) && !n.held);
  // At most one ping a minute. What came in during that minute is pinged later only if nobody opened it after 5 minutes.
  const go = owed.length && now - (st.pingAt || 0) >= 6e4 && owed.some((n) => n.age < 45e3 || n.age >= 3e5);
  if (first) need.forEach((n) => told.add(n.id));
  let ping = null, keys = (st.keys || []).filter((id) => need.some((n) => n.id === id && !n.held));
  if (go) {
    const kinds = new Set(owed.map((n) => n.x.opti ? "opti" : "prod"));
    ping = await staffPing(kinds.size > 1 ? "all" : [...kinds][0]);
    owed.forEach((n) => told.add(n.id)); keys = owed.map((n) => n.id);
  }
  const text = go ? ping.text : keys.length ? st.ping || "" : "";
  const body = todoBox(items, holds, th, text ? { ping: text, users: go ? ping.users : [], roles: go ? ping.roles : [] } : null);
  const hash = createHash3("sha256").update(logoTag + JSON.stringify(body.components)).digest("hex").slice(0, 16);
  const next = { ...st, c: ch, hash, told: [...told].slice(-300), keys, ping: text, pingAt: go ? now : st.pingAt || 0 }, same = st.c === ch && st.id && !go;
  if (same && st.hash === hash) { if (JSON.stringify([...told]) !== JSON.stringify(st.told || [])) await setSetting("todo", JSON.stringify(next)); return; }
  if (same) {
    const e = await discordSend("PATCH", `/channels/${ch}/messages/${st.id}`, body);
    if (e.ok) return await setSetting("todo", JSON.stringify(next));
    if (e.status !== 404) return;
  }
  const n = await discordSend("POST", `/channels/${ch}/messages`, body);
  if (!n.ok || !n.data?.id) { console.error("to do list", n.status, JSON.stringify(n.data || {}).slice(0, 300)); return; }
  await setSetting("todo", JSON.stringify({ ...next, id: String(n.data.id) }));
  if (st.id) await discordSend("DELETE", `/channels/${st.c}/messages/${st.id}`).catch(() => {});
}
// The thread for finished orders. Public inside the staff channel; if the bot can't make that, a private one with the staff added.
async function todoThread(ch, th) {
  if (th?.c === ch && (th.id || Date.now() - (th.no || 0) < 36e5)) return th;
  let r = await discordSend("POST", `/channels/${ch}/threads`, { name: FINISHED109, type: 11, auto_archive_duration: 10080 });
  if (!r.ok && r.status === 403) {
    r = await discordSend("POST", `/channels/${ch}/threads`, { name: FINISHED109, type: 12, auto_archive_duration: 10080, invitable: false });
    if (r.ok) for (const id of (await allStaff("")).slice(0, 8)) await discordSend("PUT", `/channels/${r.data.id}/thread-members/${id}`);
  }
  if (!r.ok) console.error("finished orders thread", r.status, JSON.stringify(r.data || {}).slice(0, 200));
  const out = r.ok && r.data?.id ? { c: ch, id: String(r.data.id), g: await shopGuildId() } : { c: ch, no: Date.now() };
  await setSetting("todo_thread", JSON.stringify(out));
  return out;
}
async function todoFinished(line, how, color, ticketId, again = true) {
  const th = await getJsonSetting("todo_thread", null).catch(() => null);
  if (!th?.id) { if (!again || th?.no) return false; }
  else {
    const r = await discordSend("POST", `/channels/${th.id}/messages`, { flags: COMPONENTS_V2, keepText: true, allowed_mentions: { parse: [] }, components: [{ type: 17, accent_color: color, components: [{ type: 10, content: `${line}\n-# ${how}` }] }, ...ticketId ? [{ type: 1, components: [link90("View transcript", `${siteUrl()}/vault#tickets/${ticketId}`)] }] : []] });
    if (r.ok) return true;
    if (r.status !== 404 || !again) { console.error("finished order", r.status, JSON.stringify(r.data || {}).slice(0, 200)); return false; }
    await setSetting("todo_thread", "");
  }
  await todoThread((await staffChannels()).orders, null);
  return await todoFinished(line, how, color, ticketId, false);
}
// An order that is over: one line in the thread.
async function orderFinishedLine(o, how, color, ticketId) {
  if (!(await staffChannels()).own) return;
  await todoFinished(`**${md(todoName(o.discordName))}**, ${md(cut(itemPlain(o), 200))}, ${peso(Number(o.total))}, \`${o.ref}\``, how, color, ticketId).catch((e) => console.error("finished order", e));
}
// Who is waiting for an answer in the question tickets. Only tickets with a new message are read.
async function ticketWaits(open, threads, all, done) {
  const lastId = new Map(threads.map((t) => [String(t.id), String(t.last_message_id || "")])); let n = 0;
  for (const t of open) {
    const a = all[t.id] || {}, lm = lastId.get(t.threadId);
    if (t.kind === "checkout" || a.dv || !lm || a.lm === lm) continue;
    if (n++ >= 4) break;
    const r = await discordGet(`/channels/${t.threadId}/messages?limit=50`).catch(() => null);
    if (r?.status !== 200 || !Array.isArray(r.data)) continue;
    const said = r.data.filter((m) => !m.author?.bot && (m.type === 0 || m.type === 19)).map((m) => ({ me: String(m.author?.id) === t.userId, at: snowflakeMs(String(m.id)) }));
    const staff = Math.max(a.v || 0, ...said.filter((m) => !m.me).map((m) => m.at)), asks = said.filter((m) => m.me && m.at > staff).map((m) => m.at);
    done[t.id] = { ...done[t.id] || {}, lm, w: asks.length ? Math.min(...asks) : (a.c || 0) > staff ? a.c : staff ? 0 : new Date(t.createdAt).getTime() };
  }
}
// Once: the old step posts are taken out of the staff channel. Every order stays in the Vault.
var OLD_STEP = /^#+ (New order|New booking|Check this receipt|Deliver this order|Set the session time|Waiting for a new receipt|Done|Session booked|Session in progress|Order cancelled|Ticket closed|Order refunded|This order is still waiting)\b/m;
async function todoMove() {
  const mv = await getSetting("mig_todo109");
  if (mv === "1") return;
  const { orders: ch } = await staffChannels(), st = await getJsonSetting("todo", null).catch(() => null), token = botToken();
  if (!ch || st?.c !== ch || !st.id || !token) return;
  const me = Buffer.from(token.split(".")[0], "base64").toString(), r = await discordGet(`/channels/${ch}/messages?limit=100${mv ? `&before=${mv}` : ""}`).catch(() => null);
  if (r?.status !== 200 || !Array.isArray(r.data)) return;
  const textOf = (c) => (c || []).map((x) => `${x.content || ""}\n${textOf(x.components)}`).join("");
  const old = r.data.filter((m) => { if (String(m.author?.id) !== me || String(m.id) === st.id) return false; const t = textOf(m.components); return OLD_STEP.test(t) && t.includes("**Customer:**"); }).map((m) => String(m.id));
  const young = old.filter((id) => Date.now() - snowflakeMs(id) < 13 * 864e5); let left = new Set(old);
  if (young.length > 1) { const d = await discordSend("POST", `/channels/${ch}/messages/bulk-delete`, { messages: young }); if (d.ok) young.forEach((id) => left.delete(id)); }
  for (const id of [...left].slice(0, 6)) { const d = await discordSend("DELETE", `/channels/${ch}/messages/${id}`); if (d.ok || d.status === 404) left.delete(id); else if (d.status === 429) break; else left.delete(id); }
  if (left.size) return;
  await setSetting("mig_todo109", r.data.length < 100 ? "1" : String(r.data.at(-1).id));
}
// ---- partnerships
// Looks the invite up, so staff see the real server and member count.
async function inviteCheck(a) {
  const t = String(a || "").trim(), c = (t.match(/discord(?:app)?\.(?:gg|com\/invite)\/([\w-]{2,40})/i) || t.match(/^([\w-]{2,40})$/) || [])[1];
  if (!c) return "That isn't a Discord invite link.";
  const r = await discordGet(`/invites/${encodeURIComponent(c)}?with_counts=true`).catch(() => null);
  if (r?.status === 404) return "The invite link doesn't work.";
  if (r?.status !== 200 || !r.data?.guild) return "";
  return `${md(cut(r.data.guild.name, 100))}${r.data.approximate_member_count ? `, ${Number(r.data.approximate_member_count).toLocaleString("en-US")} members` : ""}${r.data.expires_at ? ". The link expires" : ""}`;
}
// The role accepted partners get. It is never the role that may post invite links.
async function partnerBadge() {
  const guild = await shopGuildId(), k = await getMany(["partner_badge_id", "partner_role_id"]), r = await discordGet(`/guilds/${guild}/roles`), roles = Array.isArray(r.data) ? r.data : [];
  const plain = (x) => !x.managed && String(x.id) !== k.partner_role_id && (BigInt(x.permissions || 0) & (8n | 2n | 4n | 1n << 4n | 1n << 5n | 1n << 28n)) === 0n, named = (n) => roles.find((x) => x.name.toLowerCase() === n && plain(x));
  const own = roles.find((x) => String(x.id) === k.partner_badge_id && plain(x)) || named("partner") || named("shop partner");
  const id = own ? String(own.id) : (await makeRole({ guild, roles }, { name: roles.some((x) => x.name.toLowerCase() === "partner") ? "Shop Partner" : "Partner", color: 0xa78bfa, hoist: true })).id;
  if (id !== k.partner_badge_id) await setSetting("partner_badge_id", id);
  return { guild, id };
}
async function partnerTicket(id) {
  const [t] = await db.select().from(tickets).where(eq8(tickets.id, id)).limit(1);
  if (!t || t.status !== "open") throw new HttpError(409, "This ticket is already closed.");
  if ((await ticketNotes())[t.id]?.pt) throw new HttpError(409, "This partnership was already accepted.");
  return t;
}
async function partnerYes(id, by) {
  const t = await partnerTicket(id); let role = "", warn = "";
  // Two staff pressing at the same time: only the first one counts.
  if (!(await db.insert(settings).values({ key: `partner_done:${t.id}`, value: by }).onConflictDoNothing().returning()).length) throw new HttpError(409, "This partnership was already accepted.");
  try {
    const p = await partnerBadge(); role = `<@&${p.id}>`;
    const r = await discordSend("PUT", `/guilds/${p.guild}/members/${t.userId}/roles/${p.id}`);
    if (!r.ok) { warn = r.status === 404 ? "They left the server, so they didn't get the role." : "Accepted, but the bot couldn't give the Partner role. In Server Settings, Roles, drag the bot's role above Partner, then give it by hand."; }
  } catch (e) { console.error("partner role", e); warn = "Accepted, but the Partner role couldn't be made. Turn on Manage Roles for the bot, then give the role by hand."; }
  await noteTicket(t.id, { pt: 1, w: 0, v: Date.now() });
  await setSetting(`partner_form:${t.id}`, "");
  await discordSend("POST", `/channels/${t.threadId}/messages`, box90({ title: "You're now a seershop partner", color: GREEN90, parts: [await tx("pt_yes", { member: `<@${t.userId}>`, role: warn ? "**Partner**" : role })] }));
  await discordSend("PATCH", `/channels/${t.threadId}`, { name: threadName("partner", t.userName, "done") }).catch(() => {});
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Partnership #${t.id}`, admin: by, recipient: `@${t.userName} (${t.userId})`, note: "Accepted" });
  return warn;
}
async function partnerNo(id, by) {
  const t = await partnerTicket(id);
  await closeTicket(t.id, by, { say: await tx("pt_no") });
  await setSetting(`partner_form:${t.id}`, "");
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Partnership #${t.id}`, admin: by, recipient: `@${t.userName} (${t.userId})`, note: "Declined" });
}
// ---- the private side: one order at a time
async function todoState() { const s = await getMany(["todo_hold", "ticket_notes"]); return { items: await todoItems(parseJson(s.ticket_notes, {})), holds: parseJson(s.todo_hold, {}) }; }
async function todoOpti(uid) { const p = await staffPeople(); return !(p.set && p.list.some((x) => x.opti) && !p.list.some((x) => x.opti && x.id === uid)); }
// What this staff member should do next: what they already have open, else the first one nobody has.
function todoNext({ items, holds }, uid, opti, after = "") {
  const L = items.filter((x) => TODO_WORK.includes(x.g) && !x.busy && (x.g !== "time" || opti)), free = (x) => { const h = holdOn(holds, x); return !h || h.u === uid; };
  const at = items.findIndex((x) => x.k === after), list = after ? [...L.filter((x) => items.indexOf(x) > at), ...L.filter((x) => items.indexOf(x) < at)] : [...L.filter((x) => holdOn(holds, x)?.u === uid), ...L.filter((x) => holdOn(holds, x)?.u !== uid)];
  return { all: L.filter((x) => x.k !== after), list: list.filter((x) => x.k !== after && free(x)) };
}
async function todoOpen(S, uid, by, after = "") {
  const opti = await todoOpti(uid), { all, list } = todoNext(S, uid, opti, after);
  for (const x of list.slice(0, 6)) if (await todoClaim(x, uid, by, S.holds)) return await todoCard(x, S, uid, opti);
  await todoFree(uid);
  const back = after && S.items.some((x) => x.k === after && TODO_WORK.includes(x.g));
  return box90({ priv: true, title: "All done", color: GREEN90, parts: [all.length ? `${all.length === 1 ? "The last one is" : `The other ${all.length} are`} already open with other staff.` : back ? "There is no other order waiting." : "Nothing is waiting right now."], buttons: back ? [btn90("Back to this one", `td:pick:${after}`)] : [] });
}
async function todoPics(o) {
  const f = flowOf(o) || {};
  if (!o.channelId) return { text: "This order's ticket is closed. The receipt is in its transcript in the Vault." };
  const m = f.lastPic ? await discordGet(`/channels/${o.channelId}/messages/${f.lastPic}`).catch(() => null) : null, A = m?.data?.attachments || [];
  const pics = A.filter((a) => /^image\//.test(a.content_type || "") || /\.(png|jpe?g|webp|gif)$/i.test(a.filename || "")).slice(0, 4).map((a) => a.url);
  return pics.length ? { pics } : { text: A.length ? "The receipt is a file. Open the ticket to check it." : m?.status === 200 ? "The bot can't see pictures, because **Message Content Intent** is off in the Discord Developer Portal. Open the ticket to check the receipt." : "The receipt couldn't be loaded. Open the ticket to check it." };
}
async function todoCard(x, S, uid, opti) {
  const { o, t, g, k } = x, f = flowOf(o) || {}, h = holdOn(S.holds, x), b = (label, act, style = 2) => btn90(label, `td:${act}:${k}`, style);
  const other = h && h.u !== uid ? `**${md(h.n)}** opened this <t:${Math.floor(h.a / 1e3)}:R>.` : "", skip = TODO_WORK.includes(g) && todoNext(S, uid, opti, k).list.length ? [b("Skip", "next")] : [];
  const go = x.ch ? [link90("Open ticket", threadUrl(await shopGuildId(), x.ch))] : [];
  const card = (title, color, parts, buttons) => box90({ priv: true, title, color, parts: [...parts, other], buttons });
  if (g === "receipt") { const p = await todoPics(o); return card("Check this receipt", AMBER90, [[staffInfo(o), ...p.pics ? [{ type: 12, items: p.pics.map((url) => ({ media: { url } })) }] : []], p.text || ""], [b("Mark as paid", "ok", 3), b("Payment not received", "no", 4), ...skip]); }
  if (g === "deliver") return card("Deliver this order", BRAND_COLOR, [staffInfo(o), [f.paidBy ? `**Payment confirmed by:** ${md(f.paidBy)}` : "", await stockNote(o)].filter(Boolean).join("\n")], x.busy ? [] : [b("Deliver order", "dl", 3), ...skip]);
  if (g === "time") return card("Set the session time", BRAND_COLOR, [staffInfo(o), f.paidBy ? `**Payment confirmed by:** ${md(f.paidBy)}` : ""], [b("Set session time", "st", 3), ...skip]);
  if (g === "session") return card("Session booked", BRAND_COLOR, [staffInfo(o), `**Session:** ${md(f.when || "")}${f.len ? `, about ${md(f.len)}` : ""}`], [b("Start session", "ses", 3), b("Change time", "st")]);
  if (g === "progress") return card("Session in progress", AMBER90, [staffInfo(o), "Press **Finish session** when you are done."], x.busy ? [] : [b("Finish session", "fin", 3)]);
  if (g === "pay") return card("Waiting for payment", GREY90, [staffInfo(o), f.due ? `Cancelled automatically <t:${Math.floor(f.due / 1e3)}:R> if it isn't paid.` : ""], [b("Cancel order", "cx", 4), ...go]);
  if (g === "close") return card(o?.status === "cancelled" ? "Order cancelled" : o?.status === "refunded" ? "Order refunded" : "Delivered", GREEN90, [o ? staffInfo(o) : `**Customer:** <@${t.userId}> (@${md(x.name)})\n**Item:** ${md(x.what)}\n**Ticket:** <#${x.ch}>`, "Close the ticket when you are done. The transcript is saved automatically."], [b("Close ticket", "cl", 4), ...go]);
  if (g === "partner" || g === "talk") {
    const F = (await getJsonSetting(`partner_form:${t.id}`, null).catch(() => null))?.f || [["About", md(t.subject || "")]];
    return card("Partnership application", BRAND_COLOR, [[`**Member:** <@${t.userId}> (@${md(x.name)})`, ...F.filter(([, a]) => a).map(([q, a]) => `**${q}:** ${cut(a, 500)}`), `**Ticket:** <#${x.ch}>`].join("\n"), "Agree on the terms in the ticket first, then press **Accept**."], [b("Accept", "ptq", 3), b("Decline", "pnq", 4), ...go, ...g === "partner" ? [b("Still talking", "nr")] : [], ...skip]);
  }
  // A question: their last message, so staff know what it is about before opening it.
  const r = await discordGet(`/channels/${x.ch}/messages?limit=20`).catch(() => null), m = (Array.isArray(r?.data) ? r.data : []).find((y) => !y.author?.bot && (y.type === 0 || y.type === 19));
  const said = m && String(m.author?.id) === t.userId ? m.content ? `**Their last message**\n${md(cut(m.content, 600))}` : m.attachments?.length ? "They sent a file in the ticket." : "" : m ? `${md(m.author?.global_name || m.author?.username || "Staff")} already replied here.` : "";
  return card("Reply to this ticket", BRAND_COLOR, [`**Customer:** <@${t.userId}> (@${md(x.name)})\n**Type:** ${x.what}${t.subject ? `\n**About:** ${md(cut(t.subject, 300))}` : ""}\n**Ticket:** <#${x.ch}>`, said], [...go, b("No reply needed", "nr"), b("Close ticket", "clq", 4), ...skip]);
}
// After a step that finishes something: what happened, how many are left, and the next one.
async function todoDone(uid, k, title, text, { close = "", color = GREEN90 } = {}) {
  const S = await todoState(), { all, list } = todoNext(S, uid, await todoOpti(uid), k);
  return box90({ priv: true, title, color, parts: [`${text}\n${all.length ? `${all.length} left to do.` : "Nothing left to do."}`], buttons: [...list.length ? [btn90(`Next: ${list[0].name}`, `td:next:${k}`, 3)] : [], ...close ? [btn90("Close ticket", `td:cl:${close}`, 4)] : []] });
}
async function editPriv(i, data) {
  const send = (d) => fetch(`${DISCORD_API}/webhooks/${i.application_id}/${i.token}/messages/@original`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(styleMsg({ allowed_mentions: { parse: [] }, components: [], ...d })), signal: AbortSignal.timeout(8e3) }).catch(() => null);
  const r = await send(data);
  // Discord refuses a card when it can't load a picture in it: then the card comes without it.
  if (r?.status === 400 && JSON.stringify(data).includes('"type":12')) await send({ ...data, components: data.components.map((c) => c.type === 17 ? { ...c, components: c.components.map((p) => p.type === 12 ? { type: 10, content: "The receipt picture couldn't be shown. Open the ticket to check it." } : p) } : c) });
}
async function handleTodo(i, context) {
  const id = i.data?.custom_id || "";
  if (!id.startsWith("td:")) return null;
  const [, act, k0] = id.split(":"), user = i.member?.user || i.user, uid = String(user?.id), by = String(user?.global_name || user?.username || "Staff"), k = act === "menu" ? String(i.data.values?.[0] || "") : k0 || "", num = Number(k.slice(1)) || 0;
  const cfg = await ticketSettings();
  if (!isStaffMember(i, cfg.staffRoleId)) return privBox(box90({ priv: true, color: AMBER90, parts: ["Only staff can do this."] }));
  const fresh = !((i.message?.flags || 0) & 64), next = (after = k) => [btn90("Next", `td:next:${after}`, 3)];
  const later = (fn) => {
    const st = requestStore.getStore(); if (st) st.todoQuiet = true;
    context.waitUntil((async () => {
      let msg;
      try { msg = await fn(); }
      catch (e) {
        if (!(e instanceof HttpError)) console.error("to do", act, e);
        msg = e.noStock ? box90({ priv: true, title: "Not enough stock", color: AMBER90, parts: [`${e.message}\n\nAdd stock in the Vault, then press **Try again**. If you already sent it yourself in the ticket, press **I sent it by hand**.`], buttons: [btn90("Try again", `td:dl:${k}`, 3), btn90("I sent it by hand", `td:hand:${k}`, 1), btn90("Skip", `td:next:${k}`)] })
          : box90({ priv: true, color: AMBER90, parts: [e instanceof HttpError ? e.message : "Something went wrong. Please try again."], buttons: next() });
      }
      await editPriv(i, msg);
      if (st) st.todoQuiet = false;
      await todoSync().catch((e) => console.error("to do list", e));
    })());
    return Response.json(fresh ? { type: 5, data: { flags: 64 } } : { type: 6 });
  };
  // Opens one order. When it moved on in the meantime, its next step is shown.
  const open = async () => {
    const S = await todoState(), x = S.items.find((y) => y.k === k) || (k[0] === "o" ? S.items.find((y) => y.o?.id === num) : null);
    if (!x) return await todoDone(uid, k, "Already done", "This one is finished.", { color: GREY90 });
    if (TODO_WORK.includes(x.g) && !x.busy) await todoClaim(x, uid, by, S.holds);
    return await todoCard(x, S, uid, await todoOpti(uid));
  };
  const askFirst = (title, text, yes, go, style = 4) => Response.json({ type: 7, data: styleMsg(box90({ priv: true, title, color: AMBER90, parts: [text], buttons: [btn90(yes, `td:${go}:${k}`, style), btn90("Go back", `td:pick:${k}`)] })) });
  if (act === "start") return later(async () => todoOpen(await todoState(), uid, by));
  if (act === "next") return later(async () => todoOpen(await todoState(), uid, by, k));
  if (act === "menu" || act === "pick") return later(open);
  if (act === "no") return askFirst("Payment not received?", "The customer is asked to check the payment and attach the correct receipt.", "Yes, ask again", "noy");
  if (act === "cx") return askFirst("Cancel this order?", "The order is cancelled and its ticket is closed. The keys on hold are freed, and the customer gets their coupon back.", "Yes, cancel it", "cxy");
  if (act === "clq") return askFirst("Close this ticket?", "The transcript is saved, then this ticket is removed.", "Close ticket", "cl");
  if (act === "ptq") return askFirst("Accept this partnership?", "They get the **Partner** role and a message in their ticket.\nPartners can't post invite links, so staff post the plug.", "Yes, accept", "pty", 3);
  if (act === "pnq") return askFirst("Decline this partnership?", "They get a polite message, and the ticket is closed. The transcript is saved.", "Yes, decline", "pny");
  const who = async () => todoName((k[0] === "o" ? (await orderById(num))?.discordName : (await db.select({ n: tickets.userName }).from(tickets).where(eq8(tickets.id, num)).limit(1))[0]?.n) || "");
  if (act === "ok") return later(async () => { await orderMarkPaid(num, by); return await open(); });
  if (act === "noy") return later(async () => { await orderNotPaid(num, by); return await todoDone(uid, k, "Asked for a new receipt", `${md(await who())} was asked for the correct receipt.`); });
  if (act === "cxy") return later(async () => { await orderCancel(num, by); return await todoDone(uid, k, "Order cancelled", "The ticket was closed and the transcript is saved."); });
  if (act === "dl" || act === "hand") return later(async () => { await orderDeliver(num, by, act === "hand"); const o = await orderById(num); return await todoDone(uid, k, `Delivered to ${md(todoName(o.discordName))}`, act === "hand" ? "The customer got their receipt." : "The key was sent.", { close: o.ticketId && o.channelId ? `t${o.ticketId}` : "" }); });
  if (act === "cl") return later(async () => { await closeTicket(num, by); return await todoDone(uid, k, "Ticket closed", "The transcript is saved in the Vault."); });
  if (act === "pty") return later(async () => { const name = md(await who()), warn = await partnerYes(num, by); return await todoDone(uid, k, `${name} is now a partner`, warn || "They got the Partner role and a message in their ticket."); });
  if (act === "pny") return later(async () => { const name = md(await who()); await partnerNo(num, by); return await todoDone(uid, k, "Partnership declined", `${name} got a polite message, and the ticket is closed.`, { color: GREY90 }); });
  if (act === "nr") return later(async () => { await noteTicket(num, { v: Date.now(), w: 0, next: 0 }); return await todoDone(uid, k, "Taken off the list", "It comes back when the customer writes again."); });
  if (["st", "stok", "ses", "fin"].includes(act)) {
    if (!await todoOpti(uid)) return privBox(box90({ priv: true, color: AMBER90, parts: ["Only the staff who do PC Optimization can do this step."] }));
    if (act === "st") return modal90(`td:stok:${k}`, "Session time", [textIn("Date and time (PH time)", "when", { ph: "December 28, 7:00 PM", max: 80 }), textIn("How long, about", "len", { ph: "2 hours", max: 40, required: false })]);
    if (act === "stok") { const v = modalValues(i.data?.components), when90 = String(v.when || "").trim(); return later(async () => { await orderSession(num, by, when90, String(v.len || "").trim()); return await todoDone(uid, k, "Session booked", `${md(await who())}: ${md(when90)}. The customer was told in their ticket.`); }); }
    if (act === "ses") return later(async () => { await orderStart(num); return await open(); });
    if (act === "fin") return later(async () => { await orderFinish(num, by); const o = await orderById(num); return await todoDone(uid, k, "Session finished", "The customer got their receipt.", { close: o.ticketId && o.channelId ? `t${o.ticketId}` : "" }); });
  }
  return privBox(box90({ priv: true, color: AMBER90, parts: ["This button isn't active anymore."] }));
}

// ============================================================================
// v90: the stock channel
// ============================================================================
async function stockCfg() {
  const s = await getMany(["stock_channel_id", "stock_role_id", "stock_sold", "stock90"]);
  return { ch: isId2(s.stock_channel_id) ? s.stock_channel_id : null, role: isId2(s.stock_role_id) ? s.stock_role_id : null, sold: s.stock_sold !== "0", raw: s.stock90, st: parseJson(s.stock90, {}) };
}
// "Nitro" is shown as one line; everything else shows the product, then each tier.
var nitroLine = (p) => p.tiers.length === 1 && p.category === "Discord";
var shortName = (n) => /^nitro boosts 1 month$/i.test(n) ? "Nitro" : n;
var prodTier = (prod, tier, one) => one ? md(shortName(prod)) : `${md(prod)}, ${md(tier)}`;
function liveBoard(products) {
  const cats = [...new Set(stockCats(products, "").map((p) => p.category))], out = [];
  let room = 3500, dropped = 0;
  for (const c of cats) {
    const parts = [];
    for (const p of stockCats(products, c)) {
      const t = nitroLine(p) ? `${md(shortName(p.product))}: ${liveTier(p.tiers[0]) === "sold out" ? "sold out" : `**${liveTier(p.tiers[0])}**`}` : `**${md(p.product)}**\n${p.tiers.map((x) => `${md(x.tier)}: ${liveTier(x) === "sold out" ? "sold out" : `**${liveTier(x)}**`}`).join("\n")}`;
      if (t.length + 2 > room) { dropped++; continue; }
      room -= t.length + 2; parts.push(t);
    }
    if (parts.length) { out.push(`### ${md(c)}\n${parts.join("\n\n")}`); room -= c.length + 6; }
  }
  if (dropped) out.push(`And ${dropped} more on the website.`);
  return box90({ priv: true, title: "Live stock", parts: out.length ? out : ["Nothing is listed here yet."], buttons: [btn90("Place order", "ord:where", 3)] });
}
var stockSticky = () => tpl91("stock", {}, { date: false, buttons: ["live", "rest", "sold", "bell"].map((k) => ({ k, id: `st:${k}` })) });
// Keeps one message at the very bottom of a channel. slot = the setting that remembers it.
async function keepLast(slot, ch, build, { force = false, quiet = false } = {}) {
  const old = await getJsonSetting(slot, null).catch(() => null);
  if (!ch) { if (old?.id) { await discordSend("DELETE", `/channels/${old.c}/messages/${old.id}`).catch(() => {}); await setSetting(slot, ""); } return false; }
  const body = await build(), hash = createHash3("sha256").update(logoTag + JSON.stringify(body.components).replace(/<t:\d+/g, "<t")).digest("hex").slice(0, 16);
  if (old?.c === ch && old.id) {
    const last = await discordGet(`/channels/${ch}/messages?limit=1`).catch(() => null);
    if (last?.status !== 200 && !force) return false;
    if (String(last?.data?.[0]?.id) === old.id) {
      if (old.hash === hash && !force) return false;
      const e = await discordSend("PATCH", `/channels/${ch}/messages/${old.id}`, body);
      if (e.ok) { await setSetting(slot, JSON.stringify({ ...old, hash })); return true; }
    }
  }
  const n = await discordSend("POST", `/channels/${ch}/messages`, quiet ? { ...body, flags: (body.flags || 0) | 4096 } : body);
  if (!n.ok || !n.data?.id) { if (force) throw new HttpError(502, discordError(n)); return false; }
  await setSetting(slot, JSON.stringify({ c: ch, id: String(n.data.id), hash }));
  if (old?.id) await discordSend("DELETE", `/channels/${old.c}/messages/${old.id}`).catch(() => {});
  return true;
}
// Edits one message in place when its text changes (boost panel, trap channel).
async function keepPost(slot, ch, build, { force = false } = {}) {
  const old = await getJsonSetting(slot, null).catch(() => null);
  if (!ch) { if (old?.id) { await discordSend("DELETE", `/channels/${old.c}/messages/${old.id}`).catch(() => {}); await setSetting(slot, ""); } return false; }
  const body = await build(), hash = createHash3("sha256").update(logoTag + JSON.stringify(body.components).replace(/<t:\d+/g, "<t")).digest("hex").slice(0, 16);
  if (old?.c === ch && old.id) {
    if (old.hash === hash && !force) return false;
    const e = await discordSend("PATCH", `/channels/${ch}/messages/${old.id}`, body);
    if (e.ok) { await setSetting(slot, JSON.stringify({ ...old, hash })); return true; }
    if (e.status !== 404) { if (force) throw new HttpError(502, discordError(e)); return false; }
  }
  const n = await discordSend("POST", `/channels/${ch}/messages`, body);
  if (!n.ok || !n.data?.id) { if (force) throw new HttpError(502, discordError(n)); return false; }
  await setSetting(slot, JSON.stringify({ c: ch, id: String(n.data.id), hash }));
  if (old?.id && old.c !== ch) await discordSend("DELETE", `/channels/${old.c}/messages/${old.id}`).catch(() => {});
  return true;
}
// Restock and sold posts. The log is claimed first, so two runs at the same time can't announce the same sale twice.
async function stockUpdates(force = false) {
  const cfg = await stockCfg();
  if (!cfg.ch) return keepLast("stock_sticky", null);
  const [top] = await db.select({ id: auditLogs.id }).from(auditLogs).orderBy(desc3(auditLogs.id)).limit(1);
  const last = top ? top.id : 0, seen = Number.isInteger(cfg.st.last) ? cfg.st.last : null;
  if (seen !== last) {
    const next = JSON.stringify({ last });
    if (cfg.raw == null) await setSetting("stock90", next);
    else { const got = await db.update(settings).set({ value: next }).where(and4(eq8(settings.key, "stock90"), eq8(settings.value, cfg.raw))).returning({ key: settings.key }); if (!got.length) return false; }
    if (cfg.sold && seen != null && last > seen) {
      const logs = await db.select({ type: auditLogs.type, item: auditLogs.item, qty: auditLogs.qty, price: auditLogs.price }).from(auditLogs).where(and4(gt2(auditLogs.id, seen), lt2(auditLogs.id, last + 1))).orderBy(asc4(auditLogs.id)).limit(200);
      const { products } = await loadProducts(), sold = soldLines(logs, products);
      if (sold.length) {
        const nm = (s) => prodTier(s.prod, s.tier, s.one), ln = (s) => `${s.qty} sold, **${s.left === "sold out" ? "now sold out" : s.left}**`;
        await discordSend("POST", `/channels/${cfg.ch}/messages`, await tpl91("sold", sold.length === 1 ? { product: nm(sold[0]), sold: ln(sold[0]) } : { product: "", sold: sold.slice(0, 15).map((s) => `**${nm(s)}**\n${ln(s)}`).join("\n\n") }));
      }
    }
  }
  return keepLast("stock_sticky", cfg.ch, stockSticky, { force });
}
// rows: [{ cat, prod, tier, added }]. One post for everything that came in together.
async function restockBox(rows, text = "", role = null, preview = false) {
  const { products } = await loadProducts(), groups = new Map();
  let back = false;
  for (const r of rows) {
    const p = products.find((x) => x.category === r.cat && x.product === r.prod), t = p?.tiers.find((x) => x.tier === r.tier);
    if (!t || !(r.added > 0)) continue;
    const now = (t.live?.mode === "auto" ? t.live.n : 0) + (preview ? r.added : 0);
    if (t.live?.mode === "auto" && now - r.added <= 0) back = true;
    if (!groups.has(shortName(p.product))) groups.set(shortName(p.product), []);
    groups.get(shortName(p.product)).push(`**${md(nitroLine(p) ? shortName(p.product) : t.tier)}**${t.price != null ? ` for ${pesoShort(t.price)}` : ""}: **+${r.added} added**${t.live?.mode === "auto" ? `, ${now} left` : ""}`);
  }
  if (!groups.size) return null;
  const names = [...groups.keys()], x = text91("restock", await texts91()).x, word = back ? x.back : x.more;
  return tpl91("restock", { headline: names.length === 1 ? `${word}: ${md(names[0])}` : word, message: md(text) || (back ? x.backmsg : x.moremsg), products: [...groups].map(([n, l]) => (names.length > 1 ? `### ${md(n)}\n` : "") + l.join("\n")).join("\n\n") }, { ping: role ? `<@&${role}>` : "", roles: role ? [role] : [] });
}
async function postRestock(rows, text = "") {
  const cfg = await stockCfg(), old = await getMany(["restock_channel_id", "restock_role_id"]);
  const ch = cfg.ch || (isId2(old.restock_channel_id) ? old.restock_channel_id : null), role = cfg.role || (isId2(old.restock_role_id) ? old.restock_role_id : null);
  if (!ch) return { posted: false, why: "Choose the stock channel in Server setup first." };
  const body = await restockBox(rows, text, role);
  if (!body) return { posted: false, why: "Hidden products aren't announced." };
  const r = await discordSend("POST", `/channels/${ch}/messages`, body);
  if (!r.ok) { console.error("restock post", r.status, JSON.stringify(r.data).slice(0, 300)); return { posted: false, why: discordError(r) }; }
  if (cfg.ch) await keepLast("stock_sticky", cfg.ch, stockSticky).catch(() => {});
  return { posted: true };
}
async function handleRestockMany(req, me) {
  const b = await req.json().catch(() => ({}));
  const rows = (Array.isArray(b.items) ? b.items : []).slice(0, 20), text = str(b.message, "Message", 200, false);
  if (!rows.length) throw new HttpError(400, "Add at least one product.");
  const plan = [];
  for (const r of rows) {
    const cat = str(r.cat, "Category"), prod = str(r.prod, "Product"), tier = str(r.tier, "Tier"), keys = keyList(r.keys);
    if (!keys.length) throw new HttpError(400, `Paste at least one key for ${prod}, ${tier}.`);
    let item = await findItem(cat, prod, tier);
    if (isBundle(item)) item = await findItem(cat, prod, item.bundleOf);
    plan.push({ cat, prod, item, keys });
  }
  const done = [];
  for (const p of plan) {
    const r = await addKeys(p.item.id, p.keys, me);
    if (r.added > 0) await db.insert(auditLogs).values({ type: "RESTOCK", item: itemLabel(p.cat, p.prod, p.item.tier), qty: r.added, admin: me, note: r.duplicates ? `${r.duplicates} duplicate(s) blocked` : "None" });
    done.push({ cat: p.cat, prod: p.prod, tier: p.item.tier, added: r.added, duplicates: r.duplicates });
  }
  const post = b.post === false ? { posted: false } : await postRestock(done, text).catch((e) => ({ posted: false, why: e.message }));
  return json({ ok: true, done, ...post });
}
var visibleItem = (products, item) => { const [c, p, t] = String(item).split(" / "); const x = products.find((y) => y.category === c && y.product === p); return x && x.tiers.some((y) => y.tier === t) ? { p, t, one: nitroLine(x) } : null; };
async function stockHistory(kind) {
  const rows = await db.select({ item: auditLogs.item, qty: auditLogs.qty, createdAt: auditLogs.createdAt }).from(auditLogs).where(kind === "sold" ? salesOnly() : eq8(auditLogs.type, "RESTOCK")).orderBy(desc3(auditLogs.id)).limit(60);
  const { products } = await loadProducts();
  const list = rows.map((r) => ({ ...r, v: visibleItem(products, r.item) })).filter((r) => r.v && !isOpti(r.item)).slice(0, 10);
  const sold = kind === "sold";
  return box90({ priv: true, color: sold ? BRAND_COLOR : GREEN90, title: sold ? "Recently sold" : "Recent restocks", parts: list.length ? [`The last ${list.length}, newest first.`, list.map((r) => `**${prodTier(r.v.p, r.v.t, r.v.one)}**: ${sold ? `${r.qty || 1} sold` : `+${r.qty || 0} added`}, <t:${Math.floor(new Date(r.createdAt).getTime() / 1e3)}:R>`).join("\n")] : [sold ? "Nothing was sold yet." : "Nothing was restocked yet."] });
}
async function toggleRole(guild, uid, roleId, has) {
  const r = await discordSend(has ? "DELETE" : "PUT", `/guilds/${guild}/members/${uid}/roles/${roleId}`);
  if (!r.ok) throw new HttpError(502, r.status === 403 ? "The bot can't change that role yet. Please tell our staff." : "Discord didn't answer. Please try again in a minute.");
}
// st: stock buttons, ord: placing an order, rolebtn: a role button made in the Vault
async function handleStockButtons(i, context) {
  const id = i.data?.custom_id || "";
  if (i.type !== 3 || !/^(st|ord|rolebtn):/.test(id)) return null;
  const [k, act] = id.split(":"), user = i.member?.user;
  const inPriv = !!(i.message && i.message.flags & 64);
  const work = (fn, fresh = false) => {
    context.waitUntil((async () => { let m; try { m = await fn(); } catch (e) { if (!(e instanceof HttpError)) console.error("stock button", id, e); m = box90({ priv: true, color: AMBER90, parts: [e instanceof HttpError ? e.message : "Something went wrong. Please try again."] }); } if (m) await editOriginalData(i, m); })());
    return Response.json(inPriv && !fresh ? { type: 6 } : { type: 5, data: { flags: 64 } });
  };
  if (!user || !i.guild_id) return privBox(box90({ priv: true, parts: ["Please use this inside the server."] }));
  if (k === "rolebtn") return work(async () => { const has = (i.member.roles || []).map(String).includes(act); const list = await getJsonSetting("role_buttons", {}) || {}; if (!list[act]) throw new HttpError(410, "This button isn't active anymore."); await toggleRole(i.guild_id, user.id, act, has); return box90({ priv: true, parts: [has ? `The <@&${act}> role was removed.` : `You now have the <@&${act}> role. Press the button again to remove it.`] }); }, true);
  if (act === "live") return work(async () => liveBoard((await loadProducts()).products));
  if (act === "rest" || act === "sold") return work(() => stockHistory(act));
  if (act === "bell") return work(async () => {
    const { role } = await stockCfg();
    if (!role) throw new HttpError(503, "Notifications aren't set up yet. Please check back later.");
    const has = (i.member.roles || []).map(String).includes(role);
    await toggleRole(i.guild_id, user.id, role, has);
    return box90(has ? { priv: true, title: "Notifications are off", parts: [`The <@&${role}> role was removed.`] } : { priv: true, title: "Notifications are on", parts: [`You now have the <@&${role}> role. We'll notify you for every restock.\n\nPress **Notify** again to turn it off.`] });
  });
  if (act === "where") return work(async () => {
    if (!await checkoutOpen()) throw new HttpError(503, "We're not taking orders right now. Please check back later.");
    return whereBox();
  });
  return null;
}
var whereBox = () => box90({ priv: true, title: "Place an order", parts: ["Where do you want to order?"], buttons: [btn90("Order on Discord", "cart:open", 3), link90("Order on website", `${siteUrl()}/shop`)] });

// ============================================================================
// v90: ordering on Discord, one step after another
// ============================================================================
async function openOrderOf(uid, opti) {
  const rows = await db.select().from(shopOrders).where(and4(eq8(shopOrders.discordUserId, String(uid)), eq8(shopOrders.status, "open"), isNotNull(shopOrders.flow))).orderBy(desc3(shopOrders.id)).limit(10);
  return rows.find((o) => ["new", "pay"].includes(flowOf(o)?.stage) && optiOrder(o) === opti) || null;
}
var haveOrder = (o, guildId) => box90({ priv: true, title: "You already have an order", color: AMBER90, parts: [`Order \`${o.ref}\` isn't paid yet. Please finish it in your ticket first, or ask staff there to cancel it.`], buttons: o.channelId ? [link90("View ticket", threadUrl(guildId, o.channelId))] : [] });
var myCodes = (uid) => db.select().from(discountCodes).where(and4(eq8(discountCodes.userId, String(uid)), eq8(discountCodes.active, true))).orderBy(desc3(discountCodes.id)).limit(40).then((r) => r.filter((c) => !codeProblem(c)).slice(0, 20));
var select90 = (custom_id, placeholder, options, disabled) => ({ type: 1, components: [{ type: 3, custom_id, placeholder: cut(placeholder, 150), disabled: disabled || !options.length, options: options.length ? options.slice(0, 25) : [{ label: "Nothing here yet", value: "-" }] }] });
var couponSelect = (id, label, c, codes, on) => select90(id, label, [
  { label: "No coupon", value: "-", default: on && !c.code && !!c.cpSet },
  ...codes.map((x) => ({ label: cut(x.code, 100), value: x.code, description: cut(codeLabel(x), 100), default: c.code.toUpperCase() === x.code })),
  ...c.code && !codes.some((x) => x.code === c.code.toUpperCase()) ? [{ label: cut(c.code.toUpperCase(), 100), value: cut(c.code.toUpperCase(), 100), default: true }] : [],
  { label: "Type another code", value: "+" }
], !on);
// What is being ordered: the items already added, plus the one chosen in the steps right now.
function cartItems(c, t, p) {
  const out = c.items.map((x) => ({ ...x }));
  if (p && t && canBuy(t)) { const same = out.find((x) => x.category === p.category && x.product === p.product && x.tier === t.tier); if (same) same.qty += c.qty || 1; else out.push({ category: p.category, product: p.product, tier: t.tier, qty: c.qty || 1 }); }
  return out;
}
var cartShown = async () => (await shopProducts()).map((p) => ({ ...p, tiers: p.tiers.filter((t) => t.price != null) })).filter((p) => p.tiers.length);
async function cartPick(c) {
  const all = await cartShown(), list = all.filter((p) => p.category === c.cat), p = list.find((x) => x.id === c.pid) || null;
  return { all, list, p, t: p && p.tiers.find((x) => x.tier === c.tier) || null };
}
async function cartPanel(c, member, note = "") {
  const { all, list, p, t } = await cartPick(c);
  if (c.cat && !list.length) c.cat = "";
  if (!p) { c.pid = 0; c.tier = ""; }
  if (!t) c.tier = "";
  const cats = [...new Set(all.map((x) => x.category))].slice(0, 25), ok = !!t && canBuy(t);
  const items = cartItems(c, t, p), codes = await myCodes(member.id);
  let q = null, problem = "";
  if (items.length) {
    try { q = await buildQuote(items, cleanCodeText(c.code), member); } catch (e) { if (!(e instanceof HttpError)) throw e; problem = e.message; }
    if (q && q.code?.userId && q.code.userId !== member.id) { problem = `The code ${q.code.code} belongs to another account.`; c.code = ""; q = await buildQuote(items, null, member); }
    else if (q && q.codeError) { problem = q.codeError; c.code = ""; }
  }
  const any = items.length > 0, st = (x) => canBuy(x) ? x.stock != null && x.showStock !== false ? `${Math.floor(x.stock / (x.size || 1))} left` : "Available" : "Sold out";
  const inner = [{ type: 10, content: `## Order on Discord${note ? `\n**${note}**` : ""}` },
    select90("cart:cat", "1. Category", cats.map((x) => ({ label: cut(x, 100), value: cut(x, 100), default: x === c.cat }))),
    select90("cart:prod", c.cat ? "2. Product" : "2. Product (choose a category first)", list.map((x) => ({ label: cut(x.product + (x.tiers.some(canBuy) ? "" : " (sold out)"), 100), value: String(x.id), default: x.id === c.pid })), !c.cat),
    select90("cart:tier", p ? "3. Tier" : "3. Tier (choose a product first)", (p ? p.tiers : []).map((x) => ({ label: cut(x.tier, 100), value: cut(x.tier, 100), description: `${pesoShort(x.price)}, ${st(x).toLowerCase()}`, default: x.tier === c.tier })), !p),
    select90("cart:pay", "4. Payment", PAY_WITH.map((x) => ({ label: x, value: x, default: x === c.pay })), !any),
    couponSelect("cart:coupon", "5. Coupon (one per order)", c, codes, any)
  ];
  if (t && !ok) { const { ch } = await stockCfg(); inner.push({ type: 10, content: `**Sold out right now.** Choose something else${ch ? `, or press **Notify** in <#${ch}> to hear about the next restock` : ""}.` }); }
  if (any) {
    inner.push(divider());
    const lines = q ? q.lines : items;
    inner.push({ type: 10, content: `**Your order**\n${lines.map((l) => `${l.qty} \xD7 **${md(l.product)}**, ${md(l.tier)}${l.line != null ? `: ${peso(l.line)}` : ""}`).join("\n")}${c.note ? `\n\n**Note:** ${md(c.note)}` : ""}${q ? `\n\n${q.discount ? `Subtotal: ${peso(q.subtotal)}\nCoupon \`${q.code.code}\`: \u2212${peso(q.discount)}\n` : ""}**Total: ${peso(q.total)}**` : ""}${problem ? `\n\n**${problem}**` : ""}` });
    if (c.items.length) inner.push(select90("cart:del", "Remove an item", c.items.map((l, k) => ({ label: cut(`${l.qty} \xD7 ${l.product}, ${l.tier}`, 100), value: String(k) }))));
  }
  const tosCh = await getSetting("verify_channel_id");
  inner.push({ type: 10, content: `-# By confirming, you accept our Terms of Service${isId2(tosCh) ? ` in <#${tosCh}>` : ""}.` });
  return { flags: COMPONENTS_V2, allowed_mentions: { parse: [] }, components: [{ type: 17, keep: true, ...accent("#6fd3ff"), components: inner }, { type: 1, components: [
    btn90("Confirm order", "cart:go", 3, !(q && c.pay)),
    btn90(ok ? `Quantity: ${c.qty || 1}` : "Quantity", "cart:add", 2, !ok),
    btn90("Add another item", "cart:more", 2, !ok || items.length >= CART_MAX),
    btn90(c.note ? "Change note" : "Add a note", "cart:note", 2, !any),
    btn90("Back", "ord:where")
  ] }] };
}
var cartNote = (title, text, buttons = []) => box90({ priv: true, title, parts: [text], buttons });
async function handleCartInteraction(i, context) {
  const id = i.data?.custom_id || "";
  if (!id.startsWith("cart:")) return null;
  const user = i.member?.user, act = id.split(":")[1];
  if (!user || !i.guild_id) return Response.json({ type: 4, data: { flags: 64, content: "Please use this inside the server." } });
  const uid = String(user.id), member = { id: uid, username: String(user.username), roles: (i.member.roles || []).map(String), boosting: !!i.member.premium_since };
  const pick = String(i.data?.values?.[0] || "");
  // Forms have to open at once, so nothing slow is looked up first.
  if (i.type === 3 && act === "add") return modal90("cart:qty", "How many?", [textIn("Quantity", "qty", { value: "1", max: 2, min: 1 })]);
  if (i.type === 3 && (act === "code" || act === "coupon" && pick === "+")) return modal90("cart:codeok", "Add a coupon", [textIn("Discount code", "code", { hint: "One coupon per order.", max: 40, required: false })]);
  if (i.type === 3 && act === "note") return modal90("cart:noteok", "Add a note", [textIn("Note for staff", "note", { long: true, max: 300, required: false })]);
  if (i.type === 3 && act === "cat" && pick === OPTI_CATEGORY) return bookingForm(i);
  const vals = modalValues(i.data?.components);
  context.waitUntil((async () => {
    try {
      if (act === "x") { await cartDrop(uid); return await editOriginalData(i, cartNote("Order cancelled", "Nothing was ordered.")); }
      const settings2 = await getCheckoutSettings();
      if (!settings2.enabled) return await editOriginalData(i, cartNote("Orders are paused", "We're not taking orders right now. Please check back later."));
      await assertNotBlocked(member);
      const open = await openOrderOf(uid, false);
      if (open) return await editOriginalData(i, haveOrder(open, i.guild_id));
      const c = { qty: 1, pay: "", note: "", ...await cartGet(uid) };
      let note = "";
      if (act === "cat") { c.cat = pick; c.pid = 0; c.tier = ""; c.qty = 1; }
      else if (act === "prod") { c.pid = Number(pick) || 0; c.qty = 1; const { p } = await cartPick(c); c.tier = p && p.tiers.length === 1 ? p.tiers[0].tier : ""; }
      else if (act === "tier") { c.tier = pick; c.qty = 1; }
      else if (act === "pay") c.pay = PAY_WITH.includes(pick) ? pick : "";
      else if (act === "coupon") { c.code = pick === "-" ? "" : pick.slice(0, 40); c.cpSet = true; }
      else if (act === "p") { const p = (await cartShown()).find((x) => x.id === Number(id.split(":")[2])); if (p && p.category !== OPTI_CATEGORY) { c.cat = p.category; c.pid = p.id; c.tier = p.tiers.length === 1 ? p.tiers[0].tier : ""; c.qty = 1; } else if (!p) note = "That product isn't available anymore."; }
      else if (act === "del") c.items.splice(Number(pick) || 0, 1);
      else if (act === "codeok") { c.code = String(vals.code || "").trim().slice(0, 40); c.cpSet = true; }
      else if (act === "noteok") c.note = String(vals.note || "").trim().slice(0, 300);
      else if (act === "qty") {
        const n = Number(String(vals.qty || "").trim()), { p, t } = await cartPick(c);
        if (!t || !canBuy(t)) note = "That tier just sold out. Please choose another.";
        else if (!Number.isInteger(n) || n < 1 || n > MAX_QTY) note = `Enter a quantity from 1 to ${MAX_QTY}.`;
        else try { await priceCart(cartItems({ ...c, qty: n }, t, p)); c.qty = n; } catch (e) { if (!(e instanceof HttpError)) throw e; note = e.message; }
      } else if (act === "more") {
        const { p, t } = await cartPick(c), next = cartItems(c, t, p);
        try { await priceCart(next); c.items = next; c.pid = 0; c.tier = ""; c.qty = 1; note = "Added. Choose the next item."; } catch (e) { if (!(e instanceof HttpError)) throw e; note = e.message; }
      } else if (act === "go") {
        const { p, t } = await cartPick(c), items = cartItems(c, t, p);
        if (!items.length) note = "Your order is empty.";
        else if (!c.pay) note = "Choose how you will pay first.";
        else {
          // The cart is taken first, so a double click can't order twice. It comes back if something goes wrong.
          if (!(await db.delete(settings).where(eq8(settings.key, `cart:${uid}`)).returning({ key: settings.key })).length) return;
          try {
            const r = await placeOrder({ items, codeText: cleanCodeText(c.code), note: c.note, payment: c.pay, member, guildId: String(i.guild_id), ipHash: await orderLimit(uid), settings: settings2, source: "discord", hereId: i.channel_id ? String(i.channel_id) : null });
            return await editOriginalData(i, placedBox(r));
          } catch (e) { if (!(e instanceof HttpError)) console.error("discord order", e); note = e instanceof HttpError ? e.message : "Something went wrong. Please try again."; }
        }
      }
      const panel = await cartPanel(c, member, note);
      await cartSave(uid, c);
      await editOriginalData(i, panel);
    } catch (e) {
      if (!(e instanceof HttpError)) console.error("cart", e);
      await editOriginalData(i, cartNote("Couldn't continue", e instanceof HttpError ? e.message : "Something went wrong. Please try again."));
    }
  })());
  // From a private message the panel replaces it; from a public post it opens as a new private message.
  return Response.json(i.message && !(i.message.flags & 64) ? { type: 5, data: { flags: 64 } } : { type: 6 });
}
var placedBox = (r) => box90({ priv: true, color: GREEN90, title: "Order placed", parts: [`Your ticket is open: <#${r.channelId}>${r.dm ? "\n\nWe also sent your order details to your DMs." : ""}`], buttons: [link90("View ticket", r.ticketUrl)] });
async function orderLimit(uid) {
  const ipHash = createHash("sha256").update("checkout:discord:" + uid).digest("hex");
  const [{ n }] = await db.select({ n: sql2`count(*)`.mapWith(Number) }).from(shopOrders).where(and2(eq4(shopOrders.ipHash, ipHash), gt(shopOrders.createdAt, new Date(Date.now() - 15 * 6e4))));
  if (n >= ORDERS_PER_IP) throw new HttpError(429, "You've placed several orders in a few minutes. Please continue in your open ticket.");
  return ipHash;
}

// ============================================================================
// v90: PC Optimization booking: the form, a private summary, then the ticket
// ============================================================================
async function bookingForm() {
  if (!await formOn("opti")) return privBox(box90({ priv: true, title: "Bookings are paused", color: AMBER90, parts: ["We're not taking PC Optimization bookings right now. Please check back later."] }));
  return Response.json({ type: 9, data: { custom_id: "bk:form", title: "Book a PC Optimization", components: formFields(await ticketForm("opti")) } });
}
async function bookingPanel(c, member, note = "") {
  const pack = OPTI_PACKAGES.find((x) => x.tier === c.pack), codes = (await myCodes(member.id)).filter((x) => x.source !== "boost");
  let q = null, problem = "";
  if (pack) {
    const items = [{ category: OPTI_CATEGORY, product: pack.product, tier: pack.tier, qty: 1 }];
    q = await buildQuote(items, cleanCodeText(c.code), member);
    if (q.code?.userId && q.code.userId !== member.id) { problem = `The code ${q.code.code} belongs to another account.`; c.code = ""; q = await buildQuote(items, null, member); }
    else if (q.codeError) { problem = q.codeError; c.code = ""; }
  }
  const inner = [{ type: 10, content: `## Book a PC Optimization${note ? `\n**${note}**` : ""}` },
    select90("bk:pack", "1. Package", OPTI_PACKAGES.map((x) => ({ label: `${x.tier}, ${pesoShort(x.price)}`, value: x.tier, description: cut(x.summary, 100), default: x.tier === c.pack }))),
    select90("bk:pay", "2. Payment", PAY_WITH.map((x) => ({ label: x, value: x, default: x === c.pay })), !pack),
    couponSelect("bk:coupon", "3. Coupon (one per order)", c, codes, !!pack)
  ];
  if (pack) inner.push({ type: 10, content: `**Your answers**\n${answersText([["Package", `${pack.tier}, ${pack.summary}`], ...c.answers])}` });
  if (q) inner.push(divider(), { type: 10, content: `${q.discount ? `Subtotal: ${peso(q.subtotal)}\nCoupon \`${q.code.code}\`: \u2212${peso(q.discount)}\n` : ""}**Total: ${peso(q.total)}**${problem ? `\n\n**${problem}**` : ""}` });
  inner.push(divider(), { type: 10, content: `-# We set your session time in the ticket after payment. PC Optimization is always a separate order. By confirming, you accept our Terms of Service.` });
  return { flags: COMPONENTS_V2, allowed_mentions: { parse: [] }, components: [{ type: 17, keep: true, ...accent("#6fd3ff"), components: inner }, { type: 1, components: [btn90("Confirm booking", "bk:go", 3, !(q && c.pay)), btn90("Change my answers", "bk:edit")] }] };
}
async function handleBooking(i, context) {
  const id = i.data?.custom_id || "";
  if (!id.startsWith("bk:") && !id.startsWith("tk:open:opti")) return null;
  const user = i.member?.user, act = id.startsWith("tk:") ? "open" : id.split(":")[1];
  if (!user || !i.guild_id) return privBox(box90({ priv: true, parts: ["Please use this inside the server."] }));
  const uid = String(user.id), member = { id: uid, username: String(user.username), roles: (i.member.roles || []).map(String), boosting: !!i.member.premium_since }, pick = String(i.data?.values?.[0] || "");
  if (i.type === 3 && (act === "open" || act === "edit")) return bookingForm();
  if (i.type === 3 && act === "coupon" && pick === "+") return modal90("bk:codeok", "Add a coupon", [textIn("Discount code", "code", { hint: "One coupon per order.", max: 40, required: false })]);
  const vals = modalValues(i.data?.components), slot = `cart:bk${uid}`;
  context.waitUntil((async () => {
    try {
      const settings2 = await getCheckoutSettings();
      if (!settings2.enabled) return await editOriginalData(i, cartNote("Orders are paused", "We're not taking orders right now. Please check back later."));
      await assertNotBlocked(member);
      const open = await openOrderOf(uid, true);
      if (open) return await editOriginalData(i, haveOrder(open, i.guild_id));
      const old = await getJsonSetting(slot, null), c = { pack: "", pay: "", code: "", answers: [], ...old && Date.now() - (old.at || 0) < CART_MS ? old : {} };
      let note = "";
      if (act === "form") { const f = await ticketForm("opti"), a = formAnswers(f, vals); c.answers = a.filter((x) => x.id !== "package").map((x) => [x.q, x.a]); const pk = a.find((x) => x.id === "package"); if (pk) c.pack = packOf(pk.a)?.tier || c.pack; }
      else if (act === "pack") c.pack = pick;
      else if (act === "pay") c.pay = PAY_WITH.includes(pick) ? pick : "";
      else if (act === "coupon") { c.code = pick === "-" ? "" : pick.slice(0, 40); c.cpSet = true; }
      else if (act === "codeok") { c.code = String(vals.code || "").trim().slice(0, 40); c.cpSet = true; }
      else if (act === "go") {
        const pack = OPTI_PACKAGES.find((x) => x.tier === c.pack);
        if (!pack || !c.pay) note = "Choose your package and how you will pay first.";
        else if (c.price !== pack.price) note = `The ${pack.tier} package has a new price. Check the total, then press Confirm booking again.`;
        else {
          if (!(await db.delete(settings).where(eq8(settings.key, slot)).returning({ key: settings.key })).length) return;
          try {
            const r = await placeOrder({ items: [{ category: OPTI_CATEGORY, product: pack.product, tier: pack.tier, qty: 1 }], codeText: cleanCodeText(c.code), note: "", payment: c.pay, member, guildId: String(i.guild_id), ipHash: await orderLimit(uid), settings: settings2, source: "discord", hereId: i.channel_id ? String(i.channel_id) : null, answers: c.answers });
            return await editOriginalData(i, { ...placedBox(r) });
          } catch (e) { if (!(e instanceof HttpError)) console.error("booking", e); note = e instanceof HttpError ? e.message : "Something went wrong. Please try again."; }
        }
      }
      const panel = await bookingPanel(c, member, note);
      await setSetting(slot, JSON.stringify({ ...c, price: OPTI_PACKAGES.find((x) => x.tier === c.pack)?.price || 0, at: Date.now() }));
      await editOriginalData(i, panel);
    } catch (e) { if (!(e instanceof HttpError)) console.error("booking", e); await editOriginalData(i, cartNote("Couldn't continue", e instanceof HttpError ? e.message : "Something went wrong. Please try again.")); }
  })());
  return Response.json(i.message && !(i.message.flags & 64) ? { type: 5, data: { flags: 64 } } : { type: 6 });
}

// ============================================================================
// Your staff list: who is mentioned for orders and tickets, and who members can't mention.
// ============================================================================
async function staffPeople() {
  const s = await getMany(["staff_people", "checkout_staff_role_id"]);
  const list = (parseJson(s.staff_people, []) || []).filter((p) => p && isId2(p.id)).map((p) => ({ id: String(p.id), name: String(p.name || "Staff"), prod: !!p.prod, opti: !!p.opti }));
  return { set: list.length > 0, list, role: isId2(s.checkout_staff_role_id) ? s.checkout_staff_role_id : null };
}
// Who is mentioned for a new order, receipt or ticket: everyone for that service, also when they're away.
async function staffPing(kind) {
  const p = await staffPeople();
  if (kind === "none") return { text: "", users: [], roles: [] };
  if (!p.set) return p.role ? { text: `<@&${p.role}>`, users: [], roles: [p.role] } : { text: "", users: [], roles: [] };
  let L = p.list.filter((x) => kind === "opti" ? x.opti : kind === "prod" ? x.prod : true);
  if (!L.length) L = p.list;
  const ids = L.map((x) => x.id);
  return { text: ids.map((x) => `<@${x}>`).join(" "), users: ids, roles: [] };
}
// v97: every ticket mentions all staff. Forms saved with only some of them are changed once.
async function allStaffPinged() {
  if (await getSetting("mig_ping97")) return;
  const all = parseJson(await getSetting("ticket_forms"), null);
  if (all) { for (const f of Object.values(all)) if (f && ["prod", "opti"].includes(f.ping)) f.ping = "all"; await setSetting("ticket_forms", JSON.stringify(all)); }
  await setSetting("mig_ping97", "1");
}
// v96: there is no staff status channel anymore. The bot takes down its own post and the staff-buttons thread once.
async function dropStatusChannel() {
  if (await getSetting("mig_status96")) return;
  for (const slot of ["status_msg", "avail_msg"]) await keepPost(slot, null);
  const t = await getJsonSetting("staff_thread", null).catch(() => null);
  if (isId2(t?.id)) await discordSend("DELETE", `/channels/${t.id}`).catch(() => {});
  await setSetting("staff_thread", ""); await setSetting("staff_status_channel_id", ""); await setSetting("mig_status96", "1");
}
// v107: staff status is gone everywhere. The bot takes down what is left of it once.
// Once: an FAQ saved in the Vault still had the old answer about three packages.
async function optiFaq110() {
  if (await getSetting("mig_opti110")) return;
  const c = await getJsonSetting("site_content", null).catch(() => null); let n = 0;
  for (const f of Array.isArray(c?.faq) ? c.faq : []) if (/^All three include full Windows and GPU optimization\./.test(String(f.a || "").trim())) { f.a = OPTI_FAQ; n++; }
  if (n) await setSetting("site_content", JSON.stringify(c));
  await setSetting("mig_opti110", "1");
}
var OPTI_FAQ = "Basic (\u20B1800) is manual system optimization and application installation on the Windows you have now, with 3 days of seertweaks. The other three start with a reformat to Playbook OS or a custom OS: Regular (\u20B11,000) adds 50+ Windows tweaks and 20+ BIOS tweaks, Advanced (\u20B11,200) adds Windows and BIOS optimization, and Premium (\u20B11,500) adds full system optimization and 7 days of seertweaks.";
async function dropStaffStatus() {
  if (await getSetting("mig_status107")) return;
  await keepPost("staff_panel", null);
  const { orders } = await staffChannels(), r = orders ? await discordGet(`/channels/${orders}/messages?limit=100`).catch(() => null) : { status: 404 };
  if (!r || r.status === 429 || r.status >= 500) return;
  for (const m of (Array.isArray(r.data) ? r.data : []).filter((m) => m.author?.bot && JSON.stringify(m.components || []).includes('"av:')).slice(0, 10)) await discordSend("DELETE", `/channels/${orders}/messages/${m.id}`).catch(() => {});
  const all = await getJsonSetting("panel_texts", {}).catch(() => ({})) || {};
  for (const k of ["avail", "helpline", "call", "called", "wait", "mention", "away"]) delete all[k];
  await setSetting("panel_texts", JSON.stringify(all));
  await db.delete(settings).where(inArray(settings.key, ["staff_avail", "staff_names", "mention_dm", "chat_seen"]));
  await setSetting("mig_status107", "1");
}
async function handleStaffStatus(req, me) {
  if (req.method === "POST") {
    const b = await req.json().catch(() => ({}));
    if (Array.isArray(b.people)) {
      const guild = await shopGuildId(), out = [];
      for (const p of b.people.slice(0, 10)) {
        const m = await resolveCustomer(String(p.id || p.who || ""), guild);
        if (!p.prod && !p.opti) throw new HttpError(400, `Choose what ${m.display} handles.`);
        if (!out.some((x) => x.id === m.id)) out.push({ id: m.id, name: str(p.name || m.display, "Name", 40), prod: !!p.prod, opti: !!p.opti });
      }
      await setSetting("staff_people", JSON.stringify(out));
      await db.insert(auditLogs).values({ type: "CATALOG", item: "Staff list", admin: me, note: `${out.length} staff` });
    }
    if (Array.isArray(b.people)) await mentionRule().catch((e) => console.error("mention rule", e));
  }
  const p = await staffPeople(), ch = await getSetting("staff_orders_channel_id");
  return json({ ok: true, people: p.list, ordersChannelId: ch || null });
}

// ============================================================================
// v90: server boosts. Every boost has its own 30 days, which never restart early.
// ============================================================================
// boost90 = { last, total, drop, scan, m: { userId: { since, off, slots: [{ i, at, next, k, off, hold }], paused: [codes], told } } }
async function boost90() { const s = await getJsonSetting("boost90", null).catch(() => null); return { last: null, total: null, drop: 0, scan: 0, m: {}, ...s || {} }; }
var saveBoost90 = (st) => setSetting("boost90", JSON.stringify(st));
var onSlots = (u) => (u?.slots || []).filter((s) => !s.off);
var openCount = (u, now = Date.now()) => u && !u.off ? onSlots(u).reduce((a, s) => a + (now >= s.next ? 1 + Math.floor((now - s.next) / BOOST_PERIOD) : 0), 0) : 0;
var nextOpen = (u, now = Date.now()) => { const n = onSlots(u).map((s) => now >= s.next ? s.next + BOOST_PERIOD * (1 + Math.floor((now - s.next) / BOOST_PERIOD)) : s.next); return n.length ? Math.min(...n) : null; };
var boostSum = (st) => Object.values(st.m).filter((u) => !u.off).reduce((a, u) => a + onSlots(u).length, 0);
// Members who boosted before v90 keep the days they already have.
async function boostMember(st, uid, sinceIso, oldLog) {
  if (st.m[uid]) return st.m[uid];
  const S = Date.parse(sinceIso), rows = await boostRows(uid);
  let ev = ((oldLog?.users || {})[uid] || []).map(([mid, n]) => [snowflakeMs(mid), Math.max(1, Number(n) || 1)]).filter(([at]) => at >= S - 6e5).sort((a, b) => a[0] - b[0]);
  if (!ev.length) ev = [[S, 1]];
  const older = rows.filter((r) => !r.sourceKey.startsWith(S + ":")).map((r) => new Date(r.createdAt).getTime()), gate = older.length ? Math.max(...older) + BOOST_PERIOD : 0, keys = new Set(rows.map((r) => r.sourceKey)), slots = [];
  ev.forEach(([at, n], ei) => { for (let u = 0; u < n; u++) { let k = 0; while (k < 120 && (keys.has(`${S}:${at}:${u}:${k}`) || ei === 0 && u === 0 && keys.has(`${S}:${k}`))) k++; slots.push({ i: `${at}.${u}`, at, next: Math.max(at + k * BOOST_PERIOD, gate), k: 0 }); } });
  return st.m[uid] = { since: S, slots, paused: [], told: Number((oldLog?.told || {})[uid]) || 0 };
}
async function askBoost(uid, text, act) {
  const { orders } = await staffChannels(), ch = orders;
  if (!ch) return false;
  const who = await staffPing("all");
  const r = await discordSend("POST", `/channels/${ch}/messages`, box90({ ping: who.text, users: who.users, roles: who.roles, title: "Check this boost", color: PINK90, parts: [`**Member:** <@${uid}>`, text, "Open **Server Settings, Server Boost Status** to see how many boosts they have now."], buttons: [btn90("Approve", `bo:ok:${act}`, 3), btn90("Reject", `bo:no:${act}`, 4)] }));
  return r.ok;
}
var offText = async () => { const c = await rewardSettings("boost"); return `${c.kind === "amount" ? pesoShort(Number(c.value)) : `${Number(c.value)}%`} off${c.kind !== "amount" && Number(c.cap) > 0 ? ` up to ${pesoShort(Number(c.cap))}` : ""}`; };
async function boostGuild() { const g = await discordGet(`/guilds/${await shopGuildId()}`).catch(() => null); return g?.status === 200 && Number.isFinite(Number(g.data?.premium_subscription_count ?? NaN)) ? { n: Number(g.data.premium_subscription_count), tier: Number(g.data.premium_tier) || 0 } : null; }
async function boostVars(g) {
  const cfg = await rewardSettings("boost"), role = await boosterRole().catch(() => null), n = g ? g.n : 0;
  return { reward: await offText(), role: role ? `<@&${role}>` : "", ...g ? { boosts: `${n} boost${n === 1 ? "" : "s"}`, level: n >= 14 ? "Level 3" : n >= 7 ? "Level 2" : n >= 2 ? "Level 1" : "No level yet", next_level: n >= 14 ? "The highest level" : `${(n >= 7 ? 14 : n >= 2 ? 7 : 2) - n} more for Level ${n >= 7 ? 3 : n >= 2 ? 2 : 1}` } : {}, rules: [cfg.noOpti ? "Not for PC Optimization." : "", Number(cfg.min) > 0 ? `For orders of ${pesoShort(Number(cfg.min))} or more.` : ""].filter(Boolean).join(" ") };
}
async function boostPanelBox(g) { return tpl91("boost", await boostVars(g), { date: false, buttons: ["claim", "status", "how"].map((k) => ({ k, id: `boost:${k}` })) }); }
var boosterCache = { at: 0, id: null };
async function boosterRole() {
  if (Date.now() - boosterCache.at < 6e5) return boosterCache.id;
  const r = await discordGet(`/guilds/${await shopGuildId()}/roles`);
  if (r.status === 200) boosterCache = { at: Date.now(), id: r.data.find((x) => x.tags && "premium_subscriber" in x.tags)?.id || null };
  return boosterCache.id;
}
async function memberNow(uid) { const r = await discordGet(`/guilds/${await shopGuildId()}/members/${uid}`).catch(() => null); return r?.status === 200 ? r.data : null; }
async function pauseBoostCodes(u, uid, off) {
  if (off) {
    const rows = await db.update(discountCodes).set({ active: false }).where(and4(eq8(discountCodes.userId, uid), eq8(discountCodes.source, "boost"), eq8(discountCodes.active, true), eq8(discountCodes.uses, 0))).returning({ code: discountCodes.code });
    u.paused = rows.map((r) => r.code);
  } else if (u.paused?.length) { await db.update(discountCodes).set({ active: true }).where(inArray(discountCodes.code, u.paused)); u.paused = []; }
}
async function boostOff(st, uid) { const u = st.m[uid]; if (!u || u.off) return 0; const n = onSlots(u).length; u.off = true; u.slots.forEach((s) => s.off = true); await pauseBoostCodes(u, uid, true); return n; }
// n more boosts from this member: boosts they removed before come back with their old timer, the rest are new.
async function boostAdd(st, uid, since, n, at, mid) {
  const u = st.m[uid] ||= { since, slots: [], paused: [] };
  const was = u.off || !u.slots.length;
  if (u.off) { u.off = false; await pauseBoostCodes(u, uid, false); }
  let left = n;
  for (const s of u.slots) if (left && s.off) { delete s.off; delete s.hold; s.next = Math.max(s.next, at); left--; }
  if (!left) return;
  // Someone who still boosts adds a boost after one was removed from the server: it may be the same boost again.
  const latest = Math.max(0, ...onSlots(u).map((s) => s.at));
  if (!was && st.drop && st.drop > latest) {
    const h = { i: `${mid}`, n: left, at }; (u.wait ||= []).push(h);
    if (await askBoost(uid, `Added ${left} boost${left === 1 ? "" : "s"} after one was removed from the server. Is it a **new** boost?\n\n**Approve** gives a code for it. **Reject** gives none.`, `${uid}:${h.i}`)) return;
    u.wait.pop();
  }
  for (let k = 0; k < left; k++) u.slots.push({ i: `${mid}.${k}`, at, next: at, k: 0 });
}
async function boostClaim(i) {
  const user = i.member?.user || i.user, uid = String(user?.id || "");
  const done = (o) => editOriginalData(i, box90({ priv: true, color: PINK90, ...o }));
  const cfg = await rewardSettings("boost");
  if (!cfg.on) return done({ parts: [await tx("bc_off")] });
  const m = i.member?.premium_since !== undefined && i.member ? i.member : await memberNow(uid);
  if (!m?.premium_since) return done({ title: "You're not boosting yet", parts: ["Boost the server first, then press **Claim my reward** again.\n\nJust boosted? Give it a minute, then try again."] });
  const st = await boost90(), old = await boostLog();
  // A boost the bot hasn't read yet is read now, so nobody has to wait for the next check.
  if (!st.m[uid]) await boostMember(st, uid, m.premium_since, old);
  const u = st.m[uid];
  if (u.off) await boostAdd(st, uid, Date.parse(m.premium_since), 1, Date.now(), `r${Date.now()}`);
  const g = await boostGuild(), short = g ? boostSum(st) - g.n : 0;
  let slots = onSlots(u).filter((s) => s.next <= Date.now()), held = 0;
  // Discord counts fewer boosts than we do: this member may have removed one of theirs.
  if (short > 0 && onSlots(u).length > 1) { const keep = Math.max(1, onSlots(u).length - short), sure = slots.filter((s) => s.ok), rest = slots.filter((s) => !s.ok); const allowed = [...sure, ...rest].slice(0, Math.max(keep, sure.length)); const out = slots.filter((s) => !allowed.includes(s)); for (const s of out) { if (!s.hold && await askBoost(uid, `Has ${onSlots(u).length} boosts in our records, but the server lost ${short}. Do they **still have** this boost?\n\n**Approve** gives the code for it. **Reject** removes it from our records.`, `${uid}:${s.i}`)) s.hold = Date.now(); held++; } slots = allowed; }
  const got = [], was = parseJson(await getSetting("boost_before"), null), { until = 0, ...before } = was || {};
  for (const s of slots) { delete s.ok; while (s.next <= Date.now() && got.length < 10) { const r = await issueReward("boost", uid, `b90:${s.i}:${s.k}`, s.next <= until ? before : null); s.k++; s.next += BOOST_PERIOD; if (r?.code) got.push(r.code); } }
  if (got.length) u.told = 0;
  await saveBoost90(st);
  const next = nextOpen(u), nt = next ? `Your next code opens <t:${Math.floor(next / 1e3)}:D>, if you keep boosting.` : "", ht = held ? "\n\nOne of your boosts is being checked by our staff first." : "";
  if (!got.length) return done({ title: "Nothing to claim right now", parts: [`${nt}${ht}`.trim() || "Please check back later."] });
  // Old and new codes together: each one shows its own discount.
  const many = got.length > 1, mixed = new Set(got.map(codeLabel)).size > 1, list = got.map((c) => `\`${c.code}\`${mixed ? `: ${codeLabel(c)}` : ""}`).join("\n"), label = mixed ? "" : codeLabel(got[0]);
  await dmUser(uid, box90({ title: many ? "Your boost codes" : "Your boost code", color: PINK90, parts: ["Thank you for boosting seershop!", list, `${label ? label + "\n" : ""}-# ${many ? "Each code works" : "It works"} once, only with your Discord account and only while you're boosting.`] })).catch(() => false);
  return done({ title: many ? "Your boost codes" : "Your boost code", parts: ["Thank you for boosting seershop!", list, `${label ? label + "\n\n" : ""}Choose ${many ? "one" : "it"} under **Coupon** when you order. We also sent ${many ? "them" : "it"} to your DMs.\n\n${nt}${ht}`] });
}
async function boostStatusBox(i) {
  const user = i.member?.user || i.user, uid = String(user?.id || ""), m = i.member || await memberNow(uid);
  if (!m?.premium_since) return box90({ priv: true, color: PINK90, title: "You're not boosting right now", parts: ["Boost the server to get a discount code. Codes you got before work again when you boost again."] });
  const st = await boost90(); await boostMember(st, uid, m.premium_since, await boostLog());
  const u = st.m[uid], n = onSlots(u).length, open = openCount(u), codes = (await myCodes(uid)).filter((c) => c.source === "boost"), next = nextOpen(u);
  return box90({ priv: true, color: PINK90, title: "My boost status", parts: [`**Your boosts:** ${n}\n**Boosting since:** <t:${Math.floor(Date.parse(m.premium_since) / 1e3)}:D>\n**Ready to claim:** ${open}\n**Next code:** ${open ? "now" : next ? `<t:${Math.floor(next / 1e3)}:D>` : "none"}`, codes.length ? `**Unused codes**\n${codes.map((c) => `\`${c.code}\`: ${codeLabel(c)}`).join("\n")}` : "You have no unused codes.", "-# Codes only work while you're boosting."], buttons: open ? [btn90("Claim my reward", "boost:claim", 3)] : [] });
}
var howBoost = () => box90({ priv: true, color: PINK90, title: "How to boost", parts: ["1. Press the server name at the top\n2. Choose **Server Boost**\n3. Press **Boost this server** and pick how many boosts\n4. Come back here and press **Claim my reward**", "-# Discord Nitro includes 2 boosts. You can also buy boosts without Nitro."] });
async function handleBoostButtons(i, context) {
  const id = i.data?.custom_id || "";
  if (i.type !== 3 || !/^(boost|bo):/.test(id)) return null;
  const [k, act, uid, ...rest] = id.split(":"), later = (fn) => { context.waitUntil(fn().catch(async (e) => { console.error("boost", e); await editOriginalData(i, box90({ priv: true, parts: ["Something went wrong. Please try again in a minute."] })); })); };
  if (k === "bo") {
    const cfg = await ticketSettings();
    if (!isStaffMember(i, cfg.staffRoleId)) return privBox(box90({ priv: true, parts: ["Only staff can do this."] }));
    const by = String(i.member?.user?.global_name || i.member?.user?.username || "Staff");
    context.waitUntil((async () => { const t = await boostDecide(uid, rest.join(":"), act === "ok", by); await dropButtons(i.message, String(i.channel_id || i.channel?.id || "")); await follow90(i, t); })().catch((e) => console.error("boost decide", e)));
    return deferEdit();
  }
  if (act === "how") return privBox(howBoost());
  if (act === "status") { later(async () => { await editOriginalData(i, await boostStatusBox(i)); }); return Response.json({ type: 5, data: { flags: 64 } }); }
  if (act === "claim") { later(() => boostClaim(i)); return Response.json({ type: 5, data: i.guild_id ? { flags: 64 } : {} }); }
  return null;
}
async function boostDecide(uid, ref, ok, by) {
  const st = await boost90(), u = st.m[uid];
  const w = u?.wait?.find((x) => x.i === ref), s = u?.slots.find((x) => x.i === ref && x.hold);
  if (!w && !s) return "This was already answered.";
  if (w) { u.wait = u.wait.filter((x) => x !== w); if (ok) for (let k = 0; k < w.n; k++) u.slots.push({ i: `${w.i}.${k}`, at: w.at, next: w.at, k: 0 }); st.drop = 0; }
  else { delete s.hold; if (ok) s.ok = true; else s.off = true; }
  await saveBoost90(st);
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Boost check", admin: by, note: `${ok ? "Approved" : "Rejected"} for user ${uid}` });
  if (ok) await dmUser(uid, box90({ title: "Your boost reward is ready", color: PINK90, parts: ["Our staff checked your boost. Press the button to get your code."], buttons: [btn90("Claim my reward", "boost:claim", 3)] })).catch(() => {});
  return ok ? "Approved. They can claim their code now." : "Rejected. No code was given.";
}
// Every 5 minutes: new boosts, members who stopped, rewards that are ready, and the panel's numbers.
async function boostUpkeep() {
  const cfg = await rewardSettings("boost"), s = await getMany(["boost_panel_channel_id"]);
  const panelCh = isId2(s.boost_panel_channel_id) ? s.boost_panel_channel_id : null, g = await boostGuild();
  await keepLast("boost_msg", panelCh, () => boostPanelBox(g)).catch((e) => console.error("boost panel", e));
  if (!cfg.on) return 0;
  const guild = await shopGuildId().catch(() => null), ch = await boostChannelId(), st = await boost90(), old = await boostLog();
  if (!guild) return 0;
  const first = st.last == null, fresh = [];
  st.last = st.last || old.last;
  if (ch) for (let page = 0; page < 5; page++) {
    const r = await discordGet(`/channels/${ch}/messages?limit=100${st.last ? `&after=${st.last}` : ""}`).catch(() => null);
    if (!r || r.status !== 200 || !Array.isArray(r.data) || !r.data.length) break;
    const msgs = [...r.data].sort((a, b) => BigInt(a.id) < BigInt(b.id) ? -1 : 1);
    for (const m of msgs) if (BOOST_MSG_TYPES.has(m.type) && m.author?.id) fresh.push({ uid: String(m.author.id), n: Math.max(1, parseInt(m.content, 10) || 1), at: snowflakeMs(m.id), mid: m.id });
    st.last = msgs[msgs.length - 1].id;
    if (r.data.length < 100) break;
  }
  const added = fresh.reduce((a, x) => a + x.n, 0), lost = g && st.total != null ? st.total + added - g.n : 0;
  // Everyone boosting: read when the number went down, and once an hour.
  let stopped = 0;
  if (lost > 0 || Date.now() - (st.scan || 0) > 36e5) {
    const people = []; let after = "0", full = false;
    for (let page = 0; page < 10; page++) {
      const r = await discordGet(`/guilds/${guild}/members?limit=1000&after=${after}`).catch(() => null);
      if (!r || r.status !== 200 || !Array.isArray(r.data)) break;
      people.push(...r.data.filter((m) => m.premium_since));
      if (r.data.length < 1e3) { full = true; break; }
      after = r.data[r.data.length - 1].user.id;
    }
    if (full) {
      const now = new Set(people.map((m) => String(m.user.id)));
      for (const uid of Object.keys(st.m)) if (!now.has(uid)) stopped += await boostOff(st, uid);
      for (const m of people) if (!st.m[String(m.user.id)] && !fresh.some((x) => x.uid === String(m.user.id))) await boostMember(st, String(m.user.id), m.premium_since, old);
      st.scan = Date.now();
    }
  }
  if (lost > stopped) st.drop = Date.now();
  for (const x of fresh) {
    const m = await memberNow(x.uid);
    if (!m?.premium_since) continue;
    if (first && !st.m[x.uid]) { (old.users ||= {})[x.uid] = [...(old.users[x.uid] || []).filter(([id]) => id !== x.mid), [x.mid, x.n]]; await boostMember(st, x.uid, m.premium_since, old); }
    else await boostAdd(st, x.uid, Date.parse(m.premium_since), x.n, x.at, x.mid);
  }
  if (g) st.total = g.n;
  await saveBoost90(st);
  let told = 0;
  for (const uid of new Set(fresh.filter((x) => Date.now() - x.at < 36e5).map((x) => x.uid))) {
    const u = st.m[uid], n = openCount(u), k = fresh.filter((x) => x.uid === uid).reduce((a, x) => a + x.n, 0);
    if (!u) continue;
    const line = n ? `You have **${n}** reward code${n === 1 ? "" : "s"} to claim.` : u.wait?.length ? "Our staff will check your reward first. We'll tell you when it's ready." : `Your next code opens <t:${Math.floor((nextOpen(u) || Date.now()) / 1e3)}:D>.`;
    const thanks = (o = {}) => tpl91("thanks", { member: `<@${uid}>`, reward_line: line }, { ...o, buttons: n ? [{ k: "claim", id: "boost:claim" }] : [] });
    // Their DMs are closed: a short post in the channel, removed after 10 minutes.
    if (!await dmUser(uid, await thanks()).catch(() => false) && (panelCh || ch)) await postForMinutes(panelCh || ch, await thanks({ ping: `<@${uid}>`, users: [uid] }), 10).catch((e) => console.error("boost thanks", e));
    u.told = n; told++;
  }
  for (const [uid, u] of Object.entries(st.m)) {
    const n = openCount(u);
    if (n > (u.told || 0) && told < 10) { if (await dmUser(uid, box90({ title: "A new boost reward is ready", color: PINK90, parts: [`Thank you for boosting! You have **${n}** reward code${n === 1 ? "" : "s"} to claim.`], buttons: [btn90("Claim my reward", "boost:claim", 3)] })).catch(() => false)) told++; u.told = n; }
    else if (n < (u.told || 0)) u.told = n;
  }
  await saveBoost90(st);
  return told;
}
async function handleBoosts(req, me) {
  if (req.method === "POST") {
    const b = await req.json().catch(() => ({}));
    if (b.decide) return json({ ok: true, text: await boostDecide(String(b.decide.uid), String(b.decide.ref), !!b.decide.ok, me) });
  }
  const st = await boost90(), g = await boostGuild(), guild = await shopGuildId().catch(() => null), list = [];
  for (const [uid, u] of Object.entries(st.m).slice(0, 40)) list.push({ uid, off: !!u.off, boosts: onSlots(u).length, open: openCount(u), next: nextOpen(u), since: u.since });
  const checks = Object.entries(st.m).flatMap(([uid, u]) => [...(u.wait || []).map((w) => ({ uid, ref: w.i, text: "Added a boost after one was removed. Is it a new boost?" })), ...u.slots.filter((s) => s.hold && !s.off).map((s) => ({ uid, ref: s.i, text: "The server lost a boost. Do they still have this one?" }))]);
  const names = {};
  for (const uid of [...new Set([...checks.map((c) => c.uid), ...list.map((x) => x.uid)])].slice(0, 20)) { const m = guild ? await memberNow(uid) : null; if (m) names[uid] = String(m.nick || m.user.global_name || m.user.username); }
  return json({ reward: await rewardSettings("boost"), total: g?.n ?? null, list, checks, names });
}

// ============================================================================
// v90: ticket forms. Every ticket type has its own questions (up to 5, Discord's limit).
// ============================================================================
// Questions with lock can be reworded but not removed: the bot needs their answer.
var FORM_DEFAULT = {
  opti: { name: "PC Optimization", title: "Book a PC Optimization", ping: "all", qs: [
    { id: "package", q: "Which package?", t: "choice", o: OPTI_PACKAGES.map((x) => x.tier), r: true, lock: true },
    { id: "net", q: "Are you using Wi-Fi or a LAN cable?", t: "choice", o: ["Wi-Fi", "LAN cable"], r: true },
    { id: "pc", q: "Your PC specs", h: "CPU, GPU and RAM", t: "short", r: true },
    { id: "device", q: "Laptop or desktop?", t: "choice", o: ["Desktop", "Laptop"], r: true },
    { id: "when", q: "When are you free?", h: "Days and times that suit you", t: "short", r: true }] },
  inquiry: { name: "Question", title: "Ask a question", ping: "all", qs: [
    { id: "topic", q: "What is it about?", t: "choice", o: SUPPORT_TOPICS.inquiry, r: true },
    { id: "subject", q: "Your question", t: "long", r: true }] },
  concern: { name: "Concern", title: "Report a concern", ping: "all", qs: [
    { id: "topic", q: "What is it about?", t: "choice", o: SUPPORT_TOPICS.concern, r: true },
    { id: "ref", q: "Transaction ID", h: "If it's about an order. On your receipt, like K7QM-4X2P-9HTA", t: "short", r: false },
    { id: "subject", q: "What happened?", t: "long", r: true }] },
  warranty: { name: "Warranty claim", title: "Warranty claim", ping: "all", qs: [
    { id: "ref", q: "Transaction ID", h: "On your receipt, like K7QM-4X2P-9HTA", t: "short", r: true, lock: true },
    { id: "subject", q: "What's wrong?", t: "long", r: true },
    { id: "since", q: "When did it stop working?", t: "short", r: true },
    { id: "changed", q: "Did you change or reinstall anything?", t: "short", r: false }] },
  giveaway: { name: "Giveaway", title: "Claim a giveaway", ping: "all", qs: [{ id: "which", q: "Which giveaway did you win?", t: "short", r: true }] },
  reseller: { name: "Reseller", title: "Reseller offer", ping: "all", qs: [
    { id: "what", q: "Which product and tier?", t: "short", r: true },
    { id: "many", q: "How many?", h: "At least 5", t: "short", r: true },
    { id: "price", q: "Your price for each", t: "short", r: true },
    { id: "more", q: "Anything else?", t: "long", r: false }] },
  partner: { name: "Partnership", title: "Apply for partnership", ping: "all", qs: [
    { id: "server", q: "Your server name", h: "And what it's about", t: "short", r: true },
    { id: "invite", q: "Invite link", h: "We only partner with Discord servers", t: "short", r: true, lock: true },
    { id: "members", q: "Member count", t: "short", r: true },
    { id: "offer", q: "What can you offer seershop?", t: "long", r: true },
    { id: "want", q: "What would you like from us?", t: "long", r: false }] }
};
var formsSaved = async () => await getJsonSetting("ticket_forms", {}).catch(() => ({})) || {};
// A form saved with other packages than the ones we sell now gets today's packages.
var packChoices = (q) => q.id !== "package" || q.t !== "choice" ? q : { ...q, o: (q.o || []).length === OPTI_PACKAGES.length && OPTI_PACKAGES.every((x) => q.o.some((o) => packOf(o) === x)) ? q.o : OPTI_PACKAGES.map((x) => x.tier) };
var packOf = (a) => OPTI_PACKAGES.find((x) => new RegExp(`^${x.tier}\\b`, "i").test(String(a || "").trim()));
function mergeForm(kind, saved) { const d = FORM_DEFAULT[kind], s = saved[kind] || {}; return { ...d, on: s.on !== false, ping: s.ping || d.ping, qs: Array.isArray(s.qs) && s.qs.length ? s.qs.map(packChoices) : d.qs }; }
var ticketForm = async (kind) => mergeForm(kind, await formsSaved());
var formOn = async (kind) => (await ticketForm(kind)).on;
function formFields(f) {
  return f.qs.slice(0, 5).map((q) => ({ type: 18, label: cut(q.q, 45), ...q.h ? { description: cut(q.h, 100) } : {}, component: q.t === "choice" && q.o?.length
    ? { type: 3, custom_id: q.id, placeholder: "Choose one", required: q.r !== false, options: q.o.slice(0, 25).map((o) => ({ label: cut(o, 100), value: cut(o, 100) })) }
    : { type: 4, custom_id: q.id, style: q.t === "long" ? 2 : 1, max_length: q.t === "long" ? 1000 : 200, required: q.r !== false } }));
}
var formAnswers = (f, vals) => f.qs.slice(0, 5).map((q) => ({ id: q.id, q: q.q, a: String(vals[q.id] || "").trim() })).filter((x) => x.a);
var formModal = (kind, f) => Response.json({ type: 9, data: { custom_id: `tk:new:${kind}`, title: cut(f.title, 45), components: formFields(f) } });
// Answers as ticket fields; a Transaction ID also shows which order it is.
async function answerFields(list, uid) {
  const out = [];
  for (const x of list) {
    if (x.id === "ref") {
      const d = await findDeliveryFor(x.a, uid).catch(() => null);
      out.push({ name: "Transaction ID", value: `\`${cut(x.a.replace(/`/g, ""), 20)}\``, inline: true }, { name: "Order", value: d && !d.notYours ? `${cut(d.item, 200)}, ${manilaTime(d.createdAt)}` : "Not found for this customer", inline: false });
    } else out.push({ name: x.q.replace(/[?:]\s*$/, ""), value: cut(x.a, 1024), inline: x.a.length < 40 });
  }
  return out;
}
var goToTicket = (guildId, threadId) => [{ type: 1, components: [link90("View ticket", threadUrl(guildId, threadId))] }];
// Question, concern and reseller forms: one neat post in a private ticket.
async function openFormTicket(i, kind, vals) {
  const user = i.member?.user || i.user, uid = String(user.id), member = { id: uid, username: String(user.username) };
  await assertNotBlocked(member);
  const f = await ticketForm(kind), list = formAnswers(f, vals), form = await answerFields(list, uid), title = { concern: "New concern", inquiry: "New question", reseller: "New reseller offer", partner: "New partnership application" }[kind];
  if (kind === "partner") { const c = await inviteCheck(list.find((x) => x.id === "invite")?.a); if (c) form.push({ name: "Checked by the bot", value: c, inline: false }); }
  const [open] = await db.select({ id: tickets.id, threadId: tickets.threadId }).from(tickets).where(and4(eq8(tickets.userId, uid), eq8(tickets.kind, kind), eq8(tickets.status, "open"))).limit(1);
  if (open?.threadId) {
    const add = await discordSend("POST", `/channels/${open.threadId}/messages`, { allowed_mentions: { parse: [] }, embeds: [ticketEmbed({ id: open.id, kind, userId: uid }, null, title, form)] });
    if (add.ok) return { text: `Added to your open ticket: <#${open.threadId}>`, threadId: open.threadId };
  }
  const topic = list.find((x) => x.id === "topic"), main = list.find((x) => x.id === "subject") || list.find((x) => x.id !== "topic");
  const th = await openThreadTicket(kind, member, [topic?.a, main?.a].filter(Boolean).join(": ") || TICKET_KINDS[kind], null, i.channel_id ? String(i.channel_id) : null, { answers: list.map((x) => [x.q, x.a]), ping: f.ping });
  if (!th) return { text: await tx("tk_off") };
  if (kind === "partner") await setSetting(`partner_form:${th.ticket.id}`, JSON.stringify({ f: form.map((x) => [x.name, x.name === "Checked by the bot" ? x.value : md(x.value)]) }));
  await discordSend("POST", `/channels/${th.threadId}/messages`, ticketOpenMessage(th.ticket, th.cfg, null, form));
  return { text: await tx("tk_opened", { ticket: `<#${th.threadId}>` }), threadId: th.threadId };
}
async function handleForms(req, me) {
  if (req.method === "POST") {
    const b = await req.json().catch(() => ({})), kind = String(b.kind || "");
    if (!FORM_DEFAULT[kind]) throw new HttpError(400, "Unknown ticket type.");
    const all = await formsSaved();
    if (b.reset) delete all[kind];
    else {
      const qs = (Array.isArray(b.qs) ? b.qs : []).slice(0, 5).map((q, k) => {
        const t = ["short", "long", "choice"].includes(q.t) ? q.t : "short", o = t === "choice" ? [...new Set((Array.isArray(q.o) ? q.o : String(q.o || "").split(",")).map((x) => String(x).trim().slice(0, 100)).filter(Boolean))].slice(0, 25) : [];
        const lock = FORM_DEFAULT[kind].qs.find((d) => d.lock && d.id === q.id);
        if (t === "choice" && o.length < 2 && !lock) throw new HttpError(400, `Question ${k + 1}: add at least two choices.`);
        return { id: /^[a-z0-9_]{1,24}$/.test(String(q.id || "")) ? q.id : `q${k + 1}_${Date.now().toString(36)}`, q: str(q.q, `Question ${k + 1}`, 45), t: lock ? lock.t : t, ...lock ? { o: lock.o, lock: true } : o.length ? { o } : {}, r: lock ? true : !!q.r, ...q.h ? { h: str(q.h, "Hint", 100, false) } : {} };
      });
      if (new Set(qs.map((q) => q.id)).size !== qs.length) throw new HttpError(400, "Two questions are the same. Please reload the page.");
      for (const d of FORM_DEFAULT[kind].qs.filter((x) => x.lock)) if (!qs.some((q) => q.id === d.id)) throw new HttpError(400, `"${d.q}" has to stay in this form.`);
      if (!qs.length) throw new HttpError(400, "Add at least one question.");
      all[kind] = { on: b.on !== false, ping: ["all", "prod", "opti", "none"].includes(b.ping) ? b.ping : FORM_DEFAULT[kind].ping, qs };
    }
    await setSetting("ticket_forms", JSON.stringify(all));
    if (typeof b.first === "string" && kind !== "opti") await setSetting(`ticket_welcome_${kind}`, str(b.first, "First message", 600, false));
    await db.insert(auditLogs).values({ type: "CATALOG", item: `Ticket form: ${FORM_DEFAULT[kind].name}`, admin: me, note: b.reset ? "Back to default" : "Saved" });
  }
  const saved = await formsSaved(), w = (await ticketSettings()).welcome;
  return json({ ok: true, forms: Object.fromEntries(Object.keys(FORM_DEFAULT).map((k) => [k, { ...mergeForm(k, saved), first: k === "opti" ? "" : w[k] || "", own: !!saved[k] }])) });
}

// ============================================================================
// v90: orders from the Vault: the same steps as the buttons, plus refunds
// ============================================================================
async function handleOrderStep(req, me) {
  const b = await req.json().catch(() => ({})), id = Number(b.id) || 0, act = String(b.act || "");
  if (act === "refund") return await refundOrder(b, me);
  const run = { paid: () => orderMarkPaid(id, me), notpaid: () => orderNotPaid(id, me), deliver: () => orderDeliver(id, me), hand: () => orderDeliver(id, me, true), cancel: () => orderCancel(id, me, { close: b.close !== false }), session: () => orderSession(id, me, str(b.when, "Date and time", 80), str(b.len, "How long", 40, false)), finish: () => orderFinish(id, me, null) }[act];
  if (!run) throw new HttpError(400, "Unknown step.");
  await run();
  return json({ ok: true });
}
// Refund: the sale in your reports goes down by the amount given back.
async function refundOrder(b, me) {
  const o = await orderById(b.id);
  if (!o) throw new HttpError(404, "That order no longer exists.");
  const total = Number(o.total), was = Number(o.refund || 0), amount = Math.round(Number(b.amount) * 100) / 100;
  if (o.status === "cancelled") throw new HttpError(409, "This order was cancelled.");
  if (!Number.isFinite(amount) || amount <= 0) throw new HttpError(400, "Enter the amount to refund.");
  if (amount > Math.round((total - was) * 100) / 100) throw new HttpError(400, `This order can be refunded up to ${peso(total - was)}.`);
  const f = flowOf(o);
  if (o.status === "open" && f && ["new", "pay", "receipt"].includes(f.stage)) throw new HttpError(409, "This order isn't paid yet. Cancel it instead.");
  if (f?.stage === "sending") throw new HttpError(409, "This order is being delivered right now. Try again in a moment.");
  const [row] = await db.update(shopOrders).set({ refund: (was + amount).toFixed(2), status: "refunded" }).where(and4(eq8(shopOrders.id, o.id), eq8(shopOrders.status, o.status))).returning();
  if (!row) throw new HttpError(409, "This order was just changed by someone else. Reload and try again.");
  let left = amount;
  const logs = await db.select().from(auditLogs).where(and4(eq8(auditLogs.webOrderId, o.id), eq8(auditLogs.type, "DISPENSE"))).orderBy(asc4(auditLogs.id)), sum = logs.reduce((a, l) => a + Number(l.price || 0), 0);
  for (let k = 0; k < logs.length && left > 0; k++) {
    const p = Number(logs[k].price || 0), cutBy = Math.min(p, left, k === logs.length - 1 ? left : Math.round(amount * (sum ? p / sum : 0) * 100) / 100);
    left = Math.round((left - cutBy) * 100) / 100;
    const note = logs[k].note && logs[k].note !== "None" ? `${logs[k].note}, ` : "";
    await db.update(auditLogs).set({ price: (p - cutBy).toFixed(2), note: `${note}${peso(cutBy)} refunded` }).where(eq8(auditLogs.id, logs[k].id));
  }
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Order ${o.ref}`, admin: me, note: `Refunded ${peso(amount)} of ${peso(total)}` });
  if (o.status === "open") await giveCouponBack(row).catch(() => {});
  const msg = (dm) => box90({ ...dm ? {} : { ping: `<@${o.discordUserId}>`, users: [o.discordUserId] }, title: "Order refunded", color: GREY90, parts: [`**${peso(amount)}** of ${peso(total)} was refunded for order \`${o.ref}\`.`, itemLines(o)] });
  if (o.channelId) await toTicket(o, msg(false)).catch(() => {});
  if ((await opsSettings()).dmTicket && o.discordUserId) await dmUser(o.discordUserId, msg(true)).catch(() => {});
  if (f && (await staffChannels()).own) { if (!o.channelId) await orderFinishedLine(row, `Refunded ${peso(amount)} by ${md(me)}`, GREY90, o.ticketId); await todoSync().catch((e) => console.error("to do list", e)); }
  else if (f) await postStaff(row, { title: "Order refunded", color: GREY90, extra: `**Refunded:** ${peso(amount)} of ${peso(total)}\n**By:** ${md(me)}`, buttons: o.channelId ? [btn90("Close ticket", `o:cl:${o.id}`, 4)] : [], ping: false }).catch(() => {});
  return json({ ok: true, refund: Number(row.refund) });
}
async function handlePayInfo(req, me) {
  if (req.method === "POST") {
    const b = await req.json().catch(() => ({})), v = {};
    for (const p of PAY_WITH) {
      const x = b.pay?.[p] || {}, own = asset90(`pay/${p.toLowerCase()}.png`), img = String(x.img || "").trim() === own ? "" : String(x.img || "").trim();
      if (img && !/^https:\/\/\S+$/.test(img)) throw new HttpError(400, `${p}: the picture must be a link that starts with https://.`);
      v[p] = { img: img.slice(0, 500), label: str(x.label, `${p} label`, 40, false), text: str(x.text, `${p} number or email`, 120, false) };
    }
    const h = Math.floor(Number(b.hours));
    if (!(h >= 0 && h <= 168)) throw new HttpError(400, "The time to pay must be from 0 to 168 hours. 0 turns it off.");
    await setSetting("pay_info", JSON.stringify(v)); await setSetting("pay_hours", String(h));
    await db.insert(auditLogs).values({ type: "CATALOG", item: "Payment details", admin: me, note: `Saved, ${h ? `${h} hours to pay` : "no time limit"}` });
  }
  return json({ ok: true, pay: await payInfo(), hours: await payHours() });
}

// ============================================================================
// v90: Server setup, channel maker and role maker
// ============================================================================
var P = { view: 1n << 10n, send: 1n << 11n, embed: 1n << 14n, files: 1n << 15n, history: 1n << 16n, react: 1n << 6n, pubThread: 1n << 35n, privThread: 1n << 36n, threadSend: 1n << 38n, manageThreads: 1n << 34n, manageMsg: 1n << 13n, connect: 1n << 20n, speak: 1n << 21n };
var BOT_BITS = P.view | P.send | P.embed | P.files | P.history | P.react | P.privThread | P.threadSend | P.manageThreads | P.manageMsg;
// [setting, what it is for, channel name to make, category, who sees it, description, who writes]
var NEED_CH = [
  ["verify_channel_id", "Terms and I agree", "tos", "Start here", "all", "Read the terms, view the roles, then agree"],
  ["stock_channel_id", "Stock updates", "stock", "Shop", "member", "Restocks and sold products"],
  ["vouch_channel_id", "Vouches", "vouches", "Shop", "member", "What customers say"],
  ["ticket_channel_checkout", "Order tickets", "tickets", "Support", "member", "Orders, questions, concerns and warranty"],
  ["boost_panel_channel_id", "Boost rewards", "server-boosts", "Community", "member", "Boost the server, get a reward code"],
  ["chat_channel_id", "Community chat", "chat", "Community", "member", "Where giveaways can also be announced"],
  ["staff_orders_channel_id", "Staff orders", "staff-orders", "Staff", "staff", "One list of what staff still need to do"]
];
// [setting, when members get it, role to make, colour, mentionable]
var NEED_ROLE = [
  ["checkout_staff_role_id", "Your staff", "Staff", 0x6fd3ff, true],
  ["verify_role_id", "After agreeing to the terms", "Member", 0, false],
  ["vouch_role_customer", "After a vouch", "Customer", 0x5cf0b5, false],
  ["vouch_role_optimized", "After a PC Optimization", "Optimized", 0xffb547, false],
  ["stock_role_id", "Restock notifications", "stock", 0, true]
];
var slug90 = (v) => String(v || "").toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 90);
var dErr = (r, what) => new HttpError(502, r.status === 403 ? `The bot isn't allowed to ${what}. Give its role Manage Channels and Manage Roles, and move it above the roles it gives (Server Settings, Roles).` : `Discord didn't ${what.replace(/^(\w+)/, "$1")}: ${r.data?.message || `error ${r.status}`}`);
async function serverData() {
  const guild = await shopGuildId();
  const [ch, ro, app] = await Promise.all([discordGet(`/guilds/${guild}/channels`), discordGet(`/guilds/${guild}/roles`), discordGet("/users/@me")]);
  if (ch.status !== 200 || !Array.isArray(ch.data)) throw new HttpError(502, "Couldn't read your server's channels. Check that the bot is in your server.");
  const roles = Array.isArray(ro.data) ? ro.data : [], me = app.status === 200 ? await discordGet(`/guilds/${guild}/members/${app.data.id}`).catch(() => null) : null;
  const mine = (me?.data?.roles || []).map(String), top = Math.max(0, ...roles.filter((r) => mine.includes(String(r.id))).map((r) => r.position));
  const bits = roles.filter((r) => mine.includes(String(r.id)) || String(r.id) === guild).reduce((a, r) => a | BigInt(r.permissions || 0), 0n), admin = (bits & 8n) !== 0n;
  return { guild, channels: ch.data, roles, botId: String(app.data?.id || ""), top, can: { channels: admin || (bits & 1n << 4n) !== 0n, roles: admin || (bits & 1n << 28n) !== 0n, everyone: admin || (bits & 1n << 17n) !== 0n } };
}
// Channels and roles of the spam protection, so the Vault says what they are for.
var GUARD_CH = [["mod_alerts_channel_id", "Spam alerts"], ["trap_channel_id", "Spam trap"]], GUARD_ROLE = [["partner_role_id", "Can post invite links"], ["partner_badge_id", "Accepted partners"]];
async function serverKeys() { return await getMany([...GUARD_CH.map((n) => n[0]), ...GUARD_ROLE.map((n) => n[0]), ...NEED_CH.map((n) => n[0]), ...NEED_ROLE.map((n) => n[0]), "role_buttons", "role_notes"]); }
// Reads who can see and write from Discord's own permissions.
function seeOf(c, guild, memberRole, staffRole) {
  const ow = c.permission_overwrites || [], ev = ow.find((o) => String(o.id) === guild), has = (o, b) => (BigInt(o?.allow || 0) & b) !== 0n, no = (o, b) => (BigInt(o?.deny || 0) & b) !== 0n;
  const hidden = no(ev, P.view), shown = ow.filter((o) => Number(o.type) === 0 && String(o.id) !== guild && has(o, P.view)).map((o) => String(o.id)).filter((id) => id !== staffRole);
  return { see: !hidden ? "all" : shown.includes(memberRole) ? "member" : shown.length ? `r:${shown[0]}` : "staff", write: no(ev, P.send) || ow.some((o) => String(o.id) !== guild && no(o, P.send)) ? "staff" : "all" };
}
function overwrites(d, keys, see, write, voice) {
  const g = d.guild, mem = isId2(keys.verify_role_id) ? keys.verify_role_id : null, staff = isId2(keys.checkout_staff_role_id) ? keys.checkout_staff_role_id : null, B = (x) => String(x), talk = voice ? P.connect | P.speak : P.send;
  const out = new Map(), put = (id, type, allow, deny) => out.set(String(id), { id: String(id), type, allow: B(allow), deny: B(deny) });
  const only = see === "member" ? mem : see.startsWith("r:") ? see.slice(2) : null, open = see === "all" || see === "member" && !mem;
  const quiet = write === "staff" ? talk | (voice ? 0n : P.pubThread | P.privThread) : 0n;
  put(g, 0, 0n, (open ? 0n : P.view) | quiet);
  if (only && !open) put(only, 0, P.view | (write === "staff" ? 0n : talk), 0n);
  if (staff) put(staff, 0, P.view | talk | P.threadSend | P.manageThreads, 0n);
  if (d.botId) put(d.botId, 1, voice ? P.view | P.connect : BOT_BITS, 0n);
  return [...out.values()];
}
async function makeChannel(d, keys, { name, type = "text", category = "", newCategory = "", see = "all", write = "staff", topic = "" }) {
  const voice = type === "voice", n = voice ? String(name || "").trim().slice(0, 90) : slug90(name);
  if (!n) throw new HttpError(400, "Type a name first.");
  if (d.channels.some((c) => c.type !== 4 && c.name === n)) throw new HttpError(409, `You already have ${voice ? n : `# ${n}`}.`);
  let parent = isId2(category) ? category : null;
  const cn = String(newCategory || "").trim().slice(0, 90);
  if (cn) {
    const old = d.channels.find((c) => c.type === 4 && c.name.toLowerCase() === cn.toLowerCase());
    if (old) parent = String(old.id);
    else {
      const r = await discordSend("POST", `/guilds/${d.guild}/channels`, { name: cn, type: 4, ...see === "staff" ? { permission_overwrites: overwrites(d, keys, "staff", "all", false) } : {} });
      if (!r.ok) throw dErr(r, "make the category");
      d.channels.push(r.data); parent = String(r.data.id);
    }
  }
  const r = await discordSend("POST", `/guilds/${d.guild}/channels`, { name: n, type: voice ? 2 : 0, ...parent ? { parent_id: parent } : {}, ...topic && !voice ? { topic: String(topic).slice(0, 1000) } : {}, permission_overwrites: overwrites(d, keys, see, write, voice) });
  if (!r.ok) throw dErr(r, "make the channel");
  d.channels.push(r.data);
  return { id: String(r.data.id), name: String(r.data.name) };
}
async function makeRole(d, { name, color = 0, hoist = false, mentionable = false }) {
  const n = String(name || "").trim().slice(0, 90);
  if (!n) throw new HttpError(400, "Type a name first.");
  if (d.roles.some((r) => r.name.toLowerCase() === n.toLowerCase())) throw new HttpError(409, `You already have a role named ${n}.`);
  // permissions "0": roles made here never get any powers.
  const r = await discordSend("POST", `/guilds/${d.guild}/roles`, { name: n, color: Number(color) || 0, hoist: !!hoist, mentionable: !!mentionable, permissions: "0" });
  if (!r.ok) throw dErr(r, "make the role");
  d.roles.push(r.data);
  return { id: String(r.data.id), name: n };
}
// A new channel for a bot feature gets its post straight away.
async function setupChanged(key) {
  if (key === "stock_channel_id") { await setSetting("stock90", JSON.stringify({ last: (await db.select({ id: auditLogs.id }).from(auditLogs).orderBy(desc3(auditLogs.id)).limit(1))[0]?.id || 0 })); await stockUpdates(true); }
  if (key === "boost_panel_channel_id") { const g = await boostGuild(), ch = await getSetting(key); await keepLast("boost_msg", isId2(ch) ? ch : null, () => boostPanelBox(g), { force: true }); }
  if (key === "checkout_staff_role_id") await setSetting("staff_ids_cache", "");
}
async function saveNeed(key, id) {
  await setSetting(key, id);
  if (key === "ticket_channel_checkout" && id) for (const k of Object.keys(TICKET_KINDS)) if (!isId2(await getSetting(`ticket_channel_${k}`))) await setSetting(`ticket_channel_${k}`, id);
}
async function serverView(d) {
  d = d || await serverData();
  const keys = await serverKeys(), mem = keys.verify_role_id, staff = keys.checkout_staff_role_id, cats = d.channels.filter((c) => c.type === 4).sort((a, b) => a.position - b.position);
  const used = (id) => [...NEED_CH, ...GUARD_CH].filter((n) => keys[n[0]] === id).map((n) => n[1]), roleUsed = (id) => [...NEED_ROLE, ...GUARD_ROLE].filter((n) => keys[n[0]] === id).map((n) => n[1]);
  const cv = (c) => ({ id: String(c.id), name: String(c.name), type: c.type === 2 ? "voice" : "text", kind: c.type, topic: c.topic || "", cat: c.parent_id ? String(c.parent_id) : "", position: c.position, ...seeOf(c, d.guild, mem, staff), used: used(String(c.id)) });
  const btns = parseJson(keys.role_buttons, {}), boosterId = d.roles.find((r) => r.tags && "premium_subscriber" in r.tags)?.id;
  return {
    ok: true, can: d.can, categories: [{ id: "", name: "No category" }, ...cats.map((c) => ({ id: String(c.id), name: String(c.name), position: c.position }))],
    channels: d.channels.filter((c) => [0, 2, 5, 15].includes(c.type)).map(cv).sort((a, b) => (a.type === "voice") - (b.type === "voice") || a.position - b.position),
    roles: d.roles.filter((r) => String(r.id) !== d.guild).sort((a, b) => b.position - a.position).map((r) => ({ id: String(r.id), name: String(r.name), color: "#" + Number(r.color || 0).toString(16).padStart(6, "0"), plain: !r.color, hoist: !!r.hoist, mentionable: !!r.mentionable, managed: !!r.managed, booster: r.id === boosterId, canEdit: !r.managed && r.position < d.top, power: (BigInt(r.permissions || 0) & 8n) !== 0n, used: roleUsed(String(r.id)), button: btns[r.id]?.c || null })),
    need: NEED_CH.map((n) => ({ key: n[0], label: n[1], name: n[2], group: n[3], see: n[4], desc: n[5], id: d.channels.some((c) => String(c.id) === keys[n[0]]) ? keys[n[0]] : null, missing: botMissing(d, keys[n[0]], n[0]), found: d.channels.find((c) => c.type === 0 && c.name === n[2])?.id || null })),
    needRoles: NEED_ROLE.map((n) => ({ key: n[0], label: n[1], name: n[2], id: d.roles.some((r) => String(r.id) === keys[n[0]]) ? keys[n[0]] : null, found: d.roles.find((r) => !r.managed && r.name.toLowerCase() === n[2].toLowerCase())?.id || null })),
    booster: boosterId ? String(boosterId) : null
  };
}
async function handleServer(req, me, path) {
  if (req.method === "GET") return json(await serverView());
  const b = await req.json().catch(() => ({})), d = await serverData(), keys = await serverKeys(), act = path.split("/").pop();
  const log = (item, note) => db.insert(auditLogs).values({ type: "CATALOG", item, admin: me, note });
  const seeOk = (v) => ["all", "member", "staff"].includes(v) || /^r:\d{17,20}$/.test(v) ? v : "all";
  let warn = "";
  if (act === "setup") {
    const list = Array.isArray(b.items) ? b.items.slice(0, 15) : [];
    for (const x of list) {
      const n = NEED_CH.find((y) => y[0] === x.key), r = NEED_ROLE.find((y) => y[0] === x.key);
      if (!n && !r) throw new HttpError(400, "Unknown setup item.");
      let id = isId2(String(x.id || "")) ? String(x.id) : "";
      if (x.make) id = n ? (await makeChannel(d, keys, { name: n[2], newCategory: n[3], see: n[4], write: n[0] === "staff_orders_channel_id" ? "all" : "staff", topic: n[5] })).id : (await makeRole(d, { name: r[2], color: r[3], mentionable: r[4] })).id;
      if (id && n && !d.channels.some((c) => String(c.id) === id)) throw new HttpError(400, "The bot can't see that channel.");
      if (id && r && r[0] !== "checkout_staff_role_id") { const x2 = d.roles.find((y) => String(y.id) === id); if (!x2) throw new HttpError(400, "That role no longer exists."); if ((BigInt(x2.permissions || 0) & (8n | 1n << 28n | 1n << 4n | 1n << 5n | 4n | 2n)) !== 0n) throw new HttpError(400, `${x2.name} has staff powers, so the bot must not give it to members. Choose another role.`); if (x2.position >= d.top && !x.make) warn = `Move the bot's role above ${x2.name} in Server Settings, Roles, or it can't give that role.`; }
      await saveNeed(x.key, id); keys[x.key] = id;
      await setupChanged(x.key).catch((e) => { warn = e instanceof HttpError ? e.message : "Saved, but the post couldn't be made yet."; });
      await log(`Server setup: ${(n || r)[1]}`, x.make ? "Made" : id ? "Chosen" : "Cleared");
    }
  } else if (act === "channel") {
    if (b.id) {
      const c = d.channels.find((x) => String(x.id) === String(b.id));
      if (!c) throw new HttpError(404, "That channel no longer exists.");
      const voice = c.type === 2, now = seeOf(c, d.guild, keys.verify_role_id, keys.checkout_staff_role_id), name = voice ? String(b.name || "").trim().slice(0, 90) : slug90(b.name);
      if (!name) throw new HttpError(400, "Type a name first.");
      if (name !== c.name && d.channels.some((x) => x !== c && x.type !== 4 && x.name === name)) throw new HttpError(409, "You already have a channel with that name.");
      const see = seeOk(b.see), write = b.write === "all" ? "all" : "staff", set = { name, ...voice ? {} : { topic: String(b.topic || "").slice(0, 1000) }, parent_id: isId2(String(b.category || "")) ? String(b.category) : null };
      if (see !== now.see || !voice && write !== now.write) {
        // Special permissions other people have (bots, single members) are kept.
        const fresh2 = overwrites(d, keys, see, voice ? "all" : write, voice), ids = new Set([...fresh2.map((o) => o.id), now.see.startsWith("r:") ? now.see.slice(2) : "", now.see === "member" ? String(keys.verify_role_id || "") : ""]);
        set.permission_overwrites = [...fresh2, ...(c.permission_overwrites || []).filter((o) => !ids.has(String(o.id)))];
      }
      const r = await discordSend("PATCH", `/channels/${c.id}`, set);
      if (!r.ok) throw dErr(r, "change the channel");
      Object.assign(c, r.data); await log(`Channel # ${name}`, "Edited");
    } else {
      const c = await makeChannel(d, keys, { name: b.name, type: b.type === "voice" ? "voice" : "text", category: b.category, newCategory: b.newCategory, see: seeOk(b.see), write: b.write === "all" || b.type === "voice" ? "all" : "staff", topic: b.topic });
      await log(`Channel # ${c.name}`, "Made");
      if (b.panel) { try { const [row] = await db.select().from(botMessages).where(eq7(botMessages.id, Number(b.panel))).limit(1); if (row) await postCopy(row, c.id, d.guild, me); } catch (e) { warn = `The channel was made, but the panel couldn't be posted: ${e.message}`; } }
      d.made = c;
    }
  } else if (act === "move") {
    // order: the ids in their new order. With id and cat, that channel also goes into that category; who can see it stays the same.
    const want = [...new Set((Array.isArray(b.order) ? b.order : []).map(String))].slice(0, 500), c = b.id ? d.channels.find((x) => String(x.id) === String(b.id)) : null;
    if (b.id && !c) throw new HttpError(404, "That channel no longer exists.");
    const cat = c ? String(b.cat || "") : "", byPos = (x, y) => x.position - y.position || (BigInt(x.id) < BigInt(y.id) ? -1 : 1);
    if (cat && !d.channels.some((x) => x.type === 4 && String(x.id) === cat)) throw new HttpError(404, "That category no longer exists.");
    const old = d.channels.filter((x) => !c ? x.type === 4 : x === c || x.type !== 4 && String(x.parent_id || "") === cat && (x.type === 2) === (c.type === 2)).sort(byPos);
    // Anything made in Discord since the page was opened keeps its place at the end.
    const L = [...want.map((id) => old.find((x) => String(x.id) === id)).filter(Boolean), ...old.filter((x) => !want.includes(String(x.id)))];
    if (c && !want.includes(String(c.id)) || !want.length) throw new HttpError(400, "That move didn't work. Reload the page and try again.");
    const into = c && String(c.parent_id || "") !== cat;
    const r = await discordSend("PATCH", `/guilds/${d.guild}/channels`, L.map((x, k) => ({ id: String(x.id), position: k, ...x === c && into ? { parent_id: cat || null, lock_permissions: false } : {} })));
    if (!r.ok) throw dErr(r, c ? "move the channel" : "move the category");
    L.forEach((x, k) => x.position = k); if (into) { c.parent_id = cat || null; await log(`Channel # ${c.name}`, "Moved to another category"); }
  } else if (act === "channel-delete") {
    const c = d.channels.find((x) => String(x.id) === String(b.id));
    if (!c) throw new HttpError(404, "That channel no longer exists.");
    if (String(b.confirm || "").trim().replace(/^#\s*/, "") !== c.name) throw new HttpError(400, "That doesn't match the channel name.");
    const r = await discordSend("DELETE", `/channels/${c.id}`);
    if (!r.ok) throw dErr(r, "delete the channel");
    for (const n of NEED_CH) if (keys[n[0]] === String(c.id)) await setSetting(n[0], "");
    await db.update(botMessages).set({ messageId: null, postedAt: null }).where(eq7(botMessages.channelId, String(c.id)));
    d.channels = d.channels.filter((x) => x !== c); await log(`Channel # ${c.name}`, "Deleted");
  } else if (act === "role") {
    const btns = parseJson(keys.role_buttons, {}), color = /^#[0-9a-f]{6}$/i.test(b.color || "") ? parseInt(b.color.slice(1), 16) : 0;
    let role;
    if (b.id) {
      const r0 = d.roles.find((x) => String(x.id) === String(b.id));
      if (!r0) throw new HttpError(404, "That role no longer exists.");
      const n = String(b.name || r0.name).trim().slice(0, 90);
      if (d.roles.some((x) => x !== r0 && x.name.toLowerCase() === n.toLowerCase())) throw new HttpError(409, "You already have a role with that name.");
      const r = await discordSend("PATCH", `/guilds/${d.guild}/roles/${r0.id}`, { ...r0.managed ? {} : { name: n }, color, hoist: !!b.hoist, mentionable: !!b.mentionable });
      if (!r.ok) throw dErr(r, "change the role");
      Object.assign(r0, r.data); role = { id: String(r0.id), name: r0.name }; await log(`Role ${n}`, "Edited");
    } else { role = await makeRole(d, { name: b.name, color, hoist: b.hoist, mentionable: b.mentionable }); await log(`Role ${role.name}`, "Made"); }
    const want = isId2(String(b.button || "")) ? String(b.button) : null, old = btns[role.id], r0 = d.roles.find((x) => String(x.id) === role.id);
    if (want && (BigInt(r0.permissions || 0) & ~(P.view | P.send | P.history | P.react | P.embed | P.files | P.connect | P.speak)) !== 0n && !b.sure) throw new HttpError(400, `${role.name} has extra permissions, so members shouldn't get it from a button.`);
    if (old && (!want || old.c !== want)) { await discordSend("DELETE", `/channels/${old.c}/messages/${old.m}`).catch(() => {}); delete btns[role.id]; }
    if (want && (!old || old.c !== want)) {
      const r = await discordSend("POST", `/channels/${want}/messages`, box90({ title: role.name, date: false, parts: [`Press the button to get the <@&${role.id}> role. Press it again to remove it.`], buttons: [btn90(`Get ${role.name}`, `rolebtn:${role.id}`, 1)] }));
      if (r.ok) btns[role.id] = { c: want, m: String(r.data.id) }; else warn = `The role is saved, but the button couldn't be posted: ${discordError(r)}`;
    }
    keys.role_buttons = JSON.stringify(btns); await setSetting("role_buttons", keys.role_buttons);
  } else if (act === "role-delete") {
    const r0 = d.roles.find((x) => String(x.id) === String(b.id));
    if (!r0) throw new HttpError(404, "That role no longer exists.");
    if (r0.managed) throw new HttpError(400, "Discord or an app made this role, so it can't be deleted here.");
    if (String(b.confirm || "").trim() !== r0.name) throw new HttpError(400, "That doesn't match the role name.");
    const r = await discordSend("DELETE", `/guilds/${d.guild}/roles/${r0.id}`);
    if (!r.ok) throw dErr(r, "delete the role");
    for (const n of NEED_ROLE) if (keys[n[0]] === String(r0.id)) await setSetting(n[0], "");
    const btns = parseJson(keys.role_buttons, {}), old = btns[r0.id];
    if (old) { await discordSend("DELETE", `/channels/${old.c}/messages/${old.m}`).catch(() => {}); delete btns[r0.id]; await setSetting("role_buttons", JSON.stringify(btns)); }
    d.roles = d.roles.filter((x) => x !== r0); await log(`Role ${r0.name}`, "Deleted");
  } else throw new HttpError(404, "Not found");
  return json({ ...await serverView(d), warn, made: d.made || null });
}
// The same panel in another channel, as its own post.
async function postCopy(row, channelId, guildId, me) {
  const [copy] = await db.insert(botMessages).values({ name: row.name, kind: row.kind, channelId, guildId, data: row.data, sticky: false, createdBy: me }).returning();
  try { await publishMessage(copy); } catch (e) { await db.delete(botMessages).where(eq7(botMessages.id, copy.id)); throw e; }
  return copy;
}
async function handlePanelCopy(req, me) {
  const b = await req.json().catch(() => ({})), [row] = await db.select().from(botMessages).where(eq7(botMessages.id, Number(b.id) || 0)).limit(1);
  if (!row) throw new HttpError(404, "That panel no longer exists.");
  if (!isId2(String(b.channelId || ""))) throw new HttpError(400, "Choose a channel.");
  const { guildId } = await guildOfChannel(String(b.channelId));
  await postCopy(row, String(b.channelId), guildId, me);
  await db.insert(auditLogs).values({ type: "CATALOG", item: `Discord message: ${row.name}`, admin: me, note: "Posted in another channel" });
  return json({ ok: true });
}
// Once, after the update: the old stock lists become the new stock channel.
async function upgrade90() {
  if (await getSetting("mig_v90")) return;
  await setSetting("mig_v90", "1");
  const s = await getMany(["stock_boards", "stock_state", "stock_channel_id", "restock_channel_id", "restock_role_id", "stock_role_id", "verify_role_id"]);
  const b = parseJson(s.stock_boards, {}), posts = parseJson(s.stock_state, {}).posts || {};
  if (!s.stock_channel_id) { const ch = b.rows?.[0]?.channelId || s.restock_channel_id; if (isId2(ch)) { await setSetting("stock_channel_id", ch); if (b.sold === false) await setSetting("stock_sold", "0"); await setSetting("stock90", JSON.stringify({ last: (await db.select({ id: auditLogs.id }).from(auditLogs).orderBy(desc3(auditLogs.id)).limit(1))[0]?.id || 0 })); } }
  if (!s.stock_role_id && isId2(s.restock_role_id) && s.restock_role_id !== s.verify_role_id) await setSetting("stock_role_id", s.restock_role_id);
  for (const [k, p] of Object.entries(posts).slice(0, 10)) await discordSend("DELETE", `/channels/${k.split("|")[0]}/messages/${p.id}`).catch(() => {});
  await setSetting("stock_state", ""); await setSetting("stock_boards", "");
}

// ============================================================================
// v92: ticket rules. Questions close after 12 quiet hours, delivered orders after 24.
// ============================================================================
async function ticketRules() {
  const s = await getMany(["ticket_quiet_hours", "ticket_done_hours"]), n = (v, d) => v == null || v === "" || !Number.isFinite(Number(v)) ? d : Number(v);
  return { quiet: n(s.ticket_quiet_hours, 12), done: n(s.ticket_done_hours, 24) };
}
// Who wrote last in a ticket. Replies sent from the Vault come from the bot, so they are remembered in the ticket's note.
async function ticketTalk(t, note) {
  const r = await discordGet(`/channels/${t.threadId}/messages?limit=50`);
  if (r.status === 404) return { gone: true };
  if (r.status !== 200 || !Array.isArray(r.data)) return null;
  const at = (f) => { const m = r.data.find((x) => !x.author?.bot && (x.type === 0 || x.type === 19) && f(String(x.author?.id))); return m ? snowflakeMs(String(m.id)) : 0; };
  return { customer: Math.max(at((id) => id === t.userId), note.c || 0), staff: Math.max(at((id) => id !== t.userId), note.v || 0), last: (() => { const m = r.data.find((x) => String(x.id) !== note.st); return m ? snowflakeMs(String(m.id)) : new Date(t.createdAt).getTime(); })() };
}
var ticketNotes = async () => await getJsonSetting("ticket_notes", {}).catch(() => ({})) || {};
async function noteTicket(id, patch) { const all = await ticketNotes(); all[id] = { ...all[id] || {}, ...patch }; await setSetting("ticket_notes", JSON.stringify(all)); }
async function ticketRulesRun() {
  const R = await ticketRules(), H = 36e5, now = Date.now();
  if (!R.quiet && !R.done) return 0;
  const open = await db.select({ t: tickets, order: shopOrders }).from(tickets).leftJoin(shopOrders, eq8(shopOrders.ticketId, tickets.id)).where(eq8(tickets.status, "open")).orderBy(asc4(tickets.id)).limit(300);
  const all = await ticketNotes(), before = JSON.stringify(all);
  for (const k of Object.keys(all)) if (!open.some((x) => String(x.t.id) === k)) delete all[k];
  let looked = 0, closed = 0;
  for (const { t, order } of open) {
    if (looked >= 6 || closed >= 1) break;
    const ask = (t.kind === "inquiry" || t.kind === "concern") && R.quiet > 0, sent = order && order.status === "completed" && R.done > 0;
    const n = all[t.id] || {};
    if (!ask && !sent || !t.threadId || now < (n.next || 0) || now - new Date(t.createdAt).getTime() < H) continue;
    looked++;
    const talk = await ticketTalk(t, n).catch(() => null);
    if (!talk) { n.next = now + H; all[t.id] = n; continue; }
    if (talk.gone) { await closeTicket(t.id, "Automatic").catch((e) => console.error("close gone ticket", t.id, e)); closed++; continue; }
    // The customer is waiting for an answer: never closed.
    if (talk.customer > talk.staff && !(sent && talk.customer <= (flowOf(order)?.at || 0))) { n.next = now + H; all[t.id] = n; continue; }
    if (sent) {
      const from = Math.max(flowOf(order)?.at || talk.last, talk.staff, talk.customer), due = from + R.done * H;
      if (now < due) { n.next = Math.min(due, now + 6 * H); all[t.id] = n; continue; }
      await closeTicket(t.id, `automatic, ${R.done} hours after delivery`).then(() => { closed++; delete all[t.id]; }).catch((e) => { console.error("auto close", t.id, e); all[t.id] = { ...n, next: now + 6 * H }; });
      continue;
    }
    if (!talk.staff) { n.next = now + H; all[t.id] = n; continue; }
    const due = talk.staff + R.quiet * H, warnAt = due - (R.quiet > 1 ? H : 0);
    if (n.warned !== talk.staff) {
      if (now < warnAt) { n.next = warnAt; all[t.id] = n; continue; }
      const end = Math.max(due, now + H), h = Math.max(1, Math.round((now - talk.staff) / H));
      const word = t.kind === "concern" ? "concern" : "question", vars = { kind: word, hours: String(h), ticket: `${word === "concern" ? "Concern" : "Question"} #${t.id}`, time_left: `<t:${Math.floor(end / 1e3)}:R>` };
      const need = { k: "need", id: `tk:need:${t.id}` }, view = { k: "view", url: threadUrl(await shopGuildId(), t.threadId) };
      // By DM, so only the customer gets the button. In the ticket if their DMs are closed.
      const ok = await dmUser(t.userId, await tpl91("quiet", vars, { buttons: [need, view] })).catch(() => false) || (await discordSend("POST", `/channels/${t.threadId}/messages`, await tpl91("quiet", vars, { ping: `<@${t.userId}>`, users: [t.userId], buttons: [need] }))).ok;
      all[t.id] = ok ? { ...n, warned: talk.staff, end, next: end } : { ...n, next: now + H };
      continue;
    }
    if (now < (n.end || 0)) continue;
    await closeTicket(t.id, `automatic, no reply for ${R.quiet} hours`).then(() => { closed++; delete all[t.id]; }).catch((e) => { console.error("auto close", t.id, e); all[t.id] = { ...n, next: now + 6 * H }; });
  }
  // Notes written while this ran (a Vault reply) are kept.
  if (JSON.stringify(all) !== before) { const cur = await ticketNotes(); for (const [k, v] of Object.entries(cur)) if (all[k]) { if ((v.v || 0) > (all[k].v || 0)) { all[k].v = v.v; all[k].w = v.w; } if ((v.c || 0) > (all[k].c || 0)) all[k].c = v.c; } await setSetting("ticket_notes", JSON.stringify(all)); }
  return closed;
}
// Shops that only had a ticket alerts channel keep getting their order steps there.
async function moveAlerts92() {
  if (await getSetting("mig_alerts_v92")) return;
  const s = await getMany(["staff_orders_channel_id", "ticket_alert_channel_id"]);
  if (!isId2(s.staff_orders_channel_id) && isId2(s.ticket_alert_channel_id)) await setSetting("staff_orders_channel_id", s.ticket_alert_channel_id);
  await setSetting("mig_alerts_v92", "1");
}
// What the bot still needs in a channel, in Discord's own words.
var PERM_NAMES = [["view", "View Channel"], ["send", "Send Messages"], ["embed", "Embed Links"], ["history", "Read Message History"]], PERM_THREADS = [["privThread", "Create Private Threads"], ["threadSend", "Send Messages in Threads"], ["manageThreads", "Manage Threads"]];
function botMissing(d, id, key) {
  const c = d.channels.find((x) => String(x.id) === String(id));
  if (!c || !d.me) return [];
  const mine = new Set([d.guild, ...(d.me.roles || []).map(String)]), uid = String(d.me.user?.id || "");
  let p = d.roles.filter((r) => mine.has(String(r.id))).reduce((a, r) => a | BigInt(r.permissions || 0), 0n);
  if (p & 8n) return [];
  const O = c.permission_overwrites || [], use = (L) => { let no = 0n, yes = 0n; for (const o of L) { no |= BigInt(o.deny || 0); yes |= BigInt(o.allow || 0); } p = p & ~no | yes; };
  use(O.filter((o) => String(o.id) === d.guild)); use(O.filter((o) => String(o.id) !== d.guild && mine.has(String(o.id)))); use(O.filter((o) => String(o.id) === uid));
  return [...PERM_NAMES, ...key === "ticket_channel_checkout" ? PERM_THREADS : []].filter(([k]) => !(p & P[k])).map(([, n]) => n);
}

// ============================================================================
// v105: spam protection. Off until it's turned on in the Vault (Discord, Spam protection).
// 1. Invite links: Discord's own AutoMod blocks them before anyone sees them.
// 2. The same message in 3 or more channels: the bot mutes the sender and deletes it everywhere.
// 3. Trap channel: whoever writes there is muted, and their messages of the last 10 minutes are deleted.
// Members are only muted, never banned automatically: hacked accounts are often real customers.
// ============================================================================
var GUARD_DEFAULT = { on: false, links: true, same: true, trap: true, mute: 24, allow: "", rule: "", own: [] };
var guardCfg = async () => ({ ...GUARD_DEFAULT, ...await getJsonSetting("guard", {}).catch(() => ({})) || {} });
var GUARD_PERMS = [[1n << 5n, "Manage Server", "to block invite links"], [1n << 40n, "Timeout Members", "to mute spammers"], [1n << 2n, "Ban Members", "for the Ban button"], [P.manageMsg, "Manage Messages", "to delete spam"]];
// (?i) = capital letters don't matter. Links to messages in this server (discord.com/channels) are fine.
var INVITE_PATTERNS = ["(?i)discord\\s?\\.\\s?gg\\s?/\\s?[a-z0-9-]{2,}", "(?i)discord(?:app)?\\s?\\.\\s?com\\s?/\\s?invite\\s?/\\s?[a-z0-9-]{2,}", "(?i)(?:dsc\\.gg|discord\\.me|invite\\.gg|disboard\\.org/server/join)/[a-z0-9-]{2,}"];
var inviteCode = (v) => (/(?:discord\.gg|discord(?:app)?\.com\/invite)\/([a-z0-9-]{2,40})/i.exec(String(v || "")) || [])[1] || "";
var muteText = (h) => h >= 168 ? "7 days" : h >= 48 ? `${h / 24} days` : h === 1 ? "1 hour" : `${h} hours`;
var DEFAULT_INVITE = "https://discord.gg/zyQ7qDM5mC"; // the same as in public/assets/site.js
var GUARD_NOTE = "Invite links to other servers aren't allowed here. Was this a mistake? Open a ticket.";
// This server's own invites always work.
async function ownInvites(guild) {
  const [inv, van] = await Promise.all([discordGet(`/guilds/${guild}/invites`).catch(() => null), getSetting("discord_invite")]);
  if (inv?.status !== 200 || !Array.isArray(inv.data)) return null;
  const list = [...inv.data].sort((a, b) => (Number(b.max_age === 0) - Number(a.max_age === 0)) || (b.uses || 0) - (a.uses || 0)).map((x) => String(x.code));
  return [...new Set([inviteCode(van), inviteCode(DEFAULT_INVITE), ...list].filter(Boolean))].slice(0, 25).sort();
}
// Makes or updates the AutoMod rule. Returns "" when it's fine, or what went wrong.
async function guardRule(c, guild) {
  const want = c.on && c.links, k = await getMany(["mod_alerts_channel_id", "checkout_staff_role_id", "partner_role_id"]), path = `/guilds/${guild}/auto-moderation/rules`;
  if (!want) { if (c.rule) { const r = await discordSend("PATCH", `${path}/${c.rule}`, { enabled: false }); if (r.status === 404) c.rule = ""; } return ""; }
  const codes = [...new Set([...c.own || [], ...String(c.allow || "").split(/[\s,]+/).map((x) => inviteCode(x) || (/^[a-z0-9-]{2,40}$/i.test(x) ? x : "")).filter(Boolean)])].slice(0, 45);
  const body = {
    name: "seershop: invite links", event_type: 1, trigger_type: 1, enabled: true,
    trigger_metadata: { regex_patterns: INVITE_PATTERNS, allow_list: codes.flatMap((x) => [`*discord.gg/${x}*`, `*discord.com/invite/${x}*`]) },
    actions: [{ type: 1, metadata: { custom_message: GUARD_NOTE } }, ...isId2(k.mod_alerts_channel_id) ? [{ type: 2, metadata: { channel_id: k.mod_alerts_channel_id } }] : [], { type: 3, metadata: { duration_seconds: Math.min(168, c.mute) * 3600 } }],
    exempt_roles: [k.checkout_staff_role_id, k.partner_role_id].filter(isId2), exempt_channels: []
  };
  let r = c.rule ? await discordSend("PATCH", `${path}/${c.rule}`, body) : null;
  if (!r || r.status === 404) r = await discordSend("POST", path, body);
  if (r.ok && r.data?.id) { c.rule = String(r.data.id); return ""; }
  console.error("automod rule", r.status, JSON.stringify(r.data || {}).slice(0, 300));
  return r.status === 403 ? "The bot needs Manage Server and Timeout Members to block invite links." : `Discord didn't accept the invite link rule: ${r.data?.message || `error ${r.status}`}`;
}
var trapBox = () => tpl91("trap", {}, { date: false, color: 0xff5a7a });
// Everything the Vault page shows.
async function guardView(note = "") {
  const c = await guardCfg(), d = await serverData(), k = await getMany(["mod_alerts_channel_id", "trap_channel_id", "partner_role_id", "verify_channel_id"]);
  const me = await discordGet(`/guilds/${d.guild}/members/${d.botId}`).catch(() => null), app = await discordGet("/applications/@me").catch(() => null), mine = new Set([d.guild, ...(me?.data?.roles || []).map(String)]);
  const bits = d.roles.filter((r) => mine.has(String(r.id))).reduce((a, r) => a | BigInt(r.permissions || 0), 0n), has = (b) => (bits & 8n) !== 0n || (bits & b) !== 0n;
  const ch = (id) => { const x = d.channels.find((y) => String(y.id) === String(id)); return x ? { id: String(x.id), name: String(x.name) } : null; }, flags = Number(app?.data?.flags || 0);
  return {
    ok: true, mention: await mentionView(d, has), on: c.on, links: c.links, same: c.same, trap: c.trap, mute: c.mute, allow: c.allow || "", ruleOn: !!c.rule, note,
    perms: GUARD_PERMS.map(([b, name, why]) => ({ name, why, ok: has(b) })), content: (flags & (1 << 18 | 1 << 19)) !== 0,
    alerts: ch(k.mod_alerts_channel_id), trapCh: ch(k.trap_channel_id), partner: d.roles.some((r) => String(r.id) === k.partner_role_id) ? k.partner_role_id : "",
    roles: d.roles.filter((r) => !r.managed && String(r.id) !== d.guild).sort((a, b) => b.position - a.position).map((r) => ({ id: String(r.id), name: String(r.name) })),
    invite: d.botId ? `https://discord.com/oauth2/authorize?client_id=${d.botId}&permissions=${361045814288n | GUARD_PERMS.reduce((a, [b]) => a | b, 0n)}&scope=bot+applications.commands` : null
  };
}
async function handleGuard(req, me) {
  if (req.method === "GET") return json(await guardView());
  const b = await req.json().catch(() => ({})), c = await guardCfg(), was = c.on;
  if (b.mention) {
    const m = await mentionCfg(), x = b.mention;
    if (typeof x.on === "boolean") m.on = x.on;
    if (x.sec !== undefined) m.sec = MENTION_SECS.includes(Number(x.sec)) ? Number(x.sec) : 30;
    if (x.text !== undefined) m.text = str(x.text, "Message", 150);
    await setSetting("mention_rule", JSON.stringify(m)); await mentionRule(true);
    await db.insert(auditLogs).values({ type: "CATALOG", item: "Staff mentions", admin: me, note: m.on ? `Blocked, ${m.sec} seconds timeout` : "Allowed" });
    return json(await guardView());
  }
  for (const k of ["on", "links", "same", "trap"]) if (typeof b[k] === "boolean") c[k] = b[k];
  if (b.mute !== undefined) c.mute = [1, 6, 24, 72, 168].includes(Number(b.mute)) ? Number(b.mute) : 24;
  if (typeof b.allow === "string") c.allow = b.allow.slice(0, 2e3);
  const d = await serverData(), keys = await serverKeys();
  if (b.makePartner) await setSetting("partner_role_id", await (async () => {
    // Accepted partners have their own role. This one is only for people who may post invite links.
    const badge = await getSetting("partner_badge_id"), free = (n) => d.roles.find((r) => r.name.toLowerCase() === n && String(r.id) !== badge), has = free("partner") || free("can post invites");
    return String((has || await makeRole(d, { name: d.roles.some((r) => r.name.toLowerCase() === "partner") ? "Can post invites" : "Partner", color: 0xa78bfa })).id);
  })());
  else if (typeof b.partner === "string") await setSetting("partner_role_id", isId2(b.partner) ? b.partner : "");
  let note = "";
  if (c.on) {
    const have = (id) => isId2(id) && d.channels.some((x) => String(x.id) === id), byName = (n) => d.channels.find((x) => x.type === 0 && x.name === n), cat = (id) => String(d.channels.find((x) => String(x.id) === id)?.parent_id || "");
    if (!have(await getSetting("mod_alerts_channel_id"))) {
      const home = cat(keys.staff_orders_channel_id), x = byName("mod-alerts") || await makeChannel(d, keys, { name: "mod-alerts", category: home, newCategory: home ? "" : "Staff", see: "staff", write: "all", topic: "Spam that was stopped. Only staff can see this." });
      await setSetting("mod_alerts_channel_id", String(x.id));
    }
    if (c.trap && !have(await getSetting("trap_channel_id"))) {
      const x = byName("do-not-write-here") || await makeChannel(d, keys, { name: "do-not-write-here", category: cat(await getSetting("verify_channel_id")), see: "all", write: "all", topic: "This channel catches spam accounts. Don't write here." });
      // Everyone must be able to write here, also new accounts that haven't agreed to the terms yet.
      await discordSend("PUT", `/channels/${x.id}/permissions/${d.guild}`, { type: 0, allow: String(P.view | P.send | P.history), deny: "0" });
      await setSetting("trap_channel_id", String(x.id));
    }
    const own = await ownInvites(d.guild); if (own) c.own = own;
    // From this moment on; what was written before isn't judged.
    if (!was) { await setSetting("guard_seen", JSON.stringify(Object.fromEntries(d.channels.filter((x) => x.last_message_id).map((x) => [String(x.id), String(x.last_message_id)])))); await setSetting("guard_state", ""); }
  }
  note = await guardRule(c, d.guild);
  await setSetting("guard", JSON.stringify(c));
  await mentionRule().catch((e) => console.error("mention rule", e));
  await keepPost("trap_msg", c.on && c.trap ? await getSetting("trap_channel_id") : null, trapBox).catch((e) => console.error("trap post", e));
  await db.insert(auditLogs).values({ type: "CATALOG", item: "Spam protection", admin: me, note: c.on ? `On: ${[c.links && "invite links", c.same && "same message in many channels", c.trap && "trap channel"].filter(Boolean).join(", ") || "nothing chosen"}` : "Off" });
  return json(await guardView(note));
}
// What makes two messages the same: the text (or link) and the files. Short everyday words don't count.
function spamKey(m) {
  const text = String(m.content || "").toLowerCase().replace(/\s+/g, " ").trim(), files = (m.attachments || []).map((a) => `${a.filename}:${a.size}`).sort().join("|");
  if (!files && text.length < 12 && !/https?:|discord\.gg/.test(text)) return "";
  return createHash3("sha256").update(`${text}#${files}`).digest("hex").slice(0, 10);
}
var timeId = (at) => String(BigInt(Math.max(0, at - 14200704e5)) << 22n);
// Every minute. Returns true when it did a lot, so the rest of this minute's work waits for the next one (free plan: 50 requests).
async function guardRun(minute) {
  const c = await guardCfg();
  if (!c.on || !c.same && !c.trap && !c.links) return false;
  const guild = await shopGuildId(), k = await getMany(["mod_alerts_channel_id", "trap_channel_id", "staff_orders_channel_id", "checkout_staff_role_id", "staff_people"]);
  let used = 2;
  if (minute === 7 && c.links) { const own = await ownInvites(guild); used++; if (own && own.join() !== (c.own || []).join()) { c.own = own; await guardRule(c, guild); await setSetting("guard", JSON.stringify(c)); used++; } }
  const list = await discordGet(`/guilds/${guild}/channels`).catch(() => null);
  if (list?.status !== 200 || !Array.isArray(list.data)) return false;
  const text = list.data.filter((x) => (x.type === 0 || x.type === 5) && x.last_message_id), raw = await getSetting("guard_seen"), seen = parseJson(raw, {}) || {};
  if (!raw) { await setSetting("guard_seen", JSON.stringify(Object.fromEntries(text.map((x) => [x.id, String(x.last_message_id)])))); return false; }
  const now = Date.now(), old = timeId(now - 6e5), after = (x) => seen[x.id] && BigInt(seen[x.id]) > BigInt(old) ? seen[x.id] : old, alerts = k.mod_alerts_channel_id, trap = c.trap ? k.trap_channel_id : "";
  const rank = (x) => String(x.id) === trap ? 0 : String(x.id) === alerts ? 1 : 2;
  const changed = text.filter((x) => String(x.id) !== k.staff_orders_channel_id && BigInt(x.last_message_id) > BigInt(seen[x.id] || 0) && BigInt(x.last_message_id) > BigInt(old)).sort((a, b) => rank(a) - rank(b) || (BigInt(b.last_message_id) > BigInt(a.last_message_id) ? 1 : -1));
  const st = { r: [], hit: {}, del: [], ...parseJson(await getSetting("guard_state"), {}) || {} }, before = JSON.stringify([seen, st]);
  if (!changed.length && !st.del.length) return false;
  const bad = new Map(), links = [];
  for (const x of changed.slice(0, 9)) {
    const r = await discordGet(`/channels/${x.id}/messages?limit=100&after=${after(x)}`).catch(() => null); used++;
    if (!r || r.status === 429 || r.status >= 500) break;
    seen[x.id] = String(x.last_message_id);
    for (const m of Array.isArray(r.data) ? r.data : []) {
      const u = String(m.author?.id || "");
      if (BigInt(m.id) > BigInt(seen[x.id])) seen[x.id] = String(m.id);
      if (String(x.id) === alerts) { if (m.type === 24) links.push(m); continue; }
      if (!u || m.author?.bot || m.webhook_id || m.type !== 0 && m.type !== 19 || st.r.some((y) => y.m === m.id)) continue;
      const one = { u, n: String(m.author.username || ""), c: String(x.id), m: String(m.id), h: spamKey(m), t: now };
      st.r.push(one);
      if (String(x.id) === trap) bad.set(u, { why: "trap", n: one.n });
    }
  }
  st.r = st.r.filter((y) => now - y.t < 6e5).slice(-400);
  for (const [u, at] of Object.entries(st.hit)) if (now - at.t > 36e5) delete st.hit[u];
  if (c.same) {
    const g = new Map();
    for (const y of st.r) if (y.h) { const id = `${y.u}:${y.h}`; g.set(id, (g.get(id) || new Set()).add(y.c)); }
    for (const [id, chans] of g) { const [u, h] = id.split(":"); if (chans.size >= 3 && !bad.has(u)) bad.set(u, { why: "same", h, n: st.r.find((y) => y.u === u).n, chans: chans.size }); }
  }
  // Already muted: only what's left of their spam in channels that weren't read yet.
  for (const y of st.r) { const x = st.hit[y.u]; if (x && (!x.h || x.h === y.h)) st.del.push([y.c, y.m]); }
  const people = new Set((parseJson(k.staff_people, []) || []).map((x) => String(x?.id)));
  let n = 0;
  for (const [u, w] of bad) {
    if (st.hit[u] || people.has(u) || n >= 3) continue;
    const m = await discordGet(`/guilds/${guild}/members/${u}`).catch(() => null); used++;
    if (m?.data?.user?.bot || (m?.data?.roles || []).map(String).includes(k.checkout_staff_role_id)) continue;
    n++;
    const mine = st.r.filter((y) => y.u === u && (w.why === "trap" || y.h === w.h));
    st.hit[u] = { t: now, h: w.why === "trap" ? "" : w.h };
    const mute = m?.status === 200 ? await discordSend("PATCH", `/guilds/${guild}/members/${u}`, { communication_disabled_until: new Date(now + c.mute * 36e5).toISOString() }) : { ok: false, status: 404 }; used += 2;
    st.del.push(...mine.map((y) => [y.c, y.m]));
    const joined = Date.parse(m?.data?.joined_at || ""), where = new Set(mine.map((y) => y.c)).size;
    await guardAlert(alerts, { u, name: w.n, joined, what: w.why === "trap" ? `Wrote in <#${trap}>${where > 1 ? ` and ${where - 1} more channel${where === 2 ? "" : "s"}` : ""}` : `The same message in ${w.chans} channels`, did: `${mute.ok ? `Muted for ${muteText(c.mute)}` : mute.status === 404 ? "They already left the server" : "**The bot couldn't mute them.** Their role is higher than the bot's role, or Timeout Members is off"}, ${mine.length} message${mine.length === 1 ? "" : "s"} deleted.`, ping: true });
    if (mute.ok) { await dmUser(u, await tpl91("muted", { how_long: muteText(c.mute), reason: w.why === "trap" ? "You wrote in a channel that catches spam accounts." : "The same message was sent in many channels." })).catch(() => {}); used += 2; }
  }
  // Discord's own AutoMod posts become one alert with buttons.
  const told = new Set();
  for (const m of links.slice(0, 4)) {
    const u = String(m.author?.id || ""), said = String(m.embeds?.[0]?.description || "").replace(/`/g, "'"), chId = String((m.embeds?.[0]?.fields || []).find((f) => f.name === "channel_id")?.value || "");
    if (!told.has(u) && !st.hit[u]) {
      const g = await discordGet(`/guilds/${guild}/members/${u}`).catch(() => null); used += 2;
      if (!await guardAlert(alerts, { u, name: m.author?.username, joined: Date.parse(g?.data?.joined_at || ""), what: `Invite link${isId2(chId) ? ` in <#${chId}>` : ""}, blocked before anyone saw it${said ? `\n\`${cut(said, 200)}\`` : ""}`, did: `Muted for ${muteText(c.mute)}.`, ping: false })) continue;
      told.add(u); st.hit[u] = { t: now, h: "link" };
    }
    await discordSend("DELETE", `/channels/${alerts}/messages/${m.id}`).catch(() => {}); used++;
  }
  // Deleting, a few channels at a time.
  const gone = new Map(); for (const [ch, m] of st.del) gone.set(ch, (gone.get(ch) || new Set()).add(m));
  st.del = [];
  for (const [ch, ids] of gone) {
    const L = [...ids].slice(0, 100);
    if (used > 34) { st.del.push(...L.map((m) => [ch, m])); continue; }
    const r = await (L.length > 1 ? discordSend("POST", `/channels/${ch}/messages/bulk-delete`, { messages: L }) : discordSend("DELETE", `/channels/${ch}/messages/${L[0]}`)).catch(() => null); used++;
    if (!r || r.status === 429 || r.status >= 500) st.del.push(...L.map((m) => [ch, m]));
    else st.r = st.r.filter((y) => !ids.has(y.m));
  }
  st.del = st.del.slice(-300);
  if (JSON.stringify([seen, st]) !== before) { await setSetting("guard_seen", JSON.stringify(seen)); await setSetting("guard_state", JSON.stringify(st)); }
  return used > 15;
}
async function guardAlert(ch, { u, name, joined, what, did, ping }) {
  if (!isId2(ch)) return false;
  const who = ping ? await staffPing("all") : { text: "", users: [], roles: [] };
  const r = await discordSend("POST", `/channels/${ch}/messages`, box90({ ping: who.text, users: who.users, roles: who.roles, title: ping ? "Spam stopped" : "Invite link blocked", color: 0xff5a7a, parts: [`**Member:** <@${u}> (@${md(name)})\n**What:** ${what}${joined ? `\n**Joined:** <t:${Math.floor(joined / 1e3)}:R>` : ""}`, `**Done already:** ${did}`], buttons: [btn90("Ban", `gd:ban:${u}`, 4), btn90("It was a mistake, unmute", `gd:ok:${u}`)] }));
  return r.ok;
}
// Ban and unmute, under an alert.
async function handleGuardButtons(i, context) {
  const id = i.data?.custom_id || "";
  if (i.type !== 3 || !id.startsWith("gd:")) return null;
  const [, act, u, msg] = id.split(":"), user = i.member?.user || i.user, by = String(user?.global_name || user?.username || "Staff"), ch = String(i.channel_id || i.channel?.id || "");
  if (!isStaffMember(i, (await ticketSettings()).staffRoleId)) return privBox(box90({ priv: true, color: AMBER90, parts: ["Only staff can do this."] }));
  if (act === "back") return Response.json({ type: 7, data: box90({ priv: true, parts: ["Nothing was changed."] }) });
  if (act === "ban") return privBox(box90({ priv: true, title: "Ban this member?", color: AMBER90, parts: [`<@${u}> can't come back, and their messages from the last 24 hours are deleted.\n\nIf this is a customer whose account was hacked, unmute them instead when they have it back.`], buttons: [btn90("Yes, ban", `gd:banok:${u}:${i.message?.id || ""}`, 4), btn90("Go back", "gd:back")] }));
  const guild = String(i.guild_id || await shopGuildId()), done = async (m, line) => {
    const x = await discordGet(`/channels/${ch}/messages/${m}`).catch(() => null);
    if (x?.status !== 200) return;
    const body = withoutRows({ flags: COMPONENTS_V2, ...x.data }), box = body.components.find((c) => c.type === 17);
    if (box) box.components.splice(Math.max(1, box.components.length - 1), 0, { type: 10, content: line }, { type: 14, divider: true, spacing: 1 });
    await discordSend("PATCH", `/channels/${ch}/messages/${m}`, body).catch(() => {});
  };
  const log = (note) => db.insert(auditLogs).values({ type: "CATALOG", item: "Spam protection", admin: by, note });
  if (act === "banok") {
    context.waitUntil((async () => {
      const r = await discordSend("PUT", `/guilds/${guild}/bans/${u}`, { delete_message_seconds: 86400 });
      if (r.ok) { await done(msg, `**Banned by** ${md(by)}`); await log(`Banned ${u}`); }
      await editOriginalData(i, box90({ priv: true, color: r.ok ? GREEN90 : AMBER90, parts: [r.ok ? `<@${u}> is banned.` : r.status === 403 ? "The bot isn't allowed to ban them. Give its role Ban Members, and move it above their role in Server Settings, Roles." : "Discord didn't ban them. Please try again in a minute."] }));
    })().catch((e) => console.error("ban", e)));
    return deferEdit();
  }
  if (act === "ok") {
    context.waitUntil((async () => {
      const r = await discordSend("PATCH", `/guilds/${guild}/members/${u}`, { communication_disabled_until: null });
      if (r.ok || r.status === 404) {
        const st = parseJson(await getSetting("guard_state"), null); if (st) { delete (st.hit || {})[u]; st.r = (st.r || []).filter((y) => y.u !== u); st.del = []; await setSetting("guard_state", JSON.stringify(st)); }
        await done(String(i.message?.id || ""), r.ok ? `**Unmuted by** ${md(by)}` : "They already left the server."); await log(`Unmuted ${u}`);
      } else await follow90(i, box90({ priv: true, color: AMBER90, parts: [r.status === 403 ? "The bot isn't allowed to unmute them. Give its role Timeout Members, and move it above their role." : "Discord didn't unmute them. Please try again in a minute."] }));
    })().catch((e) => console.error("unmute", e)));
    return deferEdit();
  }
  return null;
}

// ============================================================================
// Posts that remove themselves, staff mentions, and clean-up in open tickets
// ============================================================================
// Posts that disappear by themselves: { c: channel, m: message, u: until, w: who it was about }.
var tempPosts = async () => { const t = parseJson(await getSetting("temp_posts"), []); return Array.isArray(t) ? t : []; };
async function postForMinutes(ch, payload, minutes = 5, w = "") {
  const r = await discordSend("POST", `/channels/${ch}/messages`, payload);
  if (r.ok && r.data?.id) await setSetting("temp_posts", JSON.stringify([...await tempPosts(), { c: String(ch), m: String(r.data.id), u: Date.now() + minutes * 6e4, w }].slice(-60)));
  return r.ok;
}
async function clearTempPosts() {
  const all = await tempPosts(), due = all.filter((t) => t.u <= Date.now()).slice(0, 6);
  if (!due.length) return;
  for (const t of due) await discordSend("DELETE", `/channels/${t.c}/messages/${t.m}`).catch(() => {});
  await setSetting("temp_posts", JSON.stringify((await tempPosts()).filter((t) => !due.some((d) => d.m === t.m))));
}
var WAIT_LINE = "Please wait for our staff, they reply as soon as they can.";
var ticketRow = (guild, threadId) => [{ type: 1, components: [link90("View ticket", threadUrl(guild, threadId))] }];
// v107: Need help?, Call staff and Staff status are gone. Open tickets lose those buttons, two tickets at a time.
var OLD_HINT = /^-# Waiting for a reply\? Use Call staff in your DMs[^\n]*\n?/gm;
async function dropHelpButtons(open, all, done) {
  for (const t of open.filter((t) => !all[t.id]?.nh).slice(0, 2)) {
    const r = await discordGet(`/channels/${t.threadId}/messages?limit=20&after=${t.threadId}`).catch(() => null);
    if (r?.status !== 200 || !Array.isArray(r.data)) continue;
    let ok = true;
    for (const m of r.data.filter((m) => m.author?.bot && (m.flags || 0) & COMPONENTS_V2 && JSON.stringify(m.components || []).includes('"ts:')).slice(0, 4)) {
      const noHint = (c) => c.type === 10 ? { ...c, content: c.content.replace(OLD_HINT, "") } : c;
      const parts = cleanParts(m.components).map((c) => c.type === 17 ? { ...c, keep: true, components: c.components.map(noHint).filter((x) => x.type !== 10 || x.content.trim()) } : c.type === 1 ? { ...c, components: (c.components || []).filter((b) => !/^ts:/.test(b.custom_id || "")) } : c).filter((c) => c.type !== 1 || c.components.length);
      const x = await discordSend("PATCH", `/channels/${t.threadId}/messages/${m.id}`, { flags: COMPONENTS_V2, allowed_mentions: { parse: [] }, components: parts }).catch(() => null);
      if (!x || x.status === 429 || x.status >= 500) ok = false;
    }
    if (ok) done[t.id] = { ...done[t.id] || {}, nh: 1 };
  }
}
// v106: members can't mention staff. Discord's AutoMod stops the message before it's sent, shows the member a private
// line, and they can't write for 30 seconds. Replying to a staff message is not a typed mention, so it always works.
var MENTION_SECS = [30, 60, 300], MENTION_NAME = "seershop: staff mentions";
var mentionCfg = async () => ({ on: true, sec: 30, text: WAIT_LINE, rule: "", sig: "", note: "", at: 0, no30: false, ...await getJsonSetting("mention_rule", {}).catch(() => ({})) || {} });
var mentionOn = (c) => !!(c.on && c.rule && !c.note);
// Runs every minute, but only talks to Discord when the staff list or a setting changed, once a day, or 30 minutes after a problem.
async function mentionRule(force = false) {
  const c = await mentionCfg(), p = await staffPeople(), k = await getMany(["staff_orders_channel_id", "mod_alerts_channel_id", "partner_role_id"]);
  const want = c.on && p.set && !!p.role, ids = p.list.map((x) => x.id).slice(0, 25), sig = JSON.stringify([want, c.sec, c.text, ids, p.role, ...Object.values(k)]);
  if (!want && !c.rule) return;
  if (!force && c.sig === sig && Date.now() - c.at < (c.note ? 18e5 : 864e5)) return;
  const path = `/guilds/${await shopGuildId()}/auto-moderation/rules`;
  const body = !want ? { enabled: false } : {
    name: MENTION_NAME, event_type: 1, trigger_type: 1, enabled: true,
    trigger_metadata: { keyword_filter: ids.flatMap((x) => [`*<@${x}>*`, `*<@!${x}>*`]), regex_patterns: [`<@&${p.role}>`] },
    actions: [{ type: 1, metadata: { custom_message: cut(c.text, 150) } }, { type: 3, metadata: { duration_seconds: c.sec } }],
    exempt_roles: [p.role, k.partner_role_id].filter(isId2), exempt_channels: [k.staff_orders_channel_id, k.mod_alerts_channel_id].filter(isId2)
  };
  const send = async () => {
    const r = c.rule ? await discordSend("PATCH", `${path}/${c.rule}`, body) : null;
    if (r && r.status !== 404 || !want) return r;
    // The rule may already be there, for example after an older backup was restored.
    const all = await discordGet(path).catch(() => null), mine = Array.isArray(all?.data) ? all.data.find((x) => x.name === MENTION_NAME) : null;
    return mine ? discordSend("PATCH", `${path}/${mine.id}`, body) : discordSend("POST", path, body);
  };
  let r = await send();
  // Discord's own menu starts at 60 seconds. If it doesn't take 30, it's 60.
  if (r?.status === 400 && want && c.sec < 60) { body.actions[1].metadata.duration_seconds = 60; const x = await send(); if (x.ok) { c.sec = 60; c.no30 = true; r = x; } }
  if (!r || r.status === 429 || r.status >= 500) return;
  if (r.ok) c.note = ""; else if (!want) { c.rule = ""; c.note = ""; }
  else { console.error("mention rule", r.status, JSON.stringify(r.data || {}).slice(0, 300)); c.note = r.status === 403 ? "The bot needs Manage Server and Timeout Members to do this." : `Discord didn't accept it: ${r.data?.message || `error ${r.status}`}`; }
  if (r.ok && r.data?.id) c.rule = String(r.data.id);
  if (c.sec !== 60) c.no30 = false;
  await setSetting("mention_rule", JSON.stringify({ ...c, sig: JSON.stringify([want, c.sec, c.text, ids, p.role, ...Object.values(k)]), at: Date.now() }));
}
async function mentionView(d, has) {
  const c = await mentionCfg(), p = await staffPeople(), miss = GUARD_PERMS.slice(0, 2).filter(([b]) => !has(b)).map((x) => x[1]);
  const role = p.role && d.roles.some((r) => String(r.id) === p.role);
  const note = !p.set ? "Add your staff first: Discord, then Staff." : !role ? "Choose your staff role first, in Discord settings. Without it, your own staff would be blocked too." : miss.length ? `The bot needs ${miss.join(" and ")}. Press the button, choose your server and approve. It starts by itself within 30 minutes, or press Save here.` : c.note;
  return { on: c.on, sec: c.sec, text: c.text, no30: c.no30, note, perms: miss.length > 0, ready: mentionOn(c) && !note };
}
// Clean-up in open tickets.
async function ticketWatch() {
  await clearTempPosts().catch((e) => console.error("temp posts", e));
  const guild = await shopGuildId();
  const act = await discordGet(`/guilds/${guild}/threads/active`).catch(() => null);
  if (act?.status !== 200 || !Array.isArray(act.data?.threads)) return;
  const last = new Set(act.data.threads.map((t) => String(t.id)));
  const open = (await db.select({ id: tickets.id, threadId: tickets.threadId, kind: tickets.kind, userId: tickets.userId, createdAt: tickets.createdAt }).from(tickets).where(eq8(tickets.status, "open")).orderBy(desc3(tickets.id)).limit(300)).filter((t) => t.threadId && last.has(t.threadId));
  const all = await ticketNotes(), done = {};
  await ticketWaits(open, act.data.threads, all, done).catch((e) => console.error("who waits", e));
  // v97: the old "Waiting for a reply?" posts are taken down.
  for (const t of open.filter((t) => all[t.id]?.st).slice(0, 5)) { const d = await discordSend("DELETE", `/channels/${t.threadId}/messages/${all[t.id].st}`).catch(() => null); if (d && (d.ok || d.status === 404 || d.status === 403)) done[t.id] = { ...done[t.id] || {}, st: "" }; }
  await dropHelpButtons(open, all, done).catch((e) => console.error("old buttons", e));
  if (Object.keys(done).length) { const cur = await ticketNotes(); for (const [k, v] of Object.entries(done)) cur[k] = { ...cur[k] || {}, ...v }; await setSetting("ticket_notes", JSON.stringify(cur)); }
}
// Keys sent from the Vault: staff get the same "Done" post with Close ticket as after Deliver order.
async function vaultDelivered(channelId, webId, by, what) {
  const [o] = webId ? await db.select().from(shopOrders).where(eq8(shopOrders.id, webId)).limit(1) : [];
  const [t] = await db.select().from(tickets).where(and4(eq8(tickets.threadId, String(channelId)), eq8(tickets.status, "open"))).limit(1);
  if (!t || o && o.status === "open") return;
  if (o && flowOf(o)) { await patchFlow(o.id, { stage: "done", at: Date.now(), doneAt: Date.now(), doneBy: by }); await postStaff(await orderById(o.id), { title: "Done", color: GREEN90, extra: `**Delivered by:** ${md(by)}\n\nClose the ticket when you are done. The transcript is saved automatically.`, buttons: [btn90("Close ticket", `o:cl:${o.id}`, 4)], ping: false }); }
  else { if ((await staffChannels()).own) { await noteTicket(t.id, { dv: { by, what: cut(what, 200), at: Date.now() } }); await todoSync(); } }
}
// Old buttons (Need help?, Call staff, Staff status) that were pressed before the bot could remove them.
async function handleTicketSticky(i) {
  if (i.type !== 3 || !/^(ts|av):/.test(i.data?.custom_id || "")) return null;
  const b = box90({ priv: true, parts: [i.data.custom_id.startsWith("av:") ? "Staff status isn't used anymore." : WAIT_LINE] });
  return (i.message?.flags || 0) & 64 ? Response.json({ type: 7, data: b }) : privBox(b);
}

// ============================================================================
// v91: every panel and automatic message can be edited in the Vault (Panels page)
// ============================================================================
// {parts} are filled in by the bot. A line disappears when its parts have nothing to show, and so does a section
// (between --- lines). need = parts that must stay. x = extra lines. c = null means the color follows the status.
var STAT = ["status", "The order status picture"], ITEMS = ["items", "What they ordered"], TOTAL = ["total", "The total"], REF = ["order", "The order number"], METH = ["method", "GCash or PayPal"], CPN = ["coupon", "Subtotal and coupon, if one was used"], HRS = ["hours", "Hours they have to pay"], PB = ["pay_before", "The time they must pay before"], ANS = ["answers", "Their form answers"], NOTE = ["note", "Their note, if they wrote one"];
var WHATS_ORDERED = "{items}\n\n{coupon}\n---\n**Total to pay: {total}**\n**Pays with:** {method}\n**Order:** {order}";
var PANELS91 = {
  stock: { g: "Panels", n: "Stock", w: "Always last in the stock channel", ch: "stock_channel_id", c: BRAND_COLOR, t: "Stock", b: "New restocks and sold products show in this channel.\n---\n**View live stock:** everything left right now, and where you place an order\n**View restocks:** the latest restocks\n**View sold:** the latest sold products\n**Notify:** get or remove the restock role", btn: [["live", "View live stock", 1], ["rest", "View restocks", 2], ["sold", "View sold", 2], ["bell", "Notify", 2]], v: [] },
  boost: { g: "Panels", n: "Boost rewards", w: "Always last in the boosts channel. Follows your boost count and reward", ch: "boost_panel_channel_id", c: PINK90, t: "Boost rewards", b: "Boost seershop and get a discount code for your next order.\n---\n### What you get\n- **1 boost = 1 code**, for {reward}\n- **2 boosts = 2 codes**\n- **A new code every 30 days** for each boost you keep\n- The {role} role\n---\n### How it works\n1. Boost the server\n2. The bot thanks you in your DMs\n3. Press **Claim my reward** to get your code\n4. Use the code when you order, here or on the website\n---\n### Server boosts\n**{boosts}**, {level}. {next_level}.\n---\n-# Each code works once, only with your Discord account and **only while you're boosting**. {rules} Removing a boost and adding it again doesn't give a code early.", btn: [["claim", "Claim my reward", 3], ["status", "My boost status", 2], ["how", "How to boost", 2]], v: [["reward", "The discount, from your boost reward"], ["role", "The Booster role"], ["boosts", "How many boosts the server has"], ["level", "The server's boost level"], ["next_level", "Boosts needed for the next level"], ["rules", "Limits of the code, if there are any"]] },
  trap: { g: "Tickets", n: "Spam trap", w: "In the trap channel, when spam protection is on", ch: "trap_channel_id", c: 0xff5a7a, t: "Do not write here", b: "This channel catches spam accounts.\n\n**Anyone who writes here is muted**, and their recent messages are deleted.", btn: [], v: [] },
  muted: { g: "Tickets", n: "You were muted", w: "DM to a member the bot muted for spam", c: AMBER90, t: "You were muted", b: "{reason}\nYou can't write in seershop for **{how_long}**.\n---\n**Wasn't it you?** Your account may be hacked. Change your password, turn on two-factor login, then message our staff.", btn: [], v: [["reason", "Why they were muted"], ["how_long", "How long"]], need: ["how_long"] },
  order_new: { g: "Orders", n: "New order", w: "First message in an order ticket", c: BRAND_COLOR, t: "New order", b: `Thanks for your order!\n---\n${WHATS_ORDERED}\n**Note:** {note}\n---\n{status}`, btn: [["pay", "Pay now", 3]], v: [ITEMS, CPN, TOTAL, METH, REF, NOTE, STAT], need: ["items", "total"] },
  order_dm: { g: "Orders", n: "Your order details", w: "DM after ordering", c: BRAND_COLOR, t: "Your order details", b: `Thanks for ordering from seershop!\n---\n${WHATS_ORDERED}\n---\n**Pay within {hours} hours, before {pay_before}.** If there's no payment by then, your order is cancelled and your ticket is closed automatically.`, btn: [["view", "View ticket", 5]], v: [ITEMS, CPN, TOTAL, METH, REF, HRS, PB], need: ["items", "total"] },
  pay: { g: "Orders", n: "Payment details", w: "After Pay now", c: BRAND_COLOR, t: "Payment details", b: "Pay **{total}** with {method}.\n{card}\n{account}\n---\n**Pay within {hours} hours of ordering, before {pay_before}.** After that, an unpaid order is cancelled and this ticket is closed.\n---\n**Attach your receipt**\nYou must send a photo of your payment receipt in this ticket. It must show the **amount**, the **reference number** and the **date and time**.\n\nWe only process your order after checking it.\n\nOnce your receipt is attached, press **I've paid**.\n---\n{status}", btn: [["paid", "I've paid", 3]], v: [TOTAL, METH, ["card", "Your payment card picture"], ["account", "Your number or email"], HRS, PB, STAT], need: ["total", "card", "account"] },
  receipt: { g: "Orders", n: "Receipt sent", w: "After I've paid", c: AMBER90, t: "Receipt sent", b: "Thank you! We're checking your payment.\n\nThe {hours}-hour limit is paused.\n---\n{status}", btn: [], v: [HRS, REF, STAT] },
  nopay: { g: "Orders", n: "Payment not found", w: "When staff press Payment not received", c: AMBER90, t: "Payment not found", b: "We haven't received this payment yet. Please check it and attach the correct receipt here, then press **I've paid**.\n\nPay before {pay_before} or this order is cancelled.\n---\n{status}", btn: [["paid", "I've paid", 3]], v: [PB, REF, STAT] },
  paid: { g: "Orders", n: "Payment received", w: "After staff press Mark as paid", c: BRAND_COLOR, t: "Payment received", b: "Your payment is confirmed. We're preparing your order.\n---\n{status}", btn: [], v: [REF, STAT] },
  done: { g: "Orders", n: "Your order is delivered", w: "In the ticket and as a DM", c: GREEN90, t: "Your order is delivered", b: "Thank you for buying from seershop!\n---\n**Your receipt**\n{receipt}\n---\n{key}\n\n{warranty}\n---\n{status}\n---\n**Leave a vouch**\nHappy with your order? Tell others how it went.\n{vouch_note}", btn: [["vouch", "Leave a vouch", 1]], v: [["receipt", "Items, coupon, total and Transaction ID"], ["key", "Their key or keys"], ["warranty", "The warranty of what they bought"], STAT, ["vouch_note", "What a vouch gives them"]], need: ["receipt", "key"] },
  quiet: { g: "Tickets", n: "Do you still need help?", w: "DM for questions and concerns, one hour before the ticket closes", c: AMBER90, t: "Do you still need help?", b: "We answered your {kind} {hours} hours ago and haven't heard back.\n---\n**Ticket:** {ticket}\n\nReply in your ticket or press **I still need help** to keep it open. If not, it closes by itself {time_left}.", btn: [["need", "I still need help", 1], ["view", "View ticket", 5]], v: [["kind", "question or concern"], ["hours", "Hours since your last reply"], ["ticket", "The kind of ticket and its number"], ["time_left", "When it closes"]], need: ["time_left"] },
  warn: { g: "Orders", n: "Order not paid yet", w: "One hour before an order is cancelled", c: AMBER90, t: "Order not paid yet", b: "Order {order} is cancelled {time_left} if it isn't paid.", btn: [["pay", "Pay now", 3], ["paid", "I've paid", 3]], v: [REF, ["time_left", "How long is left"]] },
  cancel: { g: "Orders", n: "Order cancelled", w: "In the ticket and as a DM", c: GREY90, t: "Order cancelled", b: "{reason}\n\nYour coupon {coupon_code} can be used again.\n\nChanged your mind? You can order again anytime.", btn: [], v: [["reason", "Why it was cancelled"], ["coupon_code", "The coupon they get back"]], need: ["reason"] },
  book_new: { g: "PC Optimization", n: "New booking", w: "First message in a booking ticket", c: BRAND_COLOR, t: "New booking", b: `Thanks for booking with us!\n---\n${WHATS_ORDERED}\n---\n**Your answers**\n{answers}\n---\n{status}`, btn: [["pay", "Pay now", 3]], v: [ITEMS, CPN, TOTAL, METH, REF, ANS, STAT], need: ["items", "total"] },
  book_dm: { g: "PC Optimization", n: "Your booking details", w: "DM after booking", c: BRAND_COLOR, t: "Your booking details", b: `Thanks for booking with seershop!\n---\n${WHATS_ORDERED}\n---\nPay in your ticket. After that, we set your session time with you there.`, btn: [["view", "View ticket", 5]], v: [ITEMS, CPN, TOTAL, METH, REF], need: ["items", "total"] },
  book_paid: { g: "PC Optimization", n: "Payment received", w: "After staff press Mark as paid", c: BRAND_COLOR, t: "Payment received", b: "Your payment is confirmed. We'll set your session time here.\n---\n{status}", btn: [], v: [REF, STAT] },
  book_set: { g: "PC Optimization", n: "Your session is set", w: "After Seerlight sets or changes the time", c: BRAND_COLOR, t: "Your session is set", b: "**{session_time}**\nAbout {length}\n---\n**Before your session**\n- Back up your important files\n- Install AnyDesk\n- Close your games and apps\n- Keep your charger plugged in (laptops)\n- Stay near your PC while we work\n---\n-# Can't make it? Tell us here and we'll set a new time.\n---\n{status}", btn: [], v: [["session_time", "The session's date and time"], ["length", "How long it takes"], STAT], need: ["session_time"] },
  book_start: { g: "PC Optimization", n: "Your session is starting", w: "After Start session", c: BRAND_COLOR, t: "Your session is starting", b: "Open AnyDesk and send your AnyDesk address in this ticket.\n\n-# Only allow AnyDesk for staff inside your ticket.", btn: [], v: [] },
  book_done: { g: "PC Optimization", n: "Your PC is optimized", w: "In the ticket and as a DM", c: GREEN90, t: "Your PC is optimized", b: "Thank you for trusting seershop!\nYou now have the {role} role.\n---\n**Your receipt**\n{receipt}\n---\n{warranty}\n---\n{status}\n---\n**Leave a review**\nTell others how your PC turned out in {reviews}.", btn: [["review", "Leave a review", 5]], v: [["role", "The Optimized role"], ["receipt", "Package, total and Transaction ID"], ["warranty", "The package's warranty"], STAT, ["reviews", "Your reviews channel"]], need: ["receipt"] },
  restock: { g: "Channel posts", n: "Restock", w: "In the stock channel, with the stock role mentioned", ch: "stock_channel_id", c: GREEN90, t: "{headline}", b: "{message}\n---\n{products}", btn: [], v: [["headline", "Back in stock or Restocked, and the product"], ["message", "Your message, or the usual line below"], ["products", "What was added and what's left"]], need: ["products"], x: [["back", "Headline when it was sold out", "Back in stock"], ["more", "Headline when some were left", "Restocked"], ["backmsg", "Message when it was sold out", "It sold out before, so get yours early."], ["moremsg", "Message when some were left", "More keys were just added."]] },
  sold: { g: "Channel posts", n: "Sold", w: "In the stock channel after a sale", ch: "stock_channel_id", c: BRAND_COLOR, t: "Sold: {product}", b: "{sold}", btn: [], v: [["product", "The product and tier"], ["sold", "How many sold and how many are left"]], need: ["sold"] },
  thanks: { g: "Channel posts", n: "Thank you for boosting", w: "DM to the member after they boost", c: PINK90, t: "Thank you for boosting!", b: "Thank you for supporting seershop.\n---\n{reward_line}", btn: [["claim", "Claim my reward", 3]], v: [["member", "Who boosted"], ["reward_line", "How many codes they can claim"]] }
};
var texts91 = async () => await getJsonSetting("panel_texts", {}).catch(() => ({})) || {};
function text91(key, all) {
  const d = PANELS91[key], s = all[key] || {};
  return { title: s.title ?? d.t, body: s.body ?? d.b, color: s.color === undefined ? d.c : s.color, img: s.img || "", pos: s.pos === "top" ? "top" : "bottom", btn: Object.fromEntries(d.btn.map(([id, l, st]) => [id, { l: s.btn?.[id]?.l || l, s: st === 5 ? 5 : s.btn?.[id]?.s || st }])), x: Object.fromEntries((d.x || []).map(([id, , t]) => [id, s.x?.[id] || t])) };
}
var PART91 = /\{([a-z_]+)\}/g;
// Fills a text's {parts}. Pictures (lists) keep their place between the lines around them.
function fill91(body, vars) {
  const has = (k) => Array.isArray(vars[k]) ? vars[k].length > 0 : String(vars[k] ?? "") !== "";
  const out = [];
  for (const sec of String(body).split(/^[ \t]*---[ \t]*$/m)) {
    const names = [...sec.matchAll(PART91)].map((m) => m[1]);
    if (names.length && !names.some(has)) continue;
    const parts = []; let lines = [];
    const flush = () => { const t = lines.join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+|\s+$/g, ""); if (t) parts.push(t); lines = []; };
    for (const line of sec.split("\n")) {
      const own = [...line.matchAll(PART91)].map((m) => m[1]);
      if (own.length && !own.some(has)) continue;
      const list = own.find((k) => Array.isArray(vars[k]));
      if (list) { flush(); parts.push(...vars[list]); continue; }
      lines.push(own.length ? line.replace(PART91, (m, k) => String(vars[k] ?? "")).replace(/(\S) {2,}/g, "$1 ") : line);
    }
    flush();
    if (parts.length) out.push(parts);
  }
  return out;
}
// opt.buttons: [{ k: which button, id or url }], or ready-made buttons.
async function tpl91(key, vars = {}, opt = {}) {
  const t = text91(key, await texts91()), parts = fill91(t.body, vars);
  if (t.img) { const pic = { img: t.img }; t.pos === "top" ? parts.unshift([pic]) : parts.push([pic]); }
  const { buttons = [], color, ...rest } = opt, sm = PANELS91[key].sm;
  if (sm === 1 && typeof parts[0]?.[0] === "string") parts[0][0] = `**${t.title}**\n${parts[0][0]}`; else if (sm === 1) parts.unshift([`**${t.title}**`]);
  return box90({ ...rest, title: sm ? "" : t.title.replace(PART91, (m, k) => String(vars[k] ?? "")).replace(/[:,\s]+$/, "").trim(), color: t.color == null ? color : t.color, parts,
    buttons: buttons.map((b) => b.type ? b : b.url ? link90(t.btn[b.k].l, b.url) : btn90(b.label || t.btn[b.k].l, b.id, t.btn[b.k].s)) });
}
var orderVars = (o) => { const f = flowOf(o) || {}, due = f.due ? Math.floor(f.due / 1e3) : 0; return { items: itemLines(o), coupon: sumLines(o), total: peso(Number(o.total)), method: f.pay || "", order: `\`${o.ref}\``, note: f.note ? md(cut(f.note, 400)) : "", answers: answersText(f.answers), hours: f.due || f.left ? f.hours : "", pay_before: due ? `<t:${due}:t>` : "", time_left: due ? `<t:${due}:R>` : "" }; };
var toCustomer = (o) => ({ ping: `<@${o.discordUserId}>`, users: [o.discordUserId] });
// What each part looks like, for the preview in the Vault. The live panels use what is true right now.
async function samples91(live) {
  const due = unixNow() + 6 * 3600, st = (k, opti) => [{ img: asset90(`status/${opti ? "o" : "p"}${k}.png`) }], stat = (k, opti) => { const n = opti ? ["Order placed", "Payment", "Confirmation", "Your session", "Completed"] : ["Order placed", "Payment", "Confirmation", "Preparing order", "Delivered"]; return [`**Order status:** level ${k} of 5, **${n[k - 1]}**`, ...st(k, opti)]; };
  const O = { items: "**Rob Run \u203A External**, 1 Day\nQty 1 \xD7 \u20B1250.00 = \u20B1250.00", coupon: "Subtotal: \u20B1250.00\nCoupon `XMAS10`: \u2212\u20B125.00", total: "\u20B1225.00", method: "GCash", order: "`SEER-1234`", hours: String(await payHours() || 6), pay_before: `<t:${due}:t>`, note: "" }, info = (await payInfo()).GCash;
  const B = { ...O, items: "**PC Optimization \u203A Regular Optimization**\nQty 1 \xD7 \u20B11,000.00 = \u20B11,000.00", coupon: "", total: "\u20B11,000.00", answers: answersText([["Connection", "LAN cable"], ["PC specs", "Ryzen 5 5600, RTX 3060, 16 GB"], ["When are you free?", "Weekday evenings"]]) };
  const receipt = `${O.items}\n\n${O.coupon}\n\n**Total paid: \u20B1225.00** by GCash\n\n**Order:** \`SEER-1234\`\n**Transaction ID:** \`K7QM-4X2P-9HTA\``;
  return {
    ...live, order_new: { ...O, status: stat(1) }, order_dm: O, pay: { ...O, card: [{ img: info.img }], account: `**${md(info.label || "GCash")}:** \`${info.text}\``, status: stat(2) }, receipt: { ...O, status: stat(3) }, nopay: { ...O, status: stat(2) }, paid: { ...O, status: stat(4) },
    done: { receipt, key: "**Your key**\n```\nEXT-SAMPLE-KEY-1234\n```", warranty: "Your **12-hour warranty** starts from delivery.", status: stat(5), vouch_note: await tx("vouch_note") }, warn: { ...O, time_left: "in 1 hour" }, quiet: { kind: "concern", hours: "11", ticket: "Concern #18", time_left: "in 1 hour" }, trap: {}, muted: { reason: "The same message was sent in many channels.", how_long: "24 hours" }, avail: { staff: "**Ashley:** Available\n**Seerlight:** Away, back at 9:00 PM" }, call: { staff_status: "**Seerlight is away right now**, back at 9:00 PM.\n**Ashley is available**." }, called: { staff_status: "**Seerlight is still away**, back at 9:00 PM.\n**Ashley is available**.", called: "5 minutes ago" }, mention: { staff_status: "**Ashley is away right now**, back at 9:00 PM.", what_to_do: "Need help? Open a ticket in #tickets and we'll answer you there." }, cancel: { reason: `Order \`SEER-1234\` wasn't paid within ${O.hours} hours, so it was cancelled.`, coupon_code: "`XMAS10`" },
    book_new: { ...B, status: stat(1, true) }, book_dm: B, book_paid: { ...B, status: stat(4, true) }, book_set: { session_time: "December 28, 7:00 PM", length: "2 hours", status: stat(4, true) }, book_start: {}, book_done: { role: await optiRole91(), receipt: `${B.items}\n\n**Total paid: \u20B11,000.00** by GCash\n\n**Order:** \`SEER-1235\`\n**Transaction ID:** \`Y5KU-5JPK-UC3V\``, warranty: `**Warranty:** ${optiDays("Advanced Optimization")} days, while the tweaks stay unchanged`, status: stat(5, true), reviews: await reviewsTag() },
    restock: { headline: "{back}: External", message: "{backmsg}", products: "**1 Day** for \u20B1250: **+5 added**, 5 left\n**7 Days** for \u20B1930: **+2 added**, 2 left" }, sold: { product: "External, 1 Day", sold: "1 sold, **7 left**" }, thanks: { member: "<@1>", reward_line: "You have **1** reward code to claim." }
  };
}
async function optiRole91() { const id = (await vouchRoles()).optimized; return id ? `<@&${id}>` : ""; }
async function handlePanelTexts(req, me) {
  let warn = "";
  if (req.method === "POST") {
    const b = await req.json().catch(() => ({})), key = String(b.key || ""), d = Object.hasOwn(PANELS91, key) ? PANELS91[key] : null;
    if (!d) throw new HttpError(400, "Unknown message.");
    const all = await texts91();
    if (b.reset) delete all[key];
    else {
      const title = str(b.title, "Title", 200), body = String(b.body || "").replace(/\r/g, "").trim(), known = new Set(d.v.map((v) => v[0]));
      if (!body) throw new HttpError(400, "Write the message first.");
      if (body.length > 2500) throw new HttpError(400, `The message is too long: ${body.length} of 2,500 characters.`);
      for (const m of (title + "\n" + body).matchAll(/\{([^{}\n]*)\}/g)) if (!known.has(m[1])) throw new HttpError(400, `The bot doesn't know {${m[1].slice(0, 30)}}. Use the buttons under "Live parts" to add one.`);
      const miss = (d.need || []).find((k) => !body.includes(`{${k}}`));
      if (miss) throw new HttpError(400, `{${miss}} has to stay in this message: ${d.v.find((v) => v[0] === miss)[1].toLowerCase()}.`);
      if (body.split(/^[ \t]*---[ \t]*$/m).length > 12) throw new HttpError(400, "Use at most 11 divider lines.");
      const img = String(b.img || "").trim();
      if (img && !/^https:\/\/\S+$/.test(img)) throw new HttpError(400, "The picture must be a link that starts with https://.");
      const s = { title, body };
      if (/^#[0-9a-f]{6}$/i.test(b.color || "")) s.color = parseInt(b.color.slice(1), 16);
      if (img) { s.img = img.slice(0, 500); s.pos = b.pos === "top" ? "top" : "bottom"; }
      s.btn = {};
      for (const [id, l, st] of d.btn) { const x = b.btn?.[id] || {}; s.btn[id] = { l: str(x.l || l, "Button", 80), s: st === 5 ? 5 : [1, 2, 3, 4].includes(Number(x.s)) ? Number(x.s) : st }; }
      if (d.x) { s.x = {}; for (const [id, name, t] of d.x) s.x[id] = str(b.x?.[id] || t, name, 200); }
      all[key] = s;
    }
    await setSetting("panel_texts", JSON.stringify(all));
    await db.insert(auditLogs).values({ type: "CATALOG", item: `Panel: ${d.n}`, admin: me, note: b.reset ? "Back to default" : "Edited" });
    // Panels that are already posted change right away.
    try {
      if (key === "trap") { const c = await guardCfg(); if (c.on && c.trap) await keepPost("trap_msg", await getSetting("trap_channel_id"), trapBox, { force: true }); }
      if (key === "stock") { const c = await stockCfg(); await keepLast("stock_sticky", c.ch, stockSticky, { force: true }); }
      if (key === "boost") { const ch = await getSetting("boost_panel_channel_id"), g = await boostGuild(); await keepLast("boost_msg", isId2(ch) ? ch : null, () => boostPanelBox(g), { force: true }); }
    } catch (e) { warn = `Saved, but the post in Discord couldn't change yet: ${e instanceof HttpError ? e.message : "please try again"}`; if (!(e instanceof HttpError)) console.error("panel text", e); }
  }
  const all = await texts91(), hex = (c) => c == null ? "" : "#" + Number(c).toString(16).padStart(6, "0"), g = await boostGuild();
  const smp = await samples91({ stock: {}, boost: await boostVars(g) });
  return json({ ok: true, warn, list: Object.entries(PANELS91).map(([key, d]) => { const t = text91(key, all), df = text91(key, {}); return { key, group: d.g, name: d.n, where: d.w, sm: d.sm || 0, ch: d.ch || "", own: !!all[key], title: t.title, body: t.body, color: hex(t.color), auto: d.c == null, img: t.img, pos: t.pos, btn: d.btn.map(([id]) => ({ id, ...t.btn[id] })), x: (d.x || []).map(([id, name]) => ({ id, name, t: t.x[id] })), vars: d.v.map(([k, n]) => ({ k, n, need: (d.need || []).includes(k) })), sample: smp[key] || {} }; }) });
}

export {
  requestStore,
  ensureDbSchema,
  scheduledTick,
  vault_api_default as default
};
