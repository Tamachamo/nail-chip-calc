import { Env, errorResponse, jsonResponse } from '../../../server/cf-env';
import type { ItemCategory, Product } from '../../../shared/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const categoryParam = url.searchParams.get('category');

  if (categoryParam === 'product' || categoryParam === 'material') {
    const { results } = await env.DB.prepare(
      'SELECT id, name, unit_price, category, is_active, created_at FROM products WHERE is_active = 1 AND category = ? ORDER BY id ASC'
    )
      .bind(categoryParam)
      .all<Product>();

    return jsonResponse({ products: results ?? [] });
  }

  const { results } = await env.DB.prepare(
    'SELECT id, name, unit_price, category, is_active, created_at FROM products WHERE is_active = 1 ORDER BY id ASC'
  ).all<Product>();

  return jsonResponse({ products: results ?? [] });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: { name?: string; unit_price?: number; category?: ItemCategory };
  try {
    body = await request.json();
  } catch {
    return errorResponse('リクエスト形式が不正です。', 400);
  }

  const name = String(body.name ?? '').trim();
  const unitPrice = Number(body.unit_price);
  const category: ItemCategory =
    body.category === 'material' ? 'material' : 'product';
  const label = category === 'material' ? '商材' : '商品';

  if (!name) {
    return errorResponse(`${label}名を入力してください。`, 400);
  }
  if (!Number.isInteger(unitPrice) || unitPrice < 0) {
    return errorResponse('単価は0以上の整数で入力してください。', 400);
  }

  const duplicate = await env.DB.prepare(
    'SELECT id FROM products WHERE name = ? AND category = ? AND is_active = 1'
  )
    .bind(name, category)
    .first();

  if (duplicate) {
    return errorResponse(
      `同じ${label}名がすでにマスタに登録されています。`,
      409
    );
  }

  const result = await env.DB.prepare(
    'INSERT INTO products (name, unit_price, category, is_active) VALUES (?, ?, ?, 1)'
  )
    .bind(name, unitPrice, category)
    .run();

  const inserted = await env.DB.prepare(
    'SELECT id, name, unit_price, category, is_active, created_at FROM products WHERE id = ?'
  )
    .bind(result.meta.last_row_id)
    .first<Product>();

  return jsonResponse({ product: inserted }, 201);
};
