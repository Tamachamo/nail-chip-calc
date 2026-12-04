export interface Env {
  DB: D1Database;
  APP_PASSCODE?: string;
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function errorResponse(message: string, status = 400): Response {
  return jsonResponse({ error: message }, status);
}

let schemaPromise: Promise<void> | null = null;

/**
 * 既存の D1 テーブルに category カラムが無い場合、自動で追加する
 */
export async function ensureCategorySchema(db: D1Database): Promise<void> {
  if (schemaPromise) {
    return schemaPromise;
  }

  schemaPromise = (async () => {
    const [productCols, deliveryCols] = await Promise.all([
      db.prepare('PRAGMA table_info(products)').all<{ name: string }>(),
      db.prepare('PRAGMA table_info(deliveries)').all<{ name: string }>(),
    ]);

    const hasProductCat = (productCols.results ?? []).some(
      (c) => c.name === 'category'
    );
    const hasDeliveryCat = (deliveryCols.results ?? []).some(
      (c) => c.name === 'category'
    );

    if (!hasProductCat) {
      try {
        await db
          .prepare(
            "ALTER TABLE products ADD COLUMN category TEXT NOT NULL DEFAULT 'product'"
          )
          .run();
      } catch (err) {
        if (!String(err).toLowerCase().includes('duplicate column')) {
          throw err;
        }
      }
    }

    if (!hasDeliveryCat) {
      try {
        await db
          .prepare(
            "ALTER TABLE deliveries ADD COLUMN category TEXT NOT NULL DEFAULT 'product'"
          )
          .run();
      } catch (err) {
        if (!String(err).toLowerCase().includes('duplicate column')) {
          throw err;
        }
      }
    }
  })().catch((err) => {
    schemaPromise = null;
    throw err;
  });

  return schemaPromise;
}
