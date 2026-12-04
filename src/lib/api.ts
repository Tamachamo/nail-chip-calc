import type {
  CreateDeliveriesResponse,
  DeliveryItemPayload,
  ItemCategory,
  MonthListItem,
  MonthlyDetailResponse,
  Product,
} from '../../shared/types';

const PASSCODE_STORAGE_KEY = 'nail_chip_calc_passcode';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getSavedPasscode(): string | null {
  return localStorage.getItem(PASSCODE_STORAGE_KEY);
}

export function savePasscode(passcode: string): void {
  localStorage.setItem(PASSCODE_STORAGE_KEY, passcode);
}

export function clearPasscode(): void {
  localStorage.removeItem(PASSCODE_STORAGE_KEY);
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  overridePasscode?: string
): Promise<T> {
  const passcode = overridePasscode ?? getSavedPasscode() ?? '';
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (passcode) {
    headers.set('X-Passcode', passcode);
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      data.error || `エラーが発生しました (${res.status})`,
      res.status
    );
  }
  return data as T;
}

export const api = {
  async verifyPasscode(passcode: string): Promise<void> {
    await request<{ ok: boolean }>('/api/auth', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
  },

  async getProducts(): Promise<Product[]> {
    const data = await request<{ products: Product[] }>('/api/products');
    return data.products;
  },

  async createProduct(
    name: string,
    unit_price: number,
    category: ItemCategory = 'product'
  ): Promise<Product> {
    const data = await request<{ product: Product }>('/api/products', {
      method: 'POST',
      body: JSON.stringify({ name, unit_price, category }),
    });
    return data.product;
  },

  async updateProduct(
    id: number,
    name: string,
    unit_price: number
  ): Promise<Product> {
    const data = await request<{ product: Product }>(`/api/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ name, unit_price }),
    });
    return data.product;
  },

  async deleteProduct(id: number): Promise<void> {
    await request<{ ok: boolean }>(`/api/products/${id}`, {
      method: 'DELETE',
    });
  },

  async getMonths(): Promise<MonthListItem[]> {
    const data = await request<{ months: MonthListItem[] }>('/api/months');
    return data.months;
  },

  async getMonthDetail(ym: string): Promise<MonthlyDetailResponse> {
    return request<MonthlyDetailResponse>(`/api/months/${ym}`);
  },

  async confirmMonth(ym: string): Promise<void> {
    await request<{ ok: boolean }>(`/api/months/${ym}/confirm`, {
      method: 'POST',
    });
  },

  async reopenMonth(ym: string): Promise<void> {
    await request<{ ok: boolean }>(`/api/months/${ym}/reopen`, {
      method: 'POST',
    });
  },

  async createDeliveries(
    delivery_date: string,
    category: ItemCategory,
    items: DeliveryItemPayload[]
  ): Promise<CreateDeliveriesResponse> {
    return request<CreateDeliveriesResponse>('/api/deliveries', {
      method: 'POST',
      body: JSON.stringify({ delivery_date, category, items }),
    });
  },

  async deleteDelivery(id: number): Promise<void> {
    await request<{ ok: boolean }>(`/api/deliveries/${id}`, {
      method: 'DELETE',
    });
  },
};
