import { Env, errorResponse, jsonResponse } from '../../../server/cf-env';

export const onRequestDelete: PagesFunction<Env> = async ({ params, env }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return errorResponse('無効な納品明細IDです。', 400);
  }

  const target = await env.DB.prepare(
    'SELECT id, year_month FROM deliveries WHERE id = ?'
  )
    .bind(id)
    .first<{ id: number; year_month: string }>();

  if (!target) {
    return errorResponse('納品明細が見つかりません。', 404);
  }

  const report = await env.DB.prepare(
    'SELECT status FROM monthly_reports WHERE year_month = ?'
  )
    .bind(target.year_month)
    .first<{ status: string }>();

  if (report?.status === 'confirmed') {
    return errorResponse('確定済みの月のデータは削除できません。確定を解除してから操作してください。', 409);
  }

  await env.DB.batch([
    env.DB.prepare('DELETE FROM deliveries WHERE id = ?').bind(id),
    env.DB.prepare(
      `UPDATE monthly_reports
       SET total_amount = COALESCE(
             (SELECT SUM(quantity * unit_price_snapshot) FROM deliveries WHERE year_month = ?),
             0
           ),
           updated_at = datetime('now', '+9 hours')
       WHERE year_month = ?`
    ).bind(target.year_month, target.year_month),
  ]);

  return jsonResponse({ ok: true });
};
