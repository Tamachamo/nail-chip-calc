import React, { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { ItemCategory, Product } from '../../shared/types';
import { formatYen } from '../lib/format';

interface ProductMasterProps {
  products: Product[];
  onCreate: (
    name: string,
    unitPrice: number,
    category: ItemCategory
  ) => Promise<void>;
  onUpdate: (id: number, name: string, unitPrice: number) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

export const ProductMaster: React.FC<ProductMasterProps> = ({
  products,
  onCreate,
  onUpdate,
  onDelete,
}) => {
  const [activeCategory, setActiveCategory] = useState<ItemCategory>('product');

  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [savingId, setSavingId] = useState<number | null>(null);

  const [error, setError] = useState('');

  const productCount = useMemo(
    () => products.filter((p) => (p.category ?? 'product') === 'product').length,
    [products]
  );
  const materialCount = useMemo(
    () => products.filter((p) => p.category === 'material').length,
    [products]
  );
  const filteredList = useMemo(
    () => products.filter((p) => (p.category ?? 'product') === activeCategory),
    [products, activeCategory]
  );

  const isMaterial = activeCategory === 'material';
  const itemLabel = isMaterial ? '商材' : '商品';

  const handleCategoryChange = (next: ItemCategory) => {
    setActiveCategory(next);
    setEditingId(null);
    setError('');
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const name = newName.trim();
    const price = Number(newPrice);
    if (!name) {
      setError(`${itemLabel}名を入力してください。`);
      return;
    }
    if (!Number.isInteger(price) || price < 0) {
      setError('単価は0以上の整数で入力してください。');
      return;
    }

    setAdding(true);
    try {
      await onCreate(name, price, activeCategory);
      setNewName('');
      setNewPrice('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '登録に失敗しました。');
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (product: Product) => {
    setEditingId(product.id);
    setEditName(product.name);
    setEditPrice(String(product.unit_price));
    setError('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName('');
    setEditPrice('');
  };

  const handleSaveEdit = async (id: number) => {
    setError('');
    const name = editName.trim();
    const price = Number(editPrice);
    if (!name) {
      setError(`${itemLabel}名を入力してください。`);
      return;
    }
    if (!Number.isInteger(price) || price < 0) {
      setError('単価は0以上の整数で入力してください。');
      return;
    }

    setSavingId(id);
    try {
      await onUpdate(id, name, price);
      cancelEdit();
    } catch (err) {
      setError(err instanceof Error ? err.message : '更新に失敗しました。');
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (product: Product) => {
    if (
      !window.confirm(
        `「${product.name}」を${itemLabel}マスタから削除しますか？\n※ 過去に記録された明細データには影響しません。`
      )
    ) {
      return;
    }
    setError('');
    try {
      await onDelete(product.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : '削除に失敗しました。');
    }
  };

  return (
    <div className="space-y-5">
      {/* 商品マスタ / 商材マスタ 切替 */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-white border border-stone-200 shadow-sm">
        <button
          type="button"
          onClick={() => handleCategoryChange('product')}
          className={`py-2.5 px-3 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition ${
            !isMaterial
              ? 'bg-rose-600 text-white shadow-sm'
              : 'text-stone-600 hover:bg-stone-50'
          }`}
        >
          商品マスタ
          <span
            className={`text-xs px-2 py-0.5 rounded-full ${
              !isMaterial
                ? 'bg-white/20 text-white'
                : 'bg-stone-100 text-stone-600'
            }`}
          >
            {productCount}
          </span>
        </button>
        <button
          type="button"
          onClick={() => handleCategoryChange('material')}
          className={`py-2.5 px-3 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition ${
            isMaterial
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-stone-600 hover:bg-stone-50'
          }`}
        >
          商材マスタ
          <span
            className={`text-xs px-2 py-0.5 rounded-full ${
              isMaterial
                ? 'bg-white/20 text-white'
                : 'bg-stone-100 text-stone-600'
            }`}
          >
            {materialCount}
          </span>
        </button>
      </div>

      {/* 新規登録フォーム */}
      <div className="bg-white rounded-xl border border-stone-200 p-4 sm:p-5 shadow-sm">
        <h2 className="text-sm font-bold text-stone-800 mb-3">
          {itemLabel}を新規登録
        </h2>
        <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={
              isMaterial
                ? '商材名（例：チップケース / 粘着グミ / 台紙）'
                : '商品名（例：ワンカラー / ニュアンスデザイン）'
            }
            className={`flex-1 px-3 py-2 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 ${
              isMaterial ? 'focus:ring-teal-300' : 'focus:ring-rose-300'
            }`}
            required
          />
          <div className="flex gap-2">
            <div className="relative flex-1 sm:w-36">
              <input
                type="number"
                min={0}
                step={1}
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                placeholder="単価"
                className={`w-full pl-3 pr-8 py-2 rounded-lg border border-stone-300 text-sm text-right tabular-nums focus:outline-none focus:ring-2 ${
                  isMaterial ? 'focus:ring-teal-300' : 'focus:ring-rose-300'
                }`}
                required
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-400">
                円
              </span>
            </div>
            <button
              type="submit"
              disabled={adding}
              className={`px-4 py-2 rounded-lg text-white text-sm font-semibold flex items-center gap-1.5 shrink-0 transition disabled:opacity-50 ${
                isMaterial
                  ? 'bg-teal-600 hover:bg-teal-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              <Plus className="w-4 h-4" />
              追加
            </button>
          </div>
        </form>

        <p className="text-xs text-stone-500 mt-3 leading-relaxed">
          ※ 事前のマスタ登録は必須ではありません。「月次集計」の{itemLabel}追加から新しい名称と単価を入力すると、自動的にこのマスタへ登録されます。
          <br />
          ※ マスタの単価を変更・削除しても、すでに登録済みの明細や過去月の金額は変更されません。
        </p>

        {error && (
          <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mt-3">
            {error}
          </p>
        )}
      </div>

      {/* マスタ一覧 */}
      <div className="bg-white rounded-xl border border-stone-200 overflow-hidden shadow-sm">
        <div
          className={`px-4 py-3 border-b border-stone-200 flex items-center justify-between ${
            isMaterial ? 'bg-teal-50/60' : 'bg-stone-50'
          }`}
        >
          <h3 className="text-sm font-bold text-stone-700">
            登録済み{itemLabel}マスタ
          </h3>
          <span className="text-xs text-stone-500">{filteredList.length}件</span>
        </div>

        {filteredList.length === 0 ? (
          <div className="p-8 text-center text-sm text-stone-500">
            まだ{itemLabel}が登録されていません。上のフォームから追加するか、「月次集計」から入力すると自動で登録されます。
          </div>
        ) : (
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500 text-xs bg-stone-50/50">
                <th className="py-2.5 px-4 text-left font-semibold">
                  {itemLabel}名
                </th>
                <th className="py-2.5 px-4 text-right font-semibold w-32">
                  単価
                </th>
                <th className="py-2.5 px-4 text-right font-semibold w-28">
                  操作
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredList.map((product) => {
                const isEditing = editingId === product.id;
                return (
                  <tr key={product.id} className="hover:bg-stone-50/70">
                    <td className="py-2.5 px-4">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-rose-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-200"
                        />
                      ) : (
                        <span className="font-medium text-stone-800">
                          {product.name}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={editPrice}
                          onChange={(e) => setEditPrice(e.target.value)}
                          className="w-24 px-2 py-1.5 rounded-lg border border-rose-300 text-sm text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-rose-200"
                        />
                      ) : (
                        <span className="text-stone-700">
                          {formatYen(product.unit_price)}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center justify-end gap-1">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              disabled={savingId === product.id}
                              onClick={() => void handleSaveEdit(product.id)}
                              title="保存"
                              className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={cancelEdit}
                              title="キャンセル"
                              className="p-1.5 rounded-lg bg-stone-100 text-stone-600 hover:bg-stone-200"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEdit(product)}
                              title="編集"
                              className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(product)}
                              title="削除"
                              className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
