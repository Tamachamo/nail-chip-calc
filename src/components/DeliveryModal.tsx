import React, { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { Product } from '../../shared/types';
import { formatYen, getCurrentYearMonth, getTodayDateString } from '../lib/format';

interface DeliveryModalProps {
  selectedYearMonth: string;
  products: Product[];
  onClose: () => void;
  onSubmit: (
    deliveryDate: string,
    items: Array<{ product_id: number; quantity: number }>
  ) => Promise<void>;
}

interface FormRow {
  key: string;
  product_id: string;
  quantity: string;
}

export const DeliveryModal: React.FC<DeliveryModalProps> = ({
  selectedYearMonth,
  products,
  onClose,
  onSubmit,
}) => {
  const defaultDate =
    selectedYearMonth === getCurrentYearMonth()
      ? getTodayDateString()
      : `${selectedYearMonth}-01`;

  const [deliveryDate, setDeliveryDate] = useState(defaultDate);
  const [rows, setRows] = useState<FormRow[]>([
    {
      key: crypto.randomUUID(),
      product_id: products[0] ? String(products[0].id) : '',
      quantity: '1',
    },
  ]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const productMap = useMemo(() => {
    const map = new Map<number, Product>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const previewTotal = useMemo(() => {
    return rows.reduce((sum, row) => {
      const p = productMap.get(Number(row.product_id));
      const qty = Number(row.quantity);
      if (!p || !Number.isFinite(qty) || qty <= 0) return sum;
      return sum + p.unit_price * qty;
    }, 0);
  }, [rows, productMap]);

  const addRow = () => {
    setRows((prev) => [
      ...prev,
      {
        key: crypto.randomUUID(),
        product_id: products[0] ? String(products[0].id) : '',
        quantity: '1',
      },
    ]);
  };

  const removeRow = (key: string) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev));
  };

  const updateRow = (key: string, field: 'product_id' | 'quantity', value: string) => {
    setRows((prev) =>
      prev.map((r) => (r.key === key ? { ...r, [field]: value } : r))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!deliveryDate) {
      setError('納品日を選択してください。');
      return;
    }

    const parsedItems: Array<{ product_id: number; quantity: number }> = [];
    for (let i = 0; i < rows.length; i++) {
      const pid = Number(rows[i].product_id);
      const qty = Number(rows[i].quantity);
      if (!pid || !productMap.has(pid)) {
        setError(`${i + 1}行目の商品を選択してください。`);
        return;
      }
      if (!Number.isInteger(qty) || qty <= 0) {
        setError(`${i + 1}行目の数量は1以上の整数で入力してください。`);
        return;
      }
      parsedItems.push({ product_id: pid, quantity: qty });
    }

    setSubmitting(true);
    try {
      await onSubmit(deliveryDate, parsedItems);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '登録に失敗しました。');
    } finally {
      setSubmitting(false);
    }
  };

  const isDifferentMonth = deliveryDate.slice(0, 7) !== selectedYearMonth;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-xl border border-stone-200 max-h-[90vh] flex flex-col">
        {/* ヘッダー */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200">
          <h2 className="text-base font-bold text-stone-800">納品データを追加</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* フォーム本体 */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-5 overflow-y-auto space-y-4">
            {/* 納品日 */}
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                納品日
              </label>
              <input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-300"
              />
              {isDifferentMonth && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 mt-2">
                  ※ 現在表示中の月と異なる日付です。登録すると {deliveryDate.slice(0, 7)} の集計に反映されます。
                </p>
              )}
            </div>

            {/* 商品リスト */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-stone-600">
                  納品した商品と数量
                </label>
                <span className="text-xs text-stone-400">複数商品を追加できます</span>
              </div>

              {rows.map((row) => {
                const selectedProduct = productMap.get(Number(row.product_id));
                const qty = Number(row.quantity);
                const lineTotal =
                  selectedProduct && Number.isFinite(qty) && qty > 0
                    ? selectedProduct.unit_price * qty
                    : 0;

                return (
                  <div
                    key={row.key}
                    className="p-3 rounded-xl bg-stone-50 border border-stone-200 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <select
                        value={row.product_id}
                        onChange={(e) => updateRow(row.key, 'product_id', e.target.value)}
                        className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-rose-300"
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}（{formatYen(p.unit_price)}）
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={row.quantity}
                        onChange={(e) => updateRow(row.key, 'quantity', e.target.value)}
                        className="w-20 px-2.5 py-2 rounded-lg border border-stone-300 bg-white text-sm text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-rose-300"
                        placeholder="数量"
                        required
                      />

                      <button
                        type="button"
                        onClick={() => removeRow(row.key)}
                        disabled={rows.length === 1}
                        title="行を削除"
                        className="p-2 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-stone-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex justify-end text-xs text-stone-500 tabular-nums">
                      小計: <span className="font-semibold text-stone-700 ml-1">{formatYen(lineTotal)}</span>
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={addRow}
                className="w-full py-2.5 rounded-xl border-2 border-dashed border-stone-300 text-stone-600 hover:border-rose-400 hover:text-rose-600 hover:bg-rose-50/40 text-sm font-medium flex items-center justify-center gap-1.5 transition"
              >
                <Plus className="w-4 h-4" />
                商品行を追加
              </button>
            </div>

            {error && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}
          </div>

          {/* フッター */}
          <div className="px-5 py-4 border-t border-stone-200 bg-stone-50 rounded-b-2xl flex items-center justify-between gap-3">
            <div>
              <span className="text-xs text-stone-500 block">この納品日の合計</span>
              <span className="text-lg font-bold text-rose-700 tabular-nums">
                {formatYen(previewTotal)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2 rounded-lg border border-stone-300 bg-white text-sm font-medium text-stone-700 hover:bg-stone-100"
              >
                キャンセル
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold shadow-sm transition disabled:opacity-50"
              >
                {submitting ? '登録中...' : '登録する'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
