import { Env, errorResponse, jsonResponse } from '../../../server/cf-env';
import type { Product } from '../../../shared/types';

export const onRequestPut: PagesFunction<Env> = async ({ params, request, env }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return errorResponse('無効な商品IDです。', 400);
  }

  let body: { name?: string; unit_price?: number };
  try {
    body = await request.json();
  } catch {
    return errorResponse('リクエスト形式が不正です。', 400);
  }

  const name = String(body.name ?? '').trim();
  const unitPrice = Number(body.unit_price);

  if (!name) {
    return errorResponse('商品名を入力してください。', 400);
  }
  if (!Number.isInteger(unitPrice) || unitPrice < 0) {
    return errorResponse('単価は0以上の整数で入力してください。', 400);
  }

  const existing = await env.DB.prepare(
    'SELECT id FROM products WHERE id = ? AND is_active = 1'
  )
    .bind(id)
    .first();

  if (!existing) {
    return errorResponse('商品が見つかりません。', 404);
  }

  const duplicate = await env.DB.prepare(
    'SELECT id FROM products WHERE name = ? AND is_active = 1 AND id != ?'
  )
    .bind(name, id)
    .first();

  if (duplicate) {
    return errorResponse('同じ商品名がすでに他のマスタに登録されています。', 409);
  }

  await env.DB.prepare(
    "UPDATE products SET name = ?, unit_price = ?, updated_at = datetime('now', '+9 hours') WHERE id = ?"
  )
    .bind(name, unitPrice, id)
    .run();

  const updated = await env.DB.prepare(
    'SELECT id, name, unit_price, is_active, created_at FROM products WHERE id = ?'
  )
    .bind(id)
    .first<Product>();

  return jsonResponse({ product: updated });
};

export const onRequestDelete: PagesFunction<Env> = async ({ params, env }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return errorResponse('無効な商品IDです。', 400);
  }

  // 過去データへの参照を壊さないよう論理削除する
  const res = await env.DB.prepare(
    "UPDATE products SET is_active = 0, updated_at = datetime('now', '+9 hours') WHERE id = ? AND is_active = 1"
  )
    .bind(id)
    .run();

  if (res.meta.changes === 0) {
    return errorResponse('商品が見つかりません。', 404);
  }

  return jsonResponse({ ok: true });
};
