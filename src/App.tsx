import { useCallback, useEffect, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  History,
  Layers,
  Lock,
  LogOut,
  Package,
  Plus,
  Sparkles,
  Unlock,
} from 'lucide-react';
import type {
  DeliveryItemPayload,
  ItemCategory,
  MonthListItem,
  MonthlyDetailResponse,
  Product,
} from '../shared/types';
import {
  api,
  ApiError,
  clearPasscode,
  getSavedPasscode,
} from './lib/api';
import {
  formatYearMonth,
  formatYen,
  getCurrentYearMonth,
  shiftYearMonth,
} from './lib/format';
import { PasscodeGate } from './components/PasscodeGate';
import { SummaryTable } from './components/SummaryTable';
import { DeliveryHistory } from './components/DeliveryHistory';
import { DeliveryModal } from './components/DeliveryModal';
import { ProductMaster } from './components/ProductMaster';

type ActiveTab = 'monthly' | 'master';

export default function App() {
  const [authenticated, setAuthenticated] = useState<boolean>(() =>
    Boolean(getSavedPasscode())
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('monthly');
  const [selectedYM, setSelectedYM] = useState<string>(getCurrentYearMonth);

  const [products, setProducts] = useState<Product[]>([]);
  const [monthsList, setMonthsList] = useState<MonthListItem[]>([]);
  const [monthDetail, setMonthDetail] = useState<MonthlyDetailResponse | null>(
    null
  );

  const [loading, setLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [infoBanner, setInfoBanner] = useState('');
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [modalCategory, setModalCategory] = useState<ItemCategory | null>(null);

  const handleApiError = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      clearPasscode();
      setAuthenticated(false);
      return;
    }
    setErrorBanner(
      err instanceof Error ? err.message : '通信エラーが発生しました。'
    );
  }, []);

  const loadProducts = useCallback(async () => {
    const list = await api.getProducts();
    setProducts(list);
  }, []);

  const loadMonthsList = useCallback(async () => {
    const list = await api.getMonths();
    setMonthsList(list);
  }, []);

  const loadMonthDetail = useCallback(async (ym: string) => {
    const detail = await api.getMonthDetail(ym);
    setMonthDetail(detail);
  }, []);

  const refreshAll = useCallback(
    async (ym: string) => {
      setLoading(true);
      setErrorBanner('');
      try {
        await Promise.all([
          loadProducts(),
          loadMonthsList(),
          loadMonthDetail(ym),
        ]);
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoading(false);
      }
    },
    [loadProducts, loadMonthsList, loadMonthDetail, handleApiError]
  );

  useEffect(() => {
    if (authenticated) {
      void refreshAll(selectedYM);
    }
  }, [authenticated, selectedYM, refreshAll]);

  const handleLogout = () => {
    clearPasscode();
    setAuthenticated(false);
  };

  const handleCreateDeliveries = async (
    deliveryDate: string,
    category: ItemCategory,
    items: DeliveryItemPayload[]
  ) => {
    const res = await api.createDeliveries(deliveryDate, category, items);

    if (res.auto_registered_products.length > 0) {
      const masterName =
        res.category === 'material' ? '商材マスタ' : '商品マスタ';
      setInfoBanner(
        `${masterName}に自動登録しました：${res.auto_registered_products.join('、')}`
      );
      window.setTimeout(() => setInfoBanner(''), 5000);
    }

    if (res.year_month !== selectedYM) {
      setSelectedYM(res.year_month);
    } else {
      await Promise.all([
        loadProducts(),
        loadMonthDetail(selectedYM),
        loadMonthsList(),
      ]);
    }
  };

  const handleDeleteDelivery = async (id: number) => {
    setErrorBanner('');
    try {
      await api.deleteDelivery(id);
      await Promise.all([loadMonthDetail(selectedYM), loadMonthsList()]);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleConfirmMonth = async () => {
    if (
      !window.confirm(
        `${formatYearMonth(
          selectedYM
        )}分を確定してデータベースに保存しますか？\n（確定後は誤操作防止のためロックされますが、必要時に解除も可能です）`
      )
    ) {
      return;
    }
    setActionBusy(true);
    setErrorBanner('');
    try {
      await api.confirmMonth(selectedYM);
      await Promise.all([loadMonthDetail(selectedYM), loadMonthsList()]);
    } catch (err) {
      handleApiError(err);
    } finally {
      setActionBusy(false);
    }
  };

  const handleReopenMonth = async () => {
    if (
      !window.confirm(
        `${formatYearMonth(
          selectedYM
        )}分の確定を解除して、再編集できるようにしますか？`
      )
    ) {
      return;
    }
    setActionBusy(true);
    setErrorBanner('');
    try {
      await api.reopenMonth(selectedYM);
      await Promise.all([loadMonthDetail(selectedYM), loadMonthsList()]);
    } catch (err) {
      handleApiError(err);
    } finally {
      setActionBusy(false);
    }
  };

  const handleCopySummary = async () => {
    if (
      !monthDetail ||
      (monthDetail.product_summary.length === 0 &&
        monthDetail.material_summary.length === 0)
    ) {
      return;
    }

    const lines: string[] = [
      `【${formatYearMonth(monthDetail.year_month)} ネイルチップ制作費】`,
    ];

    if (monthDetail.product_summary.length > 0) {
      lines.push('■ 商品');
      for (const r of monthDetail.product_summary) {
        lines.push(
          `・${r.product_name}：${r.total_quantity}個 × ${formatYen(
            r.unit_price
          )} = ${formatYen(r.total_amount)}`
        );
      }
      lines.push(
        `商品小計：${monthDetail.product_total_quantity}個 / ${formatYen(
          monthDetail.product_subtotal
        )}`
      );
    }

    if (monthDetail.material_summary.length > 0) {
      if (monthDetail.product_summary.length > 0) lines.push('');
      lines.push('■ 商材');
      for (const r of monthDetail.material_summary) {
        lines.push(
          `・${r.product_name}：${r.total_quantity}個 × ${formatYen(
            r.unit_price
          )} = ${formatYen(r.total_amount)}`
        );
      }
      lines.push(
        `商材小計：${monthDetail.material_total_quantity}個 / ${formatYen(
          monthDetail.material_subtotal
        )}`
      );
    }

    lines.push('--------------------');
    lines.push(`総合計：${formatYen(monthDetail.grand_total)}`);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2000);
    } catch {
      setErrorBanner('クリップボードへのコピーに失敗しました。');
    }
  };

  if (!authenticated) {
    return <PasscodeGate onAuthenticated={() => setAuthenticated(true)} />;
  }

  const isConfirmed = monthDetail?.status === 'confirmed';
  const hasAnySummary =
    Boolean(monthDetail) &&
    (monthDetail!.product_summary.length > 0 ||
      monthDetail!.material_summary.length > 0);

  return (
    <div className="min-h-screen bg-stone-50 pb-12">
      {/* ヘッダー */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-stone-200">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
            <h1 className="text-sm sm:text-base font-bold text-stone-800 truncate">
              ネイルチップ制作費 計算ツール
            </h1>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-500 hover:text-stone-800 hover:bg-stone-100 flex items-center gap-1 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            ロック
          </button>
        </div>

        {/* タブ */}
        <div className="max-w-4xl mx-auto px-4 flex gap-1 border-t border-stone-100">
          <button
            type="button"
            onClick={() => setActiveTab('monthly')}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 flex items-center gap-1.5 transition ${
              activeTab === 'monthly'
                ? 'border-rose-600 text-rose-700'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <Calculator className="w-4 h-4" />
            月次集計
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('master')}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 flex items-center gap-1.5 transition ${
              activeTab === 'master'
                ? 'border-rose-600 text-rose-700'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <Package className="w-4 h-4" />
            マスタ管理
            <span className="ml-0.5 text-xs px-1.5 py-0.5 rounded-full bg-stone-100 text-stone-600">
              {products.length}
            </span>
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-5 space-y-5">
        {errorBanner && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl flex items-center justify-between gap-2">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner('')}
              className="text-xs underline shrink-0"
            >
              閉じる
            </button>
          </div>
        )}

        {infoBanner && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm px-4 py-3 rounded-xl flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 shrink-0 text-emerald-600" />
              {infoBanner}
            </span>
            <button
              type="button"
              onClick={() => setInfoBanner('')}
              className="text-xs underline shrink-0"
            >
              閉じる
            </button>
          </div>
        )}

        {activeTab === 'monthly' ? (
          <>
            {/* 対象月コントロール & ステータス */}
            <div className="bg-white rounded-xl border border-stone-200 p-4 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedYM((ym) => shiftYearMonth(ym, -1))
                    }
                    className="p-2 rounded-lg border border-stone-200 hover:bg-stone-100 text-stone-600"
                    title="前月"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <input
                    type="month"
                    value={selectedYM}
                    onChange={(e) => {
                      if (e.target.value) setSelectedYM(e.target.value);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-stone-300 text-sm font-bold text-stone-800 focus:outline-none focus:ring-2 focus:ring-rose-300"
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedYM((ym) => shiftYearMonth(ym, 1))}
                    className="p-2 rounded-lg border border-stone-200 hover:bg-stone-100 text-stone-600"
                    title="翌月"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {isConfirmed ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      確定済
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                      編集中
                    </span>
                  )}
                </div>
              </div>

              {/* アクションボタン群 */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isConfirmed}
                    onClick={() => setModalCategory('product')}
                    className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold flex items-center gap-1.5 shadow-sm transition disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-4 h-4" />
                    商品を追加
                  </button>

                  <button
                    type="button"
                    disabled={isConfirmed}
                    onClick={() => setModalCategory('material')}
                    className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold flex items-center gap-1.5 shadow-sm transition disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Layers className="w-4 h-4" />
                    商材を追加
                  </button>

                  {hasAnySummary && (
                    <button
                      type="button"
                      onClick={() => void handleCopySummary()}
                      className="px-3 py-2 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-sm font-medium flex items-center gap-1.5 transition"
                    >
                      <Copy className="w-4 h-4" />
                      {copiedNotice ? 'コピーしました！' : 'テキストコピー'}
                    </button>
                  )}
                </div>

                <div>
                  {isConfirmed ? (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleReopenMonth()}
                      className="px-3.5 py-2 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 text-stone-700 text-xs sm:text-sm font-medium flex items-center gap-1.5 transition disabled:opacity-50"
                    >
                      <Unlock className="w-4 h-4" />
                      確定を解除して編集
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={
                        actionBusy ||
                        !monthDetail ||
                        monthDetail.deliveries.length === 0
                      }
                      onClick={() => void handleConfirmMonth()}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-1.5 shadow-sm transition disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Lock className="w-4 h-4" />
                      {formatYearMonth(selectedYM)}分を確定保存
                    </button>
                  )}
                </div>
              </div>

              {isConfirmed && monthDetail?.confirmed_at && (
                <p className="text-xs text-stone-500">
                  確定日時：{monthDetail.confirmed_at}（この月の金額は保存済みです）
                </p>
              )}
            </div>

            {/* 自動計算サマリー（商品小計・商材小計・総合計） */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-white rounded-xl border border-rose-200 p-4 shadow-sm">
                <div className="flex items-center justify-between text-xs font-semibold text-rose-700 mb-1">
                  <span>商品小計</span>
                  <span className="tabular-nums text-stone-500 font-normal">
                    {(monthDetail?.product_total_quantity ?? 0).toLocaleString(
                      'ja-JP'
                    )}
                    点
                  </span>
                </div>
                <p className="text-xl font-bold text-stone-800 tabular-nums">
                  {formatYen(monthDetail?.product_subtotal ?? 0)}
                </p>
              </div>

              <div className="bg-white rounded-xl border border-teal-200 p-4 shadow-sm">
                <div className="flex items-center justify-between text-xs font-semibold text-teal-700 mb-1">
                  <span>商材小計</span>
                  <span className="tabular-nums text-stone-500 font-normal">
                    {(monthDetail?.material_total_quantity ?? 0).toLocaleString(
                      'ja-JP'
                    )}
                    点
                  </span>
                </div>
                <p className="text-xl font-bold text-stone-800 tabular-nums">
                  {formatYen(monthDetail?.material_subtotal ?? 0)}
                </p>
              </div>

              <div className="bg-gradient-to-br from-rose-600 to-rose-700 rounded-xl p-4 shadow-sm text-white">
                <div className="flex items-center justify-between text-xs font-semibold text-rose-100 mb-1">
                  <span>総合計（商品＋商材）</span>
                  <span className="tabular-nums text-rose-100 font-normal">
                    {(monthDetail?.total_quantity ?? 0).toLocaleString('ja-JP')}
                    点
                  </span>
                </div>
                <p className="text-2xl font-extrabold tabular-nums">
                  {formatYen(monthDetail?.grand_total ?? 0)}
                </p>
              </div>
            </section>

            {/* 商品別集計テーブル */}
            <section className="space-y-2">
              <div className="flex items-baseline justify-between">
                <h2 className="text-base font-bold text-stone-800">
                  {formatYearMonth(selectedYM)} 商品別集計
                </h2>
                {loading && (
                  <span className="text-xs text-stone-400">読み込み中...</span>
                )}
              </div>

              <SummaryTable
                category="product"
                rows={monthDetail?.product_summary ?? []}
                totalQuantity={monthDetail?.product_total_quantity ?? 0}
                subtotal={monthDetail?.product_subtotal ?? 0}
              />
            </section>

            {/* 商材別集計テーブル */}
            <section className="space-y-2">
              <div className="flex items-baseline justify-between">
                <h2 className="text-base font-bold text-stone-800">
                  {formatYearMonth(selectedYM)} 商材別集計
                </h2>
              </div>

              <SummaryTable
                category="material"
                rows={monthDetail?.material_summary ?? []}
                totalQuantity={monthDetail?.material_total_quantity ?? 0}
                subtotal={monthDetail?.material_subtotal ?? 0}
              />
            </section>

            {/* 日付ごとの明細 */}
            {monthDetail && (
              <DeliveryHistory
                deliveries={monthDetail.deliveries}
                isConfirmed={isConfirmed}
                onDelete={handleDeleteDelivery}
              />
            )}

            {/* 過去月アーカイブ一覧 */}
            {monthsList.length > 0 && (
              <section className="bg-white rounded-xl border border-stone-200 p-4 shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-stone-700 flex items-center gap-1.5">
                  <History className="w-4 h-4 text-rose-500" />
                  保存済みの月一覧（クリックで表示切替）
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {monthsList.map((m) => {
                    const active = m.year_month === selectedYM;
                    return (
                      <button
                        key={m.year_month}
                        type="button"
                        onClick={() => setSelectedYM(m.year_month)}
                        className={`text-left p-3 rounded-xl border transition ${
                          active
                            ? 'border-rose-400 bg-rose-50/70 ring-1 ring-rose-300'
                            : 'border-stone-200 hover:border-stone-300 hover:bg-stone-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-bold text-sm text-stone-800">
                            {formatYearMonth(m.year_month)}
                          </span>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                              m.status === 'confirmed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {m.status === 'confirmed' ? '確定済' : '編集中'}
                          </span>
                        </div>
                        <p className="text-base font-bold text-rose-700 tabular-nums">
                          {formatYen(m.total_amount)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        ) : (
          <ProductMaster
            products={products}
            onCreate={async (name, unitPrice, category) => {
              await api.createProduct(name, unitPrice, category);
              await loadProducts();
            }}
            onUpdate={async (id, name, unitPrice) => {
              await api.updateProduct(id, name, unitPrice);
              await loadProducts();
            }}
            onDelete={async (id) => {
              await api.deleteProduct(id);
              await loadProducts();
            }}
          />
        )}
      </main>

      {modalCategory && (
        <DeliveryModal
          initialCategory={modalCategory}
          selectedYearMonth={selectedYM}
          products={products}
          onClose={() => setModalCategory(null)}
          onSubmit={handleCreateDeliveries}
        />
      )}
    </div>
  );
}
