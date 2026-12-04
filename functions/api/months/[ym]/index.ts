import { Env, errorResponse, jsonResponse } from '../../../../server/cf-env';
import type {
  DeliveryRecord,
  ItemCategory,
  MonthlyDetailResponse,
  MonthlySummaryRow,
} from '../../../../shared/types';

interface SummaryQueryRow extends MonthlySummaryRow {
  category: ItemCategory;
}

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
       category,
       product_name_snapshot AS product_name,
       unit_price_snapshot AS unit_price,
       SUM(quantity) AS total_quantity,
       SUM(quantity * unit_price_snapshot) AS total_amount
     FROM deliveries
     WHERE year_month = ?
     GROUP BY category, product_name_snapshot, unit_price_snapshot
     ORDER BY MIN(id) ASC`
  )
    .bind(ym)
    .all<SummaryQueryRow>();

  const deliveriesRes = await env.DB.prepare(
    `SELECT
       id,
       year_month,
       delivery_date,
       category,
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

  const allSummary = summaryRes.results ?? [];
  const productSummary: MonthlySummaryRow[] = [];
  const materialSummary: MonthlySummaryRow[] = [];

  for (const row of allSummary) {
    const cleanRow: MonthlySummaryRow = {
      product_name: row.product_name,
      unit_price: Number(row.unit_price),
      total_quantity: Number(row.total_quantity),
      total_amount: Number(row.total_amount),
    };
    if (row.category === 'material') {
      materialSummary.push(cleanRow);
    } else {
      productSummary.push(cleanRow);
    }
  }

  const productSubtotal = productSummary.reduce(
    (sum, r) => sum + r.total_amount,
    0
  );
  const productTotalQuantity = productSummary.reduce(
    (sum, r) => sum + r.total_quantity,
    0
  );

  const materialSubtotal = materialSummary.reduce(
    (sum, r) => sum + r.total_amount,
    0
  );
  const materialTotalQuantity = materialSummary.reduce(
    (sum, r) => sum + r.total_quantity,
    0
  );

  const deliveries = deliveriesRes.results ?? [];

  const payload: MonthlyDetailResponse = {
    year_month: ym,
    status: report?.status ?? 'draft',
    confirmed_at: report?.confirmed_at ?? null,
    product_summary: productSummary,
    product_subtotal: productSubtotal,
    product_total_quantity: productTotalQuantity,
    material_summary: materialSummary,
    material_subtotal: materialSubtotal,
    material_total_quantity: materialTotalQuantity,
    grand_total: productSubtotal + materialSubtotal,
    total_quantity: productTotalQuantity + materialTotalQuantity,
    deliveries,
  };

  return jsonResponse(payload);
};
