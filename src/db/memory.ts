import fs from 'node:fs';
import path from 'node:path';
import { getTableName, type SQL } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import * as schema from './schema.ts';

type Row = Record<string, unknown>;

const DATE_FIELDS = new Set(['createdAt', 'updatedAt']);

function reviveRow(row: Row): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) {
    if (DATE_FIELDS.has(k) && typeof v === 'string') {
      const d = new Date(v);
      out[k] = Number.isNaN(d.getTime()) ? v : d;
    } else {
      out[k] = v;
    }
  }
  return out;
}

const ALL_TABLES: Record<string, PgTable> = {
  users: schema.users,
  categories: schema.categories,
  products: schema.products,
  discount_codes: schema.discountCodes,
  orders: schema.orders,
  reviews: schema.reviews,
  faqs: schema.faqs,
  tutorial_videos: schema.tutorialVideos,
  site_settings: schema.siteSettings,
  contact_messages: schema.contactMessages,
};

const UNIQUE_KEYS: Record<string, string[]> = {
  users: ['uid'],
  categories: ['slug'],
  products: ['slug'],
  discount_codes: ['code'],
  orders: ['orderNumber'],
  site_settings: ['key'],
};

const colNameToPropByTable = new Map<string, Map<string, string>>();
for (const [tableName, tableObj] of Object.entries(ALL_TABLES)) {
  const map = new Map<string, string>();
  for (const [prop, val] of Object.entries(tableObj)) {
    if (val && typeof val === 'object' && 'name' in val && typeof (val as PgColumn).name === 'string') {
      map.set((val as PgColumn).name, prop);
    }
  }
  colNameToPropByTable.set(tableName, map);
}

function getColumnProp(tableName: string, colName: string): string {
  return colNameToPropByTable.get(tableName)?.get(colName) ?? colName;
}

function unwrapChunkValue(chunk: unknown): unknown {
  if (chunk && typeof chunk === 'object' && 'value' in chunk && !Array.isArray((chunk as { value: unknown }).value)) {
    return (chunk as { value: unknown }).value;
  }
  return chunk;
}

function isStringChunk(chunk: unknown): chunk is { value: string[] } {
  return Boolean(
    chunk &&
      typeof chunk === 'object' &&
      'value' in chunk &&
      Array.isArray((chunk as { value: unknown }).value),
  );
}

function isColumnChunk(chunk: unknown): chunk is { name: string; table?: PgTable } {
  return Boolean(
    chunk &&
      typeof chunk === 'object' &&
      'name' in chunk &&
      'columnType' in chunk,
  );
}

function isSqlObject(val: unknown): val is SQL {
  return Boolean(val && typeof val === 'object' && 'queryChunks' in val && Array.isArray((val as SQL).queryChunks));
}

type Token =
  | { kind: 'str'; text: string }
  | { kind: 'col'; name: string }
  | { kind: 'val'; value: unknown };

function flattenSqlTokens(node: unknown, out: Token[] = []): Token[] {
  if (Array.isArray(node)) {
    for (const item of node) flattenSqlTokens(item, out);
    return out;
  }
  if (isSqlObject(node)) {
    flattenSqlTokens(node.queryChunks, out);
    return out;
  }
  if (isStringChunk(node)) {
    const text = node.value.join('');
    if (text) out.push({ kind: 'str', text });
    return out;
  }
  if (isColumnChunk(node)) {
    out.push({ kind: 'col', name: node.name });
    return out;
  }
  out.push({ kind: 'val', value: unwrapChunkValue(node) });
  return out;
}

function ilikeMatch(haystack: unknown, pattern: string): boolean {
  if (haystack == null) return false;
  const escaped = pattern
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/%/g, '.*')
    .replace(/_/g, '.');
  return new RegExp(`^${escaped}$`, 'i').test(String(haystack));
}

function evaluateWhere(row: Row, tableName: string, whereSql: SQL | undefined): boolean {
  if (!whereSql) return true;
  const tokens = flattenSqlTokens(whereSql);
  let pos = 0;

  function parseOr(): boolean {
    let left = parseAnd();
    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.kind === 'str' && /^\s*or\s*$/i.test(tok.text)) {
        pos++;
        const right = parseAnd();
        left = left || right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseAnd(): boolean {
    let left = parsePrimary();
    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.kind === 'str' && /^\s*and\s*$/i.test(tok.text)) {
        pos++;
        const right = parsePrimary();
        left = left && right;
      } else {
        break;
      }
    }
    return left;
  }

  function parsePrimary(): boolean {
    const tok = tokens[pos];
    if (!tok) return true;
    if (tok.kind === 'str' && tok.text.trim() === '(') {
      pos++;
      const res = parseOr();
      if (tokens[pos]?.kind === 'str' && tokens[pos].kind === 'str' && (tokens[pos] as { kind: 'str'; text: string }).text.trim() === ')') {
        pos++;
      }
      return res;
    }
    if (tok.kind === 'col') {
      const prop = getColumnProp(tableName, tok.name);
      pos++;
      const opTok = tokens[pos];
      if (!opTok || opTok.kind !== 'str') return true;
      const op = opTok.text.trim().toLowerCase();
      pos++;
      const valTok = tokens[pos];
      const val = valTok && valTok.kind === 'val' ? valTok.value : undefined;
      if (valTok) pos++;

      const rowVal = row[prop];
      if (op === '=') return rowVal === val;
      if (op === '<>' || op === '!=') return rowVal !== val;
      if (op === '>=') return Number(rowVal) >= Number(val);
      if (op === '>') return Number(rowVal) > Number(val);
      if (op === '<=') return Number(rowVal) <= Number(val);
      if (op === '<') return Number(rowVal) < Number(val);
      if (op === 'ilike') return ilikeMatch(rowVal, String(val ?? ''));
      if (op === 'like') return ilikeMatch(rowVal, String(val ?? ''));
      return true;
    }
    pos++;
    return true;
  }

  return parseOr();
}

function evaluateUpdateValue(row: Row, tableName: string, val: unknown): unknown {
  if (!isSqlObject(val)) return val;
  const tokens = flattenSqlTokens(val);
  if (tokens.length >= 3 && tokens[0].kind === 'col' && tokens[1].kind === 'str' && tokens[2].kind === 'val') {
    const prop = getColumnProp(tableName, tokens[0].name);
    const cur = Number(row[prop] ?? 0);
    const delta = Number(tokens[2].value ?? 0);
    const op = tokens[1].text.trim();
    if (op === '+') return cur + delta;
    if (op === '-') return cur - delta;
  }
  return val;
}

function sortRows(rows: Row[], tableName: string, orderByArgs: unknown[]): Row[] {
  if (orderByArgs.length === 0) return rows;
  const specs = orderByArgs.map((arg) => {
    if (isSqlObject(arg)) {
      const tokens = flattenSqlTokens(arg);
      const colTok = tokens.find((t) => t.kind === 'col') as { kind: 'col'; name: string } | undefined;
      const isDesc = tokens.some((t) => t.kind === 'str' && /\bdesc\b/i.test(t.text));
      return { prop: colTok ? getColumnProp(tableName, colTok.name) : 'id', desc: isDesc };
    }
    if (isColumnChunk(arg)) {
      return { prop: getColumnProp(tableName, arg.name), desc: false };
    }
    return { prop: 'id', desc: false };
  });

  return [...rows].sort((a, b) => {
    for (const spec of specs) {
      const av = a[spec.prop];
      const bv = b[spec.prop];
      if (av === bv) continue;
      if (av == null) return spec.desc ? 1 : -1;
      if (bv == null) return spec.desc ? -1 : 1;
      let cmp = 0;
      if (av instanceof Date && bv instanceof Date) {
        cmp = av.getTime() - bv.getTime();
      } else if (typeof av === 'number' && typeof bv === 'number') {
        cmp = av - bv;
      } else {
        cmp = String(av).localeCompare(String(bv));
      }
      if (cmp !== 0) return spec.desc ? -cmp : cmp;
    }
    return 0;
  });
}

function projectRow(row: Row, projection?: Record<string, unknown>): Row {
  if (!projection) return { ...row };
  const out: Row = {};
  for (const key of Object.keys(projection)) {
    out[key] = row[key];
  }
  return out;
}

function applyDefaults(tableName: string, input: Row, nextId: number): Row {
  const now = new Date();
  const base: Row = { id: nextId, ...input };
  switch (tableName) {
    case 'users':
      return { role: 'customer', createdAt: now, ...base };
    case 'categories':
      return { sortOrder: 0, ...base };
    case 'products':
      return {
        originalPriceInr: null,
        backPreviewImage: null,
        inventory: 50,
        badge: null,
        isTrending: false,
        isBestseller: false,
        isNewArrival: false,
        popularityScore: 100,
        cardAccentColor: '#1E40AF',
        createdAt: now,
        ...base,
      };
    case 'discount_codes':
      return { minOrderInr: 0, active: true, createdAt: now, ...base };
    case 'orders':
      return {
        customerEmail: null,
        discountCode: null,
        discountInr: 0,
        paymentStatus: 'paid',
        razorpayOrderId: null,
        razorpayPaymentId: null,
        orderStatus: 'confirmed',
        courierName: null,
        trackingNumber: null,
        trackingUrl: null,
        createdAt: now,
        updatedAt: now,
        ...base,
      };
    case 'reviews':
      return {
        city: 'New Delhi',
        productName: null,
        imageUrl: null,
        isPublished: true,
        createdAt: now,
        ...base,
      };
    case 'faqs':
      return { category: 'general', sortOrder: 0, ...base };
    case 'tutorial_videos':
      return { durationLabel: '0:45', sortOrder: 0, ...base };
    case 'site_settings':
      return {
        announcementActive: true,
        shippingFeeInr: 49,
        freeShippingThresholdInr: 399,
        upiId: '',
        upiPayeeName: 'TAPDILLI',
        upiQrImageUrl: null,
        updatedAt: now,
        ...base,
      };
    case 'contact_messages':
      return { orderNumber: null, status: 'open', createdAt: now, ...base };
    default:
      return base;
  }
}

export function createMemoryDb(persistFilePath?: string) {
  const tables = new Map<string, Row[]>();
  const seq = new Map<string, number>();

  for (const name of Object.keys(ALL_TABLES)) {
    tables.set(name, []);
    seq.set(name, 1);
  }

  if (persistFilePath && fs.existsSync(persistFilePath)) {
    try {
      const raw = fs.readFileSync(persistFilePath, 'utf8');
      const parsed = JSON.parse(raw) as {
        tables?: Record<string, Row[]>;
        seq?: Record<string, number>;
      };
      if (parsed && parsed.tables && typeof parsed.tables === 'object') {
        for (const [name, rows] of Object.entries(parsed.tables)) {
          if (Array.isArray(rows)) {
            tables.set(name, rows.map(reviveRow));
          }
        }
      }
      if (parsed && parsed.seq && typeof parsed.seq === 'object') {
        for (const [name, nextVal] of Object.entries(parsed.seq)) {
          if (typeof nextVal === 'number' && Number.isFinite(nextVal)) {
            seq.set(name, nextVal);
          }
        }
      }
    } catch (err) {
      console.warn('[AI Studio] Unable to load persisted local database, starting fresh:', err);
    }
  }

  let inTransaction = false;

  function persistToDisk() {
    if (!persistFilePath || inTransaction) return;
    try {
      const dir = path.dirname(persistFilePath);
      fs.mkdirSync(dir, { recursive: true });
      const payload = {
        tables: Object.fromEntries(tables.entries()),
        seq: Object.fromEntries(seq.entries()),
      };
      const tmpPath = `${persistFilePath}.tmp-${process.pid}-${Date.now()}`;
      fs.writeFileSync(tmpPath, JSON.stringify(payload), 'utf8');
      fs.renameSync(tmpPath, persistFilePath);
    } catch (err) {
      console.error('[AI Studio] Failed to persist local database:', err);
    }
  }

  function getRows(tableName: string): Row[] {
    let list = tables.get(tableName);
    if (!list) {
      list = [];
      tables.set(tableName, list);
      seq.set(tableName, 1);
    }
    return list;
  }

  function createRunner() {
    const runner = {
      select(projection?: Record<string, unknown>) {
        let targetTable = '';
        let whereClause: SQL | undefined;
        let orderClause: unknown[] = [];
        let limitCount: number | undefined;

        const exec = async () => {
          const rows = getRows(targetTable).filter((r) => evaluateWhere(r, targetTable, whereClause));
          if (projection && 'value' in projection && Object.keys(projection).length === 1) {
            return [{ value: rows.length }];
          }
          const sorted = sortRows(rows, targetTable, orderClause);
          const sliced = typeof limitCount === 'number' ? sorted.slice(0, limitCount) : sorted;
          return sliced.map((r) => projectRow(r, projection));
        };

        const builder = {
          from(table: PgTable) {
            targetTable = getTableName(table);
            return builder;
          },
          where(cond: SQL | undefined) {
            whereClause = cond;
            return builder;
          },
          orderBy(...args: unknown[]) {
            orderClause = args;
            return builder;
          },
          limit(n: number) {
            limitCount = n;
            return builder;
          },
          then<TResult1 = Row[], TResult2 = never>(
            onfulfilled?: ((value: Row[]) => TResult1 | PromiseLike<TResult1>) | null,
            onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
          ) {
            return exec().then(onfulfilled, onrejected);
          },
        };
        return builder;
      },

      insert(table: PgTable) {
        const tableName = getTableName(table);
        let payload: Row[] = [];
        let ignoreConflict = false;
        let conflictSpec: { target: PgColumn; set: Row } | null = null;
        let returnProjection: Record<string, unknown> | undefined;
        let shouldReturn = false;

        const exec = async () => {
          const list = getRows(tableName);
          const uniqueCols = UNIQUE_KEYS[tableName] ?? [];
          const inserted: Row[] = [];

          for (const item of payload) {
            if (conflictSpec) {
              const targetProp = getColumnProp(tableName, conflictSpec.target.name);
              const existingIdx = list.findIndex((r) => r[targetProp] === item[targetProp]);
              if (existingIdx >= 0) {
                list[existingIdx] = { ...list[existingIdx], ...conflictSpec.set };
                inserted.push(list[existingIdx]);
                continue;
              }
            } else {
              const dup = uniqueCols.some((uProp) =>
                item[uProp] !== undefined && list.some((r) => r[uProp] === item[uProp]),
              );
              if (dup) {
                if (ignoreConflict) continue;
                throw new Error(`Duplicate key in ${tableName}`);
              }
            }

            const nextId = seq.get(tableName) ?? 1;
            seq.set(tableName, nextId + 1);
            const row = applyDefaults(tableName, item, nextId);
            list.push(row);
            inserted.push(row);
          }

          if (inserted.length > 0 || conflictSpec) {
            persistToDisk();
          }

          return shouldReturn ? inserted.map((r) => projectRow(r, returnProjection)) : inserted;
        };

        const builder = {
          values(vals: Row | Row[]) {
            payload = Array.isArray(vals) ? vals : [vals];
            return builder;
          },
          onConflictDoNothing() {
            ignoreConflict = true;
            return builder;
          },
          onConflictDoUpdate(spec: { target: PgColumn; set: Row }) {
            conflictSpec = spec;
            return builder;
          },
          returning(projection?: Record<string, unknown>) {
            shouldReturn = true;
            returnProjection = projection;
            return builder;
          },
          then<TResult1 = Row[], TResult2 = never>(
            onfulfilled?: ((value: Row[]) => TResult1 | PromiseLike<TResult1>) | null,
            onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
          ) {
            return exec().then(onfulfilled, onrejected);
          },
        };
        return builder;
      },

      update(table: PgTable) {
        const tableName = getTableName(table);
        let patch: Row = {};
        let whereClause: SQL | undefined;
        let returnProjection: Record<string, unknown> | undefined;
        let shouldReturn = false;

        const exec = async () => {
          const list = getRows(tableName);
          const updated: Row[] = [];
          for (let i = 0; i < list.length; i++) {
            if (!evaluateWhere(list[i], tableName, whereClause)) continue;
            const nextRow = { ...list[i] };
            for (const [k, v] of Object.entries(patch)) {
              nextRow[k] = evaluateUpdateValue(list[i], tableName, v);
            }
            list[i] = nextRow;
            updated.push(nextRow);
          }
          if (updated.length > 0) {
            persistToDisk();
          }
          return shouldReturn ? updated.map((r) => projectRow(r, returnProjection)) : updated;
        };

        const builder = {
          set(values: Row) {
            patch = values;
            return builder;
          },
          where(cond: SQL | undefined) {
            whereClause = cond;
            return builder;
          },
          returning(projection?: Record<string, unknown>) {
            shouldReturn = true;
            returnProjection = projection;
            return builder;
          },
          then<TResult1 = Row[], TResult2 = never>(
            onfulfilled?: ((value: Row[]) => TResult1 | PromiseLike<TResult1>) | null,
            onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
          ) {
            return exec().then(onfulfilled, onrejected);
          },
        };
        return builder;
      },

      delete(table: PgTable) {
        const tableName = getTableName(table);
        let whereClause: SQL | undefined;
        let returnProjection: Record<string, unknown> | undefined;
        let shouldReturn = false;

        const exec = async () => {
          const list = getRows(tableName);
          const deleted: Row[] = [];
          const remaining: Row[] = [];
          for (const r of list) {
            if (evaluateWhere(r, tableName, whereClause)) {
              deleted.push(r);
            } else {
              remaining.push(r);
            }
          }
          tables.set(tableName, remaining);
          if (deleted.length > 0) {
            persistToDisk();
          }
          return shouldReturn ? deleted.map((r) => projectRow(r, returnProjection)) : [];
        };

        const builder = {
          where(cond: SQL | undefined) {
            whereClause = cond;
            return builder;
          },
          returning(projection?: Record<string, unknown>) {
            shouldReturn = true;
            returnProjection = projection;
            return builder;
          },
          then<TResult1 = Row[], TResult2 = never>(
            onfulfilled?: ((value: Row[]) => TResult1 | PromiseLike<TResult1>) | null,
            onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
          ) {
            return exec().then(onfulfilled, onrejected);
          },
        };
        return builder;
      },
    };

    return {
      ...runner,
      async transaction<T>(fn: (tx: typeof runner) => Promise<T>): Promise<T> {
        const snapshot = new Map<string, Row[]>();
        for (const [k, v] of tables.entries()) {
          snapshot.set(k, v.map((r) => ({ ...r })));
        }
        const seqSnapshot = new Map(seq);
        inTransaction = true;
        try {
          const result = await fn(runner);
          inTransaction = false;
          persistToDisk();
          return result;
        } catch (err) {
          inTransaction = false;
          tables.clear();
          for (const [k, v] of snapshot.entries()) tables.set(k, v);
          seq.clear();
          for (const [k, v] of seqSnapshot.entries()) seq.set(k, v);
          throw err;
        }
      },
    };
  }

  return createRunner();
}
