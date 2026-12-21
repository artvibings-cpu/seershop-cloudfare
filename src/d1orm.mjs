// A small database layer for Cloudflare D1 (SQLite) with the same query style the shop's code already uses
// (select / insert / update / delete builders, eq / and / inArray / sql`...`).
// It needs no packages, so the Worker deploys without a build step.
//
// How values are stored in D1:
//   text -> TEXT, integer / serial -> INTEGER, numeric -> REAL (read back as a "12.50" string, like Postgres),
//   boolean -> 0 / 1, timestamp -> milliseconds since 1970 (read back as a Date), jsonb -> JSON text.

const TABLE = Symbol("table");
const D1_MAX_PARAMS = 100; // D1 allows at most 100 bound values per statement

// ---------------------------------------------------------------- columns
class Column {
  constructor(kind, name, opts) {
    this.kind = kind; this.name = name; this.opts = opts || {};
    this.isPk = false; this.isNotNull = false; this.hasDefault = false; this.defaultValue = undefined; this.isDefaultNow = false; this.ref = null;
  }
  primaryKey() { this.isPk = true; this.isNotNull = true; return this; }
  notNull() { this.isNotNull = true; return this; }
  default(v) { this.hasDefault = true; this.defaultValue = v; return this; }
  defaultNow() { this.isDefaultNow = true; this.hasDefault = true; return this; }
  references(fn, opts) { this.ref = { fn, opts: opts || {} }; return this; }
}
const colFactory = (kind) => (a, b) => typeof a === "string" ? new Column(kind, a, b) : new Column(kind, undefined, a);
export const serial = colFactory("serial");
export const text = colFactory("text");
export const integer = colFactory("integer");
export const numeric = colFactory("numeric");
export const boolean = colFactory("boolean");
export const timestamp = colFactory("timestamp");
export const jsonb = colFactory("jsonb");

class IndexDef {
  constructor(unique, name) { this.unique = unique; this.name = name; this.cols = []; }
  on(...cols) { this.cols = cols; return this; }
}
export const uniqueIndex = (name) => new IndexDef(true, name);
export const index = (name) => new IndexDef(false, name);

export function pgTable(name, cols, extras) {
  const t = {};
  const meta = { name, cols: [], indexes: [] };
  Object.defineProperty(t, TABLE, { value: meta });
  for (const [key, c] of Object.entries(cols)) {
    c.key = key; if (!c.name) c.name = key; c.table = t;
    meta.cols.push(c); t[key] = c;
  }
  if (extras) meta.indexes = extras(t) || [];
  return t;
}
export const tableName = (t) => t[TABLE].name;
export const tableColumns = (t) => t[TABLE].cols;

// ---------------------------------------------------------------- value conversion
function encodeAny(v) {
  if (v === undefined) return null;
  if (v instanceof Date) return v.getTime();
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "bigint") return Number(v);
  if (v !== null && typeof v === "object") return JSON.stringify(v);
  return v;
}
function encodeFor(col, v) {
  if (v === undefined || v === null) return null;
  switch (col.kind) {
    case "timestamp": return v instanceof Date ? v.getTime() : typeof v === "number" ? v : Date.parse(v);
    case "boolean": return v ? 1 : 0;
    case "jsonb": return JSON.stringify(v);
    case "numeric": { const n = Number(v); return Number.isFinite(n) ? n : null; }
    case "integer": case "serial": return typeof v === "string" && /^-?\d+$/.test(v) ? Number(v) : v;
    default: return encodeAny(v);
  }
}
function decodeFor(col, v) {
  if (v === undefined || v === null) return null;
  switch (col.kind) {
    case "timestamp": return new Date(typeof v === "number" ? v : /^\d+$/.test(String(v)) ? Number(v) : Date.parse(v));
    case "boolean": return v === 1 || v === true || v === "1" || v === "true";
    case "jsonb": if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return null; }
    case "numeric": return Number(v).toFixed(col.opts && Number.isInteger(col.opts.scale) ? col.opts.scale : 2);
    case "integer": case "serial": return Number(v);
    default: return v;
  }
}

// ---------------------------------------------------------------- SQL fragments
class Param { constructor(v, col) { this.v = v; this.col = col; } }
class Raw { constructor(s) { this.s = s; } }
export class SQL {
  constructor(chunks) { this.chunks = chunks; this.decoder = null; }
  mapWith(fn) { this.decoder = typeof fn === "function" ? fn : fn && fn.mapFromDriverValue ? (v) => fn.mapFromDriverValue(v) : null; return this; }
  as(alias) { this.alias = alias; return this; }
}
const isCol = (x) => x instanceof Column;
const q = (n) => `"${String(n).replace(/"/g, '""')}"`;

export function sql(strings, ...values) {
  const chunks = [];
  strings.forEach((s, i) => {
    chunks.push(new Raw(s));
    if (i < values.length) {
      const v = values[i];
      if (isCol(v) || v instanceof SQL) chunks.push(v);
      else if (v && v[TABLE]) chunks.push(new Raw(q(v[TABLE].name)));
      else chunks.push(new Param(v));
    }
  });
  return new SQL(chunks);
}
sql.raw = (s) => new SQL([new Raw(s)]);
sql.join = (list, sep) => {
  const chunks = [];
  list.forEach((x, i) => { if (i && sep) chunks.push(sep); chunks.push(x instanceof SQL || isCol(x) ? x : new Param(x)); });
  return new SQL(chunks);
};

function render(node, ctx) {
  if (node === undefined || node === null) return "";
  if (isCol(node)) return ctx.qualify ? `${q(tableName(node.table))}.${q(node.name)}` : q(node.name);
  if (node instanceof Raw) return node.s;
  if (node instanceof Param) { ctx.params.push(node.col ? encodeFor(node.col, node.v) : encodeAny(node.v)); return "?"; }
  if (node instanceof SQL) return node.chunks.map((c) => render(c, ctx)).join("");
  if (typeof node === "string") return node;
  throw new Error("Can't use this value in SQL: " + typeof node + " " + (node && node.constructor && node.constructor.name) + " " + JSON.stringify(Object.keys(node || {})).slice(0, 120));
}
const val = (col, v) => isCol(v) || v instanceof SQL ? v : new Param(v, isCol(col) ? col : undefined);

// ---------------------------------------------------------------- operators
const bin = (op) => (a, b) => new SQL([a, new Raw(` ${op} `), val(a, b)]);
export const eq = bin("=");
export const ne = bin("<>");
export const gt = bin(">");
export const gte = bin(">=");
export const lt = bin("<");
export const lte = bin("<=");
export const like = bin("like");
export const isNull = (a) => new SQL([a, new Raw(" is null")]);
export const isNotNull = (a) => new SQL([a, new Raw(" is not null")]);
const join = (word) => (...conds) => {
  const list = conds.filter((c) => c !== undefined && c !== null);
  if (!list.length) return undefined;
  if (list.length === 1) return list[0];
  const chunks = [new Raw("(")];
  list.forEach((c, i) => { if (i) chunks.push(new Raw(` ${word} `)); chunks.push(c); });
  chunks.push(new Raw(")"));
  return new SQL(chunks);
};
export const and = join("and");
export const or = join("or");
const literal = (col, v) => {
  const e = col ? encodeFor(col, v) : encodeAny(v);
  if (e === null) return "null";
  if (typeof e === "number") { if (!Number.isFinite(e)) throw new Error("Bad number in list"); return String(e); }
  return `'${String(e).replace(/'/g, "''")}'`;
};
export function inArray(col, values) {
  const list = [...values];
  if (!list.length) return new SQL([new Raw("0 = 1")]);
  // Long lists are written into the statement so they don't use up D1's 100 bound values.
  if (list.length > 20) return new SQL([col, new Raw(` in (${list.map((v) => literal(isCol(col) ? col : null, v)).join(", ")})`)]);
  const chunks = [col, new Raw(" in (")];
  list.forEach((v, i) => { if (i) chunks.push(new Raw(", ")); chunks.push(val(col, v)); });
  chunks.push(new Raw(")"));
  return new SQL(chunks);
}
export const notInArray = (col, values) => new SQL([new Raw("not "), inArray(col, values)]);
export const asc = (c) => new SQL([c, new Raw(" asc")]);
export const desc = (c) => new SQL([c, new Raw(" desc")]);
export const count = (c) => new SQL([new Raw("count("), c ? c : new Raw("*"), new Raw(")")]).mapWith(Number);

// ---------------------------------------------------------------- query builders
class Thenable {
  then(res, rej) { return this.execute().then(res, rej); }
  catch(rej) { return this.execute().catch(rej); }
  finally(fn) { return this.execute().finally(fn); }
}

function fieldList(fields, from, joins) {
  if (fields) return Object.entries(fields).flatMap(([k, v]) => v && v[TABLE]
    ? tableColumns(v).map((c) => ({ key: c.key, node: c, group: k, nullable: v !== from }))
    : [{ key: k, node: v }]);
  if (!joins.length) return tableColumns(from).map((c) => ({ key: c.key, node: c }));
  // select() with joins: { table_name: { ...columns } }, like drizzle
  const out = [];
  for (const t of [from, ...joins.map((j) => j.table)]) for (const c of tableColumns(t)) out.push({ key: c.key, node: c, group: tableName(t), nullable: t !== from });
  return out;
}
function decodeRow(list, arr) {
  const row = {};
  list.forEach((f, i) => {
    const v = arr[i];
    const d = isCol(f.node) ? decodeFor(f.node, v) : f.node && f.node.decoder ? (v === null ? null : f.node.decoder(v)) : v;
    if (f.group) { (row[f.group] ||= {})[f.key] = d; } else row[f.key] = d;
  });
  if (list.some((f) => f.group && f.nullable)) for (const k of Object.keys(row)) if (Object.values(row[k]).every((x) => x === null)) row[k] = null;
  return row;
}

class Select extends Thenable {
  constructor(db, fields, distinct) { super(); this.db = db; this.fields = fields; this.distinct = distinct; this.joins = []; this._where = undefined; this._order = []; this._group = []; this._limit = undefined; this._offset = undefined; }
  from(t) { this.table = t; return this; }
  leftJoin(t, on) { this.joins.push({ kind: "left", table: t, on }); return this; }
  innerJoin(t, on) { this.joins.push({ kind: "inner", table: t, on }); return this; }
  where(c) { this._where = c; return this; }
  orderBy(...o) { this._order = o.flat(); return this; }
  groupBy(...g) { this._group = g.flat(); return this; }
  limit(n) { this._limit = n; return this; }
  offset(n) { this._offset = n; return this; }
  $dynamic() { return this; }
  for() { return this; } // row locks: not needed in D1 (writes run one at a time)
  toSQL() {
    const ctx = { params: [], qualify: true };
    const list = fieldList(this.fields, this.table, this.joins);
    let s = `select ${this.distinct ? "distinct " : ""}${list.map((f, i) => `${render(f.node, ctx)} as "_${i}"`).join(", ")} from ${q(tableName(this.table))}`;
    for (const j of this.joins) s += ` ${j.kind} join ${q(tableName(j.table))} on ${render(j.on, ctx)}`;
    if (this._where) s += ` where ${render(this._where, ctx)}`;
    if (this._group.length) s += ` group by ${this._group.map((g) => render(g, ctx)).join(", ")}`;
    if (this._order.length) s += ` order by ${this._order.map((o) => render(o, ctx)).join(", ")}`;
    if (this._limit !== undefined) s += ` limit ${Math.max(0, Math.floor(Number(this._limit)) || 0)}`;
    if (this._offset !== undefined) s += `${this._limit === undefined ? " limit -1" : ""} offset ${Math.max(0, Math.floor(Number(this._offset)) || 0)}`;
    return { sql: s, params: ctx.params, list };
  }
  async execute() {
    const { sql: s, params, list } = this.toSQL();
    const rows = await this.db._raw(s, params, true);
    return rows.map((r) => decodeRow(list, r));
  }
}

function returningList(t, fields) {
  return fields ? Object.entries(fields).map(([k, v]) => ({ key: k, node: v })) : tableColumns(t).map((c) => ({ key: c.key, node: c }));
}
function returningSQL(list, ctx) { return ` returning ${list.map((f, i) => `${render(f.node, ctx)} as "_${i}"`).join(", ")}`; }

class Insert extends Thenable {
  constructor(db, t) { super(); this.db = db; this.t = t; this.rows = []; this.conflict = null; this.ret = null; }
  values(v) { this.rows = Array.isArray(v) ? v : [v]; return this; }
  onConflictDoNothing(o) { this.conflict = { kind: "nothing", target: o && o.target }; return this; }
  onConflictDoUpdate(o) { this.conflict = { kind: "update", target: o.target, set: o.set, where: o.where }; return this; }
  returning(fields) { this.ret = returningList(this.t, fields); return this; }
  async execute() {
    if (!this.rows.length) return this.ret ? [] : { rowsAffected: 0 };
    const cols = tableColumns(this.t);
    const now = Date.now();
    // Every column that any row gives, plus columns with JS-side defaults.
    const used = cols.filter((c) => c.kind !== "serial" || this.rows.some((r) => r[c.key] !== undefined && r[c.key] !== null)).filter((c) =>
      this.rows.some((r) => r[c.key] !== undefined) || c.hasDefault);
    const rowVals = this.rows.map((r) => used.map((c) => {
      let v = r[c.key];
      if (v === undefined) {
        if (c.isDefaultNow) v = new Date(now);
        else if (c.hasDefault) v = typeof c.defaultValue === "function" ? c.defaultValue() : c.defaultValue;
        else v = null;
      }
      return v instanceof SQL ? v : new Param(v, c);
    }));
    const per = Math.max(1, Math.floor((D1_MAX_PARAMS - 20) / Math.max(1, used.length)));
    const out = [];
    for (let i = 0; i < rowVals.length; i += per) {
      const part = rowVals.slice(i, i + per);
      const ctx = { params: [], qualify: false };
      let s = `insert into ${q(tableName(this.t))} (${used.map((c) => q(c.name)).join(", ")}) values ${part.map((vals) => `(${vals.map((v) => render(v, ctx)).join(", ")})`).join(", ")}`;
      if (this.conflict) {
        const tg = this.conflict.target ? (Array.isArray(this.conflict.target) ? this.conflict.target : [this.conflict.target]) : null;
        s += ` on conflict${tg ? ` (${tg.map((c) => q(c.name)).join(", ")})` : ""}`;
        if (this.conflict.kind === "nothing") s += " do nothing";
        else {
          s += ` do update set ${Object.entries(this.conflict.set).filter(([, v]) => v !== undefined).map(([k, v]) => `${q(this.t[k].name)} = ${render(val(this.t[k], v), ctx)}`).join(", ")}`;
          if (this.conflict.where) s += ` where ${render(this.conflict.where, ctx)}`;
        }
      }
      if (this.ret) {
        s += returningSQL(this.ret, ctx);
        const rows = await this.db._raw(s, ctx.params, true);
        out.push(...rows.map((r) => decodeRow(this.ret, r)));
      } else await this.db._run(s, ctx.params);
    }
    return this.ret ? out : { rowsAffected: rowVals.length };
  }
}

class Update extends Thenable {
  constructor(db, t) { super(); this.db = db; this.t = t; this.ret = null; }
  set(obj) { this.obj = obj; return this; }
  where(c) { this._where = c; return this; }
  returning(fields) { this.ret = returningList(this.t, fields); return this; }
  async execute() {
    const ctx = { params: [], qualify: false };
    const sets = Object.entries(this.obj).filter(([, v]) => v !== undefined);
    if (!sets.length) return this.ret ? [] : { rowsAffected: 0 };
    let s = `update ${q(tableName(this.t))} set ${sets.map(([k, v]) => {
      const c = this.t[k]; if (!c) throw new Error(`Unknown column ${k}`);
      return `${q(c.name)} = ${render(val(c, v), ctx)}`;
    }).join(", ")}`;
    if (this._where) s += ` where ${render(this._where, ctx)}`;
    if (this.ret) { s += returningSQL(this.ret, ctx); return (await this.db._raw(s, ctx.params, true)).map((r) => decodeRow(this.ret, r)); }
    return this.db._run(s, ctx.params);
  }
}

class Delete extends Thenable {
  constructor(db, t) { super(); this.db = db; this.t = t; this.ret = null; }
  where(c) { this._where = c; return this; }
  returning(fields) { this.ret = returningList(this.t, fields); return this; }
  async execute() {
    const ctx = { params: [], qualify: false };
    let s = `delete from ${q(tableName(this.t))}`;
    if (this._where) s += ` where ${render(this._where, ctx)}`;
    if (this.ret) { s += returningSQL(this.ret, ctx); return (await this.db._raw(s, ctx.params, true)).map((r) => decodeRow(this.ret, r)); }
    return this.db._run(s, ctx.params);
  }
}

// ---------------------------------------------------------------- database
export class D1Orm {
  constructor(getBinding) { this.getBinding = getBinding; this.queries = 0; this._pending = null; }
  get d1() { const b = this.getBinding(); if (!b) throw new Error("The database isn't connected (D1 binding DB is missing)."); return b; }
  select(fields) { return new Select(this, fields, false); }
  selectDistinct(fields) { return new Select(this, fields, true); }
  insert(t) { return new Insert(this, t); }
  update(t) { return new Update(this, t); }
  delete(t) { return new Delete(this, t); }
  // D1 can't keep a transaction open across awaits, so this runs the steps one by one.
  // Code that must not race (handing out keys) guards its own writes.
  async transaction(fn) { return fn(this); }
  async execute(query) {
    const ctx = { params: [], qualify: true };
    const s = render(query, ctx);
    const rows = await this.d1.prepare(s).bind(...ctx.params).all();
    this.queries++;
    return { rows: rows.results || [] };
  }
  // Reads made at the same moment (Promise.all) are sent to D1 together in one batch: one round trip instead of many.
  _raw(s, params, isRead) {
    if (!/^\s*select/i.test(s)) { this.queries++; return this.d1.prepare(s).bind(...params).raw(); }
    return new Promise((resolve, reject) => {
      if (!this._pending) {
        this._pending = [];
        Promise.resolve().then(() => Promise.resolve()).then(() => this._flush());
      }
      this._pending.push({ s, params, resolve, reject });
    });
  }
  async _flush() {
    const list = this._pending; this._pending = null;
    if (!list || !list.length) return;
    this.queries++;
    const d1 = this.d1;
    if (list.length === 1) {
      const it = list[0];
      try { it.resolve(await d1.prepare(it.s).bind(...it.params).raw()); } catch (e) { it.reject(e); }
      return;
    }
    try {
      const res = await d1.batch(list.map((it) => d1.prepare(it.s).bind(...it.params)));
      list.forEach((it, i) => {
        const r = res[i]; const cols = r.results && r.results.length ? Object.keys(r.results[0]) : [];
        it.resolve((r.results || []).map((o) => cols.map((c) => o[c])));
      });
    } catch (e) {
      // One bad read shouldn't fail the others: run them one by one.
      for (const it of list) { try { it.resolve(await d1.prepare(it.s).bind(...it.params).raw()); } catch (err) { it.reject(err); } }
    }
  }
  async _run(s, params) { this.queries++; const r = await this.d1.prepare(s).bind(...params).run(); return { rowsAffected: r.meta ? r.meta.changes : 0 }; }
}

// ---------------------------------------------------------------- schema
function columnDDL(c, inCreate) {
  const type = { serial: "INTEGER", integer: "INTEGER", text: "TEXT", numeric: "REAL", boolean: "INTEGER", timestamp: "INTEGER", jsonb: "TEXT" }[c.kind];
  let s = `${q(c.name)} ${type}`;
  if (c.isPk) s += c.kind === "serial" ? " PRIMARY KEY AUTOINCREMENT" : " PRIMARY KEY";
  if (c.isNotNull && !c.isPk) s += " NOT NULL";
  if (c.hasDefault && !c.isDefaultNow && c.defaultValue !== undefined && typeof c.defaultValue !== "function") s += ` DEFAULT ${literal(c, c.defaultValue)}`;
  // Time columns fill themselves in (ms since 1970), like Postgres' now(). SQLite only allows this when the table is created.
  if (c.isDefaultNow && inCreate) s += ` DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER))`;
  if (c.ref) {
    const target = c.ref.fn();
    const od = c.ref.opts.onDelete;
    s += ` REFERENCES ${q(tableName(target.table))}(${q(target.name)})${od ? ` ON DELETE ${od.toUpperCase()}` : ""}`;
  }
  return s;
}
export function createTableSQL(t) {
  const m = t[TABLE];
  const out = [`CREATE TABLE IF NOT EXISTS ${q(m.name)} (${m.cols.map((c) => columnDDL(c, true)).join(", ")})`];
  for (const ix of m.indexes) out.push(`CREATE ${ix.unique ? "UNIQUE " : ""}INDEX IF NOT EXISTS ${q(ix.name)} ON ${q(m.name)} (${ix.cols.map((c) => q(c.name)).join(", ")})`);
  return out;
}
// Creates missing tables, columns and indexes. Safe to run again: it only adds what's missing.
function schemaSig(tables) {
  let h = 2166136261; const str = tables.flatMap(createTableSQL).join(";");
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(16) + ":" + str.length;
}
export async function ensureSchema(d1, tables, seed) {
  const sig = schemaSig(tables);
  let fresh = true;
  try {
    const row = await d1.prepare(`SELECT sig FROM "_seer_schema" WHERE id = 1`).first();
    fresh = !row;
    if (row && row.sig === sig) return { added: 0, cached: true };
  } catch {}
  const r = await buildSchema(d1, tables);
  // A brand-new database gets the starting catalog once (a restore replaces it).
  if (fresh && seed && seed.length) await d1.batch(seed.map((q2) => d1.prepare(q2)));
  await d1.batch([
    d1.prepare(`CREATE TABLE IF NOT EXISTS "_seer_schema" (id INTEGER PRIMARY KEY, sig TEXT NOT NULL)`),
    d1.prepare(`INSERT INTO "_seer_schema" (id, sig) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET sig = excluded.sig`).bind(sig)
  ]);
  return r;
}
async function buildSchema(d1, tables) {
  const ordered = [...tables];
  await d1.batch(ordered.flatMap(createTableSQL).filter((s) => s.startsWith("CREATE TABLE")).map((s) => d1.prepare(s)));
  const infos = await d1.batch(ordered.map((t) => d1.prepare(`PRAGMA table_info(${q(tableName(t))})`)));
  const adds = [];
  ordered.forEach((t, i) => {
    const have = new Set((infos[i].results || []).map((r) => r.name));
    for (const c of tableColumns(t)) if (!have.has(c.name)) {
      // A new NOT NULL column needs a default for the rows already there.
      const base = { ...c, isPk: false, ref: null };
      let ddl = columnDDL(Object.assign(Object.create(Column.prototype), base));
      if (c.isNotNull && !(c.hasDefault && !c.isDefaultNow)) ddl = ddl.replace(" NOT NULL", "") ;
      adds.push(`ALTER TABLE ${q(tableName(t))} ADD COLUMN ${ddl}`);
    }
  });
  const idx = ordered.flatMap(createTableSQL).filter((s) => s.startsWith("CREATE") && s.includes("INDEX"));
  const stmts = [...adds, ...idx];
  if (stmts.length) await d1.batch(stmts.map((s) => d1.prepare(s)));
  return { added: adds.length };
}
// For restoring backups: converts a stored row (snake_case keys, Postgres formats) into insert values.
export function rowFromBackup(t, raw) {
  const out = {};
  for (const c of tableColumns(t)) {
    let v = raw[c.name] !== undefined ? raw[c.name] : raw[c.key];
    // An older backup may not have a newer column: give required ones a blank value.
    if (v === undefined || (v === null && c.isNotNull && !c.isPk)) {
      if (!c.isNotNull || c.hasDefault || c.isPk) continue;
      v = { text: "", integer: 0, numeric: "0", boolean: false, jsonb: null, timestamp: new Date() }[c.kind];
      if (c.kind === "jsonb") v = [];
      if (v === undefined) continue;
    }
    if (v !== null) {
      if (c.kind === "timestamp") { const d = new Date(v); v = Number.isNaN(d.getTime()) ? null : d; }
      else if (c.kind === "boolean") v = v === true || v === 1 || v === "t" || v === "true" || v === "1";
      else if (c.kind === "jsonb") { if (typeof v === "string") { try { v = JSON.parse(v); } catch { /* keep text */ } } }
      else if (c.kind === "integer" || c.kind === "serial") v = Number(v);
      else if (c.kind === "numeric") v = String(v);
    }
    out[c.key] = v;
  }
  return out;
}
