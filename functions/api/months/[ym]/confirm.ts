import { Env, errorResponse, jsonResponse } from '../../../../server/cf-env';

export const onRequestPost: PagesFunction<Env> = async ({ params, env }) => {
  const ym = String(params.ym ?? '');
  if (!/^\d{4}-\d{2}$/.test(ym)) {
    return errorResponse('年月は YYYY-MM 形式で指定してください。', 400);
  }

  const agg = await env.DB.prepare(
    'SELECT COUNT(*) AS cnt, COALESCE(SUM(quantity * unit_price_snapshot), 0) AS total FROM deliveries WHERE year_month = ?'
  )
    .bind(ym)
    .first<{ cnt: number; total: number }>();

  if (!agg || agg.cnt === 0) {
    return errorResponse('納品データが1件もないため確定できません。', 400);
  }

  await env.DB.prepare(
    `INSERT INTO monthly_reports (year_month, status, total_amount, confirmed_at, updated_at)
     VALUES (?, 'confirmed', ?, datetime('now', '+9 hours'), datetime('now', '+9 hours'))
     ON CONFLICT(year_month) DO UPDATE SET
       status = 'confirmed',
       total_amount = excluded.total_amount,
       confirmed_at = datetime('now', '+9 hours'),
       updated_at = datetime('now', '+9 hours')`
  )
    .bind(ym, agg.total)
    .run();

  return jsonResponse({ ok: true, year_month: ym, status: 'confirmed', total_amount: agg.total });
};
