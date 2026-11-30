import { Env, jsonResponse } from '../../../server/cf-env';
import type { MonthListItem } from '../../../shared/types';

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const { results } = await env.DB.prepare(
    `SELECT
       m.year_month,
       m.status,
       COALESCE(d.calc_total, m.total_amount, 0) AS total_amount,
       m.confirmed_at,
       COALESCE(d.cnt, 0) AS delivery_count
     FROM monthly_reports m
     LEFT JOIN (
       SELECT
         year_month,
         COUNT(*) AS cnt,
         SUM(quantity * unit_price_snapshot) AS calc_total
       FROM deliveries
       GROUP BY year_month
     ) d ON m.year_month = d.year_month
     WHERE m.status = 'confirmed' OR COALESCE(d.cnt, 0) > 0
     ORDER BY m.year_month DESC`
  ).all<MonthListItem>();

  return jsonResponse({ months: results ?? [] });
};
