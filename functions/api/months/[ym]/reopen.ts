import { Env, errorResponse, jsonResponse } from '../../../../server/cf-env';

export const onRequestPost: PagesFunction<Env> = async ({ params, env }) => {
  const ym = String(params.ym ?? '');
  if (!/^\d{4}-\d{2}$/.test(ym)) {
    return errorResponse('年月は YYYY-MM 形式で指定してください。', 400);
  }

  await env.DB.prepare(
    `UPDATE monthly_reports
     SET status = 'draft',
         confirmed_at = NULL,
         updated_at = datetime('now', '+9 hours')
     WHERE year_month = ?`
  )
    .bind(ym)
    .run();

  return jsonResponse({ ok: true, year_month: ym, status: 'draft' });
};
