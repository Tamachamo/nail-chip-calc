-- 商品マスタ
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  unit_price INTEGER NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now', '+9 hours')),
  updated_at TEXT DEFAULT (datetime('now', '+9 hours'))
);

-- 月次管理（確定ステータス・過去月一覧用）
CREATE TABLE IF NOT EXISTS monthly_reports (
  year_month TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'draft',
  total_amount INTEGER NOT NULL DEFAULT 0,
  confirmed_at TEXT,
  updated_at TEXT DEFAULT (datetime('now', '+9 hours'))
);

-- 納品明細（登録時点の商品名・単価をスナップショット保存）
CREATE TABLE IF NOT EXISTS deliveries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  year_month TEXT NOT NULL,
  delivery_date TEXT NOT NULL,
  product_id INTEGER NOT NULL,
  product_name_snapshot TEXT NOT NULL,
  unit_price_snapshot INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  created_at TEXT DEFAULT (datetime('now', '+9 hours')),
  FOREIGN KEY (product_id) REFERENCES products(id)
);

CREATE INDEX IF NOT EXISTS idx_deliveries_ym ON deliveries(year_month);
CREATE INDEX IF NOT EXISTS idx_deliveries_date ON deliveries(delivery_date);
