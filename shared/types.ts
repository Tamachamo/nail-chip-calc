export interface Product {
  id: number;
  name: string;
  unit_price: number;
  is_active: number;
  created_at?: string;
}

export interface DeliveryRecord {
  id: number;
  year_month: string;
  delivery_date: string;
  product_id: number;
  product_name_snapshot: string;
  unit_price_snapshot: number;
  quantity: number;
  created_at?: string;
}

export interface DeliveryItemPayload {
  product_name: string;
  unit_price: number;
  quantity: number;
  update_master_price?: boolean;
}

export interface CreateDeliveriesResponse {
  ok: boolean;
  year_month: string;
  inserted_count: number;
  auto_registered_products: string[];
}

export interface MonthlySummaryRow {
  product_name: string;
  unit_price: number;
  total_quantity: number;
  total_amount: number;
}

export interface MonthListItem {
  year_month: string;
  status: 'draft' | 'confirmed';
  total_amount: number;
  confirmed_at: string | null;
  delivery_count: number;
}

export interface MonthlyDetailResponse {
  year_month: string;
  status: 'draft' | 'confirmed';
  confirmed_at: string | null;
  grand_total: number;
  total_quantity: number;
  summary: MonthlySummaryRow[];
  deliveries: DeliveryRecord[];
}
