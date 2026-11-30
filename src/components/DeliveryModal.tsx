import React, { useMemo, useState } from 'react';
import { ChevronDown, Plus, Sparkles, Trash2, X } from 'lucide-react';
import type { DeliveryItemPayload, Product } from '../../shared/types';
import { formatYen, getCurrentYearMonth, getTodayDateString } from '../lib/format';

interface DeliveryModalProps {
  selectedYearMonth: string;
  products: Product[];
  onClose: () => void;
  onSubmit: (deliveryDate: string, items: DeliveryItemPayload[]) => Promise<void>;
}

interface FormRow {
  key: string;
  product_name: string;
  unit_price: string;
  quantity: string;
  update_master_price: boolean;
}

function createEmptyRow(): FormRow {
  return {
    key: crypto.randomUUID(),
    product_name: '',
    unit_price: '',
    quantity: '1',
    update_master_price: false,
  };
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
  const [rows, setRows] = useState<FormRow[]>([createEmptyRow()]);
  const [openDropdownKey, setOpenDropdownKey] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const productByName = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      map.set(p.name.trim(), p);
    }
    return map;
  }, [products]);

  const previewTotal = useMemo(() => {
    return rows.reduce((sum, row) => {
      const price = Number(row.unit_price);
      const qty = Number(row.quantity);
      if (
        row.unit_price.trim() === '' ||
        !Number.isFinite(price) ||
        price < 0 ||
        !Number.isFinite(qty) ||
        qty <= 0
      ) {
        return sum;
      }
      return sum + price * qty;
    }, 0);
  }, [rows]);

  const addRow = () => {
    setRows((prev) => [...prev, createEmptyRow()]);
  };

  const removeRow = (key: string) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev));
    if (openDropdownKey === key) {
      setOpenDropdownKey(null);
    }
  };

  const handleProductNameChange = (key: string, value: string) => {
    const matched = productByName.get(value.trim());
    setRows((prev) =>
      prev.map((r) => {
        if (r.key !== key) return r;
        return {
          ...r,
          product_name: value,
          // 既存マスタと一致したら単価を自動入力
          unit_price: matched ? String(matched.unit_price) : r.unit_price,
          update_master_price: false,
        };
      })
    );
    setOpenDropdownKey(key);
  };

  const handleSelectCandidate = (key: string, product: Product) => {
    setRows((prev) =>
      prev.map((r) =>
        r.key === key
          ? {
              ...r,
              product_name: product.name,
              unit_price: String(product.unit_price),
              update_master_price: false,
            }
          : r
      )
    );
    setOpenDropdownKey(null);
  };

  const updateRowField = <K extends keyof FormRow>(
    key: string,
    field: K,
    value: FormRow[K]
  ) => {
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

    const parsedItems: DeliveryItemPayload[] = [];
    for (let i = 0; i < rows.length; i++) {
      const name = rows[i].product_name.trim();
      const priceStr = rows[i].unit_price.trim();
      const price = Number(priceStr);
      const qty = Number(rows[i].quantity);

      if (!name) {
        setError(`${i + 1}行目の商品名を入力してください。`);
        return;
      }
      if (priceStr === '' || !Number.isInteger(price) || price < 0) {
        setError(`${i + 1}行目の単価は0以上の整数で入力してください。`);
        return;
      }
      if (!Number.isInteger(qty) || qty <= 0) {
        setError(`${i + 1}行目の数量は1以上の整数で入力してください。`);
        return;
      }

      parsedItems.push({
        product_name: name,
        unit_price: price,
        quantity: qty,
        update_master_price: rows[i].update_master_price,
      });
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
          <div>
            <h2 className="text-base font-bold text-stone-800">納品データを追加</h2>
            <p className="text-[11px] text-stone-500 mt-0.5">
              初めての商品名もそのまま入力OK（自動でマスタ登録されます）
            </p>
          </div>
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
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-stone-600">
                  納品した商品・単価・数量
                </label>
                <span className="text-xs text-stone-400">複数商品を追加できます</span>
              </div>

              {rows.map((row, idx) => {
                const trimmedName = row.product_name.trim();
                const matchedProduct = productByName.get(trimmedName);
                const parsedPrice =
                  row.unit_price.trim() === '' ? NaN : Number(row.unit_price);
                const parsedQty = Number(row.quantity);
                const lineTotal =
                  Number.isFinite(parsedPrice) &&
                  parsedPrice >= 0 &&
                  Number.isFinite(parsedQty) &&
                  parsedQty > 0
                    ? parsedPrice * parsedQty
                    : 0;

                const isNewProduct = Boolean(trimmedName) && !matchedProduct;
                const isPriceChanged =
                  Boolean(matchedProduct) &&
                  Number.isInteger(parsedPrice) &&
                  parsedPrice >= 0 &&
                  parsedPrice !== matchedProduct!.unit_price;

                const query = trimmedName.toLowerCase();
                const candidates = products.filter((p) =>
                  query === '' ? true : p.name.toLowerCase().includes(query)
                );
                const showDropdown =
                  openDropdownKey === row.key && candidates.length > 0;

                return (
                  <div
                    key={row.key}
                    className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-2.5"
                  >
                    {/* 行ヘッダー（番号・ステータスバッジ・削除ボタン） */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-bold text-stone-500">
                          商品 {idx + 1}
                        </span>
                        {matchedProduct && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            マスタ登録済
                          </span>
                        )}
                        {isNewProduct && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                            <Sparkles className="w-3 h-3" />
                            マスタに自動登録
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeRow(row.key)}
                        disabled={rows.length === 1}
                        title="行を削除"
                        className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-stone-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* 商品名（自由入力 + 登録済み候補ドロップダウン） */}
                    <div className="relative">
                      <div className="relative flex items-center">
                        <input
                          type="text"
                          value={row.product_name}
                          onChange={(e) =>
                            handleProductNameChange(row.key, e.target.value)
                          }
                          onFocus={() => {
                            if (products.length > 0) setOpenDropdownKey(row.key);
                          }}
                          onBlur={() => {
                            setOpenDropdownKey((curr) =>
                              curr === row.key ? null : curr
                            );
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') setOpenDropdownKey(null);
                          }}
                          placeholder={
                            products.length > 0
                              ? '商品名を入力、または候補から選択'
                              : '商品名を入力（例：ワンカラー）'
                          }
                          required
                          autoComplete="off"
                          className="w-full pl-3 pr-9 py-2 rounded-lg border border-stone-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-rose-300"
                        />
                        {products.length > 0 && (
                          <button
                            type="button"
                            tabIndex={-1}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setOpenDropdownKey((curr) =>
                                curr === row.key ? null : row.key
                              );
                            }}
                            aria-label="登録済み候補を表示"
                            className="absolute right-2 p-1 text-stone-400 hover:text-stone-700"
                          >
                            <ChevronDown className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {showDropdown && (
                        <ul className="absolute z-20 left-0 right-0 mt-1 max-h-44 overflow-y-auto bg-white border border-stone-200 rounded-xl shadow-lg divide-y divide-stone-100">
                          {candidates.map((p) => (
                            <li key={p.id}>
                              <button
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  handleSelectCandidate(row.key, p);
                                }}
                                className="w-full px-3 py-2 text-left text-sm hover:bg-rose-50 flex items-center justify-between gap-2"
                              >
                                <span className="font-medium text-stone-800 truncate">
                                  {p.name}
                                </span>
                                <span className="text-xs text-stone-500 tabular-nums shrink-0">
                                  {formatYen(p.unit_price)}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* 単価・数量・小計 */}
                    <div className="grid grid-cols-12 gap-2 items-end">
                      <div className="col-span-6">
                        <label className="block text-[11px] font-medium text-stone-500 mb-1">
                          単価
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={row.unit_price}
                            onChange={(e) =>
                              updateRowField(row.key, 'unit_price', e.target.value)
                            }
                            placeholder="例: 1500"
                            required
                            className="w-full pl-3 pr-7 py-2 rounded-lg border border-stone-300 bg-white text-sm text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-rose-300"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-stone-400">
                            円
                          </span>
                        </div>
                      </div>

                      <div className="col-span-3">
                        <label className="block text-[11px] font-medium text-stone-500 mb-1">
                          数量
                        </label>
                        <input
                          type="number"
                          min={1}
                          step={1}
                          value={row.quantity}
                          onChange={(e) =>
                            updateRowField(row.key, 'quantity', e.target.value)
                          }
                          required
                          className="w-full px-2.5 py-2 rounded-lg border border-stone-300 bg-white text-sm text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-rose-300"
                        />
                      </div>

                      <div className="col-span-3 text-right pb-2">
                        <span className="block text-[10px] text-stone-400">小計</span>
                        <span className="text-sm font-bold text-stone-800 tabular-nums">
                          {formatYen(lineTotal)}
                        </span>
                      </div>
                    </div>

                    {/* 既存マスタと単価が違う場合のオプション */}
                    {isPriceChanged && matchedProduct && (
                      <label className="flex items-center gap-2 text-xs text-stone-600 bg-white border border-stone-200 rounded-lg px-2.5 py-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={row.update_master_price}
                          onChange={(e) =>
                            updateRowField(
                              row.key,
                              'update_master_price',
                              e.target.checked
                            )
                          }
                          className="rounded border-stone-300 text-rose-600 focus:ring-rose-400"
                        />
                        <span>
                          マスタの標準単価も{' '}
                          <strong className="text-stone-800">
                            {formatYen(parsedPrice)}
                          </strong>{' '}
                          に更新する（現在 {formatYen(matchedProduct.unit_price)}）
                        </span>
                      </label>
                    )}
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
