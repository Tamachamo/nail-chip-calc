import React from 'react';
import type { MonthlySummaryRow } from '../../shared/types';
import { formatYen } from '../lib/format';

interface SummaryTableProps {
  rows: MonthlySummaryRow[];
  totalQuantity: number;
  grandTotal: number;
}

export const SummaryTable: React.FC<SummaryTableProps> = ({
  rows,
  totalQuantity,
  grandTotal,
}) => {
  if (rows.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-stone-200 p-8 text-center text-stone-500 text-sm">
        この月の納品データはまだ登録されていません。「＋ 納品を追加」から登録してください。
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-stone-200 overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-stone-100 border-b border-stone-200 text-stone-600">
              <th className="py-3 px-4 text-left font-semibold">商品</th>
              <th className="py-3 px-4 text-right font-semibold whitespace-nowrap">数量</th>
              <th className="py-3 px-4 text-right font-semibold whitespace-nowrap">単価</th>
              <th className="py-3 px-4 text-right font-semibold whitespace-nowrap">金額</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.map((row, index) => (
              <tr
                key={`${row.product_name}-${row.unit_price}-${index}`}
                className="hover:bg-rose-50/40 transition-colors"
              >
                <td className="py-3 px-4 font-medium text-stone-800">{row.product_name}</td>
                <td className="py-3 px-4 text-right tabular-nums text-stone-700">
                  {row.total_quantity.toLocaleString('ja-JP')}
                </td>
                <td className="py-3 px-4 text-right tabular-nums text-stone-600">
                  {formatYen(row.unit_price)}
                </td>
                <td className="py-3 px-4 text-right tabular-nums font-semibold text-stone-800">
                  {formatYen(row.total_amount)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-rose-50/80 border-t-2 border-rose-200 font-bold text-stone-900">
              <td className="py-3.5 px-4">合計</td>
              <td className="py-3.5 px-4 text-right tabular-nums">
                {totalQuantity.toLocaleString('ja-JP')}
              </td>
              <td className="py-3.5 px-4 text-right text-stone-400">—</td>
              <td className="py-3.5 px-4 text-right tabular-nums text-base text-rose-700">
                {formatYen(grandTotal)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
