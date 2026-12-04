import React, { useMemo } from 'react';
import { Calendar, Trash2 } from 'lucide-react';
import type { DeliveryRecord } from '../../shared/types';
import { formatDeliveryDate, formatYen } from '../lib/format';

interface DeliveryHistoryProps {
  deliveries: DeliveryRecord[];
  isConfirmed: boolean;
  onDelete: (id: number) => Promise<void>;
}

export const DeliveryHistory: React.FC<DeliveryHistoryProps> = ({
  deliveries,
  isConfirmed,
  onDelete,
}) => {
  const grouped = useMemo(() => {
    const map = new Map<string, DeliveryRecord[]>();
    for (const item of deliveries) {
      const list = map.get(item.delivery_date) ?? [];
      list.push(item);
      map.set(item.delivery_date, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [deliveries]);

  if (grouped.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-bold text-stone-700 flex items-center gap-1.5">
        <Calendar className="w-4 h-4 text-rose-500" />
        日付ごとの明細（{grouped.length}日分）
      </h3>

      <div className="space-y-3">
        {grouped.map(([date, items]) => {
          const dayTotal = items.reduce(
            (sum, i) => sum + i.quantity * i.unit_price_snapshot,
            0
          );
          const dayQty = items.reduce((sum, i) => sum + i.quantity, 0);

          return (
            <div
              key={date}
              className="bg-white rounded-xl border border-stone-200 overflow-hidden shadow-sm"
            >
              <div className="bg-stone-50 px-4 py-2.5 border-b border-stone-200 flex items-center justify-between">
                <span className="text-sm font-semibold text-stone-800">
                  {formatDeliveryDate(date)}
                </span>
                <span className="text-xs text-stone-600 tabular-nums">
                  {dayQty}点 /{' '}
                  <strong className="text-stone-800">
                    {formatYen(dayTotal)}
                  </strong>
                </span>
              </div>

              <ul className="divide-y divide-stone-100">
                {items.map((item) => {
                  const isMaterial = item.category === 'material';
                  return (
                    <li
                      key={item.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-2 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                              isMaterial
                                ? 'bg-teal-100 text-teal-800'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {isMaterial ? '商材' : '商品'}
                          </span>
                          <p className="font-medium text-stone-800 truncate">
                            {item.product_name_snapshot}
                          </p>
                        </div>
                        <p className="text-xs text-stone-500 tabular-nums mt-0.5">
                          {formatYen(item.unit_price_snapshot)} × {item.quantity}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-semibold text-stone-800 tabular-nums">
                          {formatYen(item.unit_price_snapshot * item.quantity)}
                        </span>
                        {!isConfirmed && (
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `${formatDeliveryDate(date)} の「${
                                    item.product_name_snapshot
                                  }（${item.quantity}個）」を削除しますか？`
                                )
                              ) {
                                void onDelete(item.id);
                              }
                            }}
                            title="この明細を削除"
                            className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
};
