import React from 'react';
import type { ItemCategory, MonthlySummaryRow } from '../../shared/types';
import { formatYen } from '../lib/format';

interface SummaryTableProps {
  category: ItemCategory;
  rows: MonthlySummaryRow[];
  totalQuantity: number;
  subtotal: number;
}

export const SummaryTable: React.FC<SummaryTableProps> = ({
  category,
  rows,
  totalQuantity,
  subtotal,
}) => {
  const isMaterial = category === 'material';
  const itemLabel = isMaterial ? '商材' : '商品';
  const subtotalLabel = isMaterial ? '商材小計' : '商品小計';

  if (rows.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-stone-200 p-6 text-center text-stone-500 text-sm">
        この月の{itemLabel}データはまだ登録されていません。「＋ {itemLabel}を追加」から登録してください。
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-stone-200 overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr
              className={`border-b border-stone-200 text-stone-600 ${
                isMaterial ? 'bg-teal-50/60' : 'bg-stone-100'
              }`}
            >
              <th className="py-3 px-4 text-left font-semibold">{itemLabel}</th>
              <th className="py-3 px-4 text-right font-semibold whitespace-nowrap">
                数量
              </th>
              <th className="py-3 px-4 text-right font-semibold whitespace-nowrap">
                単価
              </th>
              <th className="py-3 px-4 text-right font-semibold whitespace-nowrap">
                金額
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.map((row, index) => (
              <tr
                key={`${row.product_name}-${row.unit_price}-${index}`}
                className={`transition-colors ${
                  isMaterial ? 'hover:bg-teal-50/40' : 'hover:bg-rose-50/40'
                }`}
              >
                <td className="py-3 px-4 font-medium text-stone-800">
                  {row.product_name}
                </td>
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
            <tr
              className={`border-t-2 font-bold text-stone-900 ${
                isMaterial
                  ? 'bg-teal-50/80 border-teal-200'
                  : 'bg-rose-50/80 border-rose-200'
              }`}
            >
              <td className="py-3.5 px-4">{subtotalLabel}</td>
              <td className="py-3.5 px-4 text-right tabular-nums">
                {totalQuantity.toLocaleString('ja-JP')}
              </td>
              <td className="py-3.5 px-4 text-right text-stone-400">—</td>
              <td
                className={`py-3.5 px-4 text-right tabular-nums text-base ${
                  isMaterial ? 'text-teal-700' : 'text-rose-700'
                }`}
              >
                {formatYen(subtotal)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
