import { Env, errorResponse, jsonResponse } from '../../../server/cf-env';
import type { Product } from '../../../shared/types';

interface DeliveryItemInput {
  product_id: number;
  quantity: number;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: { delivery_date?: string; items?: DeliveryItemInput[] };
  try {
    body = await request.json();
  } catch {
    return errorResponse('リクエスト形式が不正です。', 400);
  }

  const deliveryDate = String(body.delivery_date ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate)) {
    return errorResponse('納品日は YYYY-MM-DD 形式で指定してください。', 400);
  }

  const items = Array.isArray(body.items) ? body.items : [];
  if (items.length === 0) {
    return errorResponse('商品を1件以上追加してください。', 400);
  }

  const yearMonth = deliveryDate.slice(0, 7);

  // 月次確定済みチェック
  const report = await env.DB.prepare(
    'SELECT status FROM monthly_reports WHERE year_month = ?'
  )
    .bind(yearMonth)
    .first<{ status: string }>();

  if (report?.status === 'confirmed') {
    return errorResponse(
      `${yearMonth} はすでに月次確定済みです。追加するには確定を解除してください。`,
      409
    );
  }

  // バリデーションと商品ID収集
  const productIds = new Set<number>();
  for (const item of items) {
    const pid = Number(item.product_id);
    const qty = Number(item.quantity);
    if (!Number.isInteger(pid) || pid <= 0) {
      return errorResponse('商品が正しく選択されていません。', 400);
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      return errorResponse('数量は1以上の整数で入力してください。', 400);
    }
    productIds.add(pid);
  }

  // マスタから最新の商品名・単価を取得（登録時点のスナップショットとして使用）
  const idList = Array.from(productIds);
  const placeholders = idList.map(() => '?').join(', ');
  const productsRes = await env.DB.prepare(
    `SELECT id, name, unit_price, is_active FROM products WHERE id IN (${placeholders}) AND is_active = 1`
  )
    .bind(...idList)
    .all<Product>();

  const productMap = new Map<number, Product>();
  for (const p of productsRes.results ?? []) {
    productMap.set(p.id, p);
  }

  for (const pid of idList) {
    if (!productMap.has(pid)) {
      return errorResponse('選択された商品マスタが見つかりません。画面を再読み込みしてください。', 400);
    }
  }

  const statements: D1PreparedStatement[] = [];

  // monthly_reports レコードを確実に作成
  statements.push(
    env.DB.prepare(
      `INSERT OR IGNORE INTO monthly_reports (year_month, status, total_amount)
       VALUES (?, 'draft', 0)`
    ).bind(yearMonth)
  );

  // 各商品を納品明細に挿入（商品名・単価をスナップショット保存）
  for (const item of items) {
    const product = productMap.get(Number(item.product_id))!;
    statements.push(
      env.DB.prepare(
        `INSERT INTO deliveries
          (year_month, delivery_date, product_id, product_name_snapshot, unit_price_snapshot, quantity)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(
        yearMonth,
        deliveryDate,
        product.id,
        product.name,
        product.unit_price,
        Number(item.quantity)
      )
    );
  }

  // 合計金額を再計算して monthly_reports に反映
  statements.push(
    env.DB.prepare(
      `UPDATE monthly_reports
       SET total_amount = COALESCE(
             (SELECT SUM(quantity * unit_price_snapshot) FROM deliveries WHERE year_month = ?),
             0
           ),
           updated_at = datetime('now', '+9 hours')
       WHERE year_month = ?`
    ).bind(yearMonth, yearMonth)
  );

  await env.DB.batch(statements);

  return jsonResponse({ ok: true, year_month: yearMonth, inserted_count: items.length }, 201);
};
