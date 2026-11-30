import { Env, errorResponse, jsonResponse } from '../../../../server/cf-env';
import type { DeliveryRecord, MonthlyDetailResponse, MonthlySummaryRow } from '../../../../shared/types';

export const onRequestGet: PagesFunction<Env> = async ({ params, env }) => {
  const ym = String(params.ym ?? '');
  if (!/^\d{4}-\d{2}$/.test(ym)) {
    return errorResponse('年月は YYYY-MM 形式で指定してください。', 400);
  }

  const report = await env.DB.prepare(
    'SELECT year_month, status, total_amount, confirmed_at FROM monthly_reports WHERE year_month = ?'
  )
    .bind(ym)
    .first<{
      year_month: string;
      status: 'draft' | 'confirmed';
      total_amount: number;
      confirmed_at: string | null;
    }>();

  const summaryRes = await env.DB.prepare(
    `SELECT
       product_name_snapshot AS product_name,
       unit_price_snapshot AS unit_price,
       SUM(quantity) AS total_quantity,
       SUM(quantity * unit_price_snapshot) AS total_amount
     FROM deliveries
     WHERE year_month = ?
     GROUP BY product_name_snapshot, unit_price_snapshot
     ORDER BY MIN(id) ASC`
  )
    .bind(ym)
    .all<MonthlySummaryRow>();

  const deliveriesRes = await env.DB.prepare(
    `SELECT
       id,
       year_month,
       delivery_date,
       product_id,
       product_name_snapshot,
       unit_price_snapshot,
       quantity,
       created_at
     FROM deliveries
     WHERE year_month = ?
     ORDER BY delivery_date ASC, id ASC`
  )
    .bind(ym)
    .all<DeliveryRecord>();

  const summary = summaryRes.results ?? [];
  const deliveries = deliveriesRes.results ?? [];

  const grandTotal = summary.reduce((sum, row) => sum + Number(row.total_amount), 0);
  const totalQuantity = summary.reduce((sum, row) => sum + Number(row.total_quantity), 0);

  const payload: MonthlyDetailResponse = {
    year_month: ym,
    status: report?.status ?? 'draft',
    confirmed_at: report?.confirmed_at ?? null,
    grand_total: grandTotal,
    total_quantity: totalQuantity,
    summary,
    deliveries,
  };

  return jsonResponse(payload);
};
