import { Env, errorResponse, jsonResponse } from '../../../server/cf-env';
import type {
  CreateDeliveriesResponse,
  DeliveryItemPayload,
  ItemCategory,
  Product,
} from '../../../shared/types';

interface ValidatedItem {
  product_name: string;
  unit_price: number;
  quantity: number;
  update_master_price: boolean;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: {
    delivery_date?: string;
    category?: ItemCategory;
    items?: DeliveryItemPayload[];
  };
  try {
    body = await request.json();
  } catch {
    return errorResponse('リクエスト形式が不正です。', 400);
  }

  const deliveryDate = String(body.delivery_date ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate)) {
    return errorResponse('日付は YYYY-MM-DD 形式で指定してください。', 400);
  }

  const category: ItemCategory =
    body.category === 'material' ? 'material' : 'product';
  const label = category === 'material' ? '商材' : '商品';

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) {
    return errorResponse(`${label}を1件以上追加してください。`, 400);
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

  // 入力バリデーション
  const items: ValidatedItem[] = [];
  for (let i = 0; i < rawItems.length; i++) {
    const raw = rawItems[i];
    const productName = String(raw.product_name ?? '').trim();
    const unitPrice = Number(raw.unit_price);
    const quantity = Number(raw.quantity);

    if (!productName) {
      return errorResponse(`${i + 1}行目の${label}名を入力してください。`, 400);
    }
    if (!Number.isInteger(unitPrice) || unitPrice < 0) {
      return errorResponse(
        `${i + 1}行目の単価は0以上の整数で入力してください。`,
        400
      );
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return errorResponse(
        `${i + 1}行目の数量は1以上の整数で入力してください。`,
        400
      );
    }

    items.push({
      product_name: productName,
      unit_price: unitPrice,
      quantity,
      update_master_price: Boolean(raw.update_master_price),
    });
  }

  // 同じ区分の有効マスタを全件取得し、名称で引けるようにする
  const productsRes = await env.DB.prepare(
    'SELECT id, name, unit_price, category, is_active FROM products WHERE is_active = 1 AND category = ?'
  )
    .bind(category)
    .all<Product>();

  const productByName = new Map<string, Product>();
  for (const p of productsRes.results ?? []) {
    productByName.set(p.name.trim(), p);
  }

  // 未登録の項目を順次マスタへ自動登録（同一送信内の重複名称は1回だけ登録）
  const autoRegisteredProducts: string[] = [];
  const masterPriceUpdates = new Map<number, number>();
  const resolvedItems: Array<{ product_id: number; item: ValidatedItem }> = [];

  for (const item of items) {
    let product = productByName.get(item.product_name);

    if (!product) {
      const insertRes = await env.DB.prepare(
        'INSERT INTO products (name, unit_price, category, is_active) VALUES (?, ?, ?, 1)'
      )
        .bind(item.product_name, item.unit_price, category)
        .run();

      const newId = Number(insertRes.meta.last_row_id);
      product = {
        id: newId,
        name: item.product_name,
        unit_price: item.unit_price,
        category,
        is_active: 1,
      };
      productByName.set(item.product_name, product);
      autoRegisteredProducts.push(item.product_name);
    } else if (item.update_master_price && product.unit_price !== item.unit_price) {
      masterPriceUpdates.set(product.id, item.unit_price);
      product.unit_price = item.unit_price;
    }

    resolvedItems.push({ product_id: product.id, item });
  }

  const statements: D1PreparedStatement[] = [];

  // 既存マスタの単価更新が指定されていた場合のみマスタ単価を更新（過去明細には影響しない）
  for (const [productId, newPrice] of masterPriceUpdates.entries()) {
    statements.push(
      env.DB.prepare(
        "UPDATE products SET unit_price = ?, updated_at = datetime('now', '+9 hours') WHERE id = ?"
      ).bind(newPrice, productId)
    );
  }

  // monthly_reports レコードを確実に作成
  statements.push(
    env.DB.prepare(
      `INSERT OR IGNORE INTO monthly_reports (year_month, status, total_amount)
       VALUES (?, 'draft', 0)`
    ).bind(yearMonth)
  );

  // 各項目を明細に挿入（入力時の名称・単価をスナップショット保存）
  for (const { product_id, item } of resolvedItems) {
    statements.push(
      env.DB.prepare(
        `INSERT INTO deliveries
          (year_month, delivery_date, category, product_id, product_name_snapshot, unit_price_snapshot, quantity)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        yearMonth,
        deliveryDate,
        category,
        product_id,
        item.product_name,
        item.unit_price,
        item.quantity
      )
    );
  }

  // 両方の合計金額（商品＋商材）を再計算して monthly_reports に反映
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

  const response: CreateDeliveriesResponse = {
    ok: true,
    year_month: yearMonth,
    category,
    inserted_count: items.length,
    auto_registered_products: autoRegisteredProducts,
  };

  return jsonResponse(response, 201);
};
