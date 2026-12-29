import { apiClient } from "@/lib/api-client";
import type {  Order, PaginatedApiResponse, Payment } from "@/types";

export interface CreateOrderData {
  items: {
    cart_item_id?: string,
    product_id?: string,
    quantity: number
    variant_id?: string,
  }[]
  shipping_service: string,
  shipping_service_type: string,
  store_id: string,
  status?: string,
  address: {
    address_line: string,
    district_id: number,
    province_id: number,
    regency_id: number,
    village_id: number,
    recipient_name: string,
    recipient_phone_number: string,
    postal_code: number,
    note?: string,
    latitude?: number | null,
    longitude?: number | null,
  }
}

export interface CreateOrderPayment {
  amount: number
  payment_proof: File
  sender_name: string
  paid_at: string
  payment_note?: string
}

// Tipe untuk parameter query
type OrderQueryParams = {
  page?: number;
  per_page?: number;
  include?: string;
  q?: string;
  search?: string;
};

/**
 * Mengambil daftar produk dengan paginasi dan filter.
 */
export const getOrders = (params: OrderQueryParams): Promise<PaginatedApiResponse<Order>> => {
  params = {
    ...params,
  }


  /**
  * Fungsi helper untuk mengubah objek params menjadi query string
  * dengan format yang benar untuk filter bersarang.
  */
  const buildQueryString = (p: OrderQueryParams): string => {
    const parts: string[] = [];

    // Loop melalui setiap key di objek params (misal: 'page', 'filter', 'sort')
    for (const key in p) {
      // Dapatkan nilai dari key tersebut
      const value = p[key as keyof OrderQueryParams];

      // Perlakuan khusus jika key adalah 'filter' dan nilainya adalah objek
      if (key === 'filter' && typeof value === 'object' && value !== null) {
        const filterObject = value as { [s: string]: string | number };

        // Loop melalui setiap key di dalam objek filter (misal: 'category__slug')
        for (const filterKey in filterObject) {
          if (Object.prototype.hasOwnProperty.call(filterObject, filterKey)) {
            const filterValue = filterObject[filterKey];
            // Format menjadi: filter[category__slug]=nilai
            parts.push(`filter[${encodeURIComponent(filterKey)}]=${encodeURIComponent(filterValue)}`);
          }
        }
      } else if (value !== undefined && value !== null) {
        // Untuk key lain (seperti 'page', 'per_page'), perlakukan seperti biasa
        parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
      }
    }
    return parts.join('&');
  };

  // Membuat query string dari objek params
  const query = buildQueryString(params);
  return apiClient<PaginatedApiResponse<Order>>(`/customer/orders?${query}`);
};


/** Menambah alamat baru */
export const createOrder = (data: CreateOrderData): Promise<{ data: Order }> => {
  return apiClient<{ data: Order }>('/customer/orders/checkout', {
    method: 'POST',
    body: JSON.stringify(data),
  });
};


function formatDateToApi(date: string | Date) {
  const d = new Date(date);

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');

  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

/** Menambah alamat baru */
export const createPayment = (id: string, data: CreateOrderPayment): Promise<{ data: Payment }> => {
  const formData = new FormData();
  formData.append('amount', String(data.amount));
  formData.append('paid_at', formatDateToApi(data.paid_at));
  formData.append('sender_name', data.sender_name);
  formData.append('payment_proof', data.payment_proof);
  if (data.payment_note) {
    formData.append('payment_note', data.payment_note || '');
  }
  formData.append("_method", "POST");



  // Kita perlu mengirim dengan header multipart/form-data
  return apiClient<{ data: Payment }>(`/customer/orders/${id}/payments`, {
    method: 'POST',
    body: formData,
    // headers: {
    //   // Hapus Content-Type agar browser otomatis mengaturnya untuk FormData
    //   // 'Content-Type': 'multipart/form-data',
    // },
  });


  // return apiClient<{ data: Order }>(`/customer/orders/${id}/payments`, {
  //   method: 'POST',
  //   body: JSON.stringify(data),
  // });
};

export const getPaymentOrderById = (id: string): Promise<{ data: Order }> => {
  return apiClient<{ data: Order }>(`/customer/orders/${id}`);
};

export const completedOrder = (id: string): Promise<{ message: string }> => {
  return apiClient<{ message: string }>(`/customer/orders/${id}/status/completed`, {
    method: 'POST',
  });
}

export const deliveredOrder = (id: string): Promise<{ message: string }> => {
  return apiClient<{ message: string }>(`/customer/orders/${id}/status/delivered`, {
    method: 'POST',
  });
};

export interface OrderPaymentStatusData {
  order_id: string;
  order_number: string;
  order_status: string;
  order_status_label: string;
  bpd_paid: boolean;
  bpd_status: string;
  shipping_paid: boolean;
  shipping_status: string;
  requires_shipping_payment: boolean;
  is_fully_paid: boolean;
  should_redirect: boolean;
  redirect_url: string | null;
}

export const getOrderPaymentStatus = (id: string): Promise<{ status: boolean; data: OrderPaymentStatusData }> => {
  return apiClient<{ status: boolean; data: OrderPaymentStatusData }>(`/customer/orders/${id}/payment-status`);
};

export interface QrisCheckStatusPayload {
  nmid: string;
  terminal_label?: string;
  amount: string;
  invoice_id: string;
}

export interface QrisCheckStatusResponse {
  data: {
    nmid: string | null;
    terminal_label: string | null;
    amount: string | null;
    trx_date: string | null;
    type_qr: string | null;
    invoice_id: string | null;
    qr_status: 'PENDING' | 'COMPLETED' | 'EXPIRED' | string | null;
  } | null;
  message: string;
  status: string;
}

export const checkQrisStatus = (
  payload: QrisCheckStatusPayload
): Promise<QrisCheckStatusResponse> => {
  return apiClient<QrisCheckStatusResponse>('/qris/check-status', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

export interface RegenerateQrisResponse {
  status: boolean;
  message: string;
  data: {
    qr_string?: string | null;
    payment_expired_at?: string | null;
    shipping_qr_string?: string | null;
    shipping_payment_expired_at?: string | null;
    is_order_paid: boolean;
    is_shipping_paid: boolean;
    is_fully_paid: boolean;
  };
}

export const regenerateOrderQris = (
  id: string,
  type: 'bpd' | 'kiriminaja' | 'all' = 'all'
): Promise<RegenerateQrisResponse> => {
  return apiClient<RegenerateQrisResponse>(`/customer/orders/${id}/regenerate-qris`, {
    method: 'POST',
    body: JSON.stringify({ type }),
  });
};

export interface TrackingHistoryItem {
  time?: string | null;
  description?: string | null;
  location?: string | null;
}

export interface OrderTrackingData {
  status: boolean;
  is_instant?: boolean;
  courier?: string;
  service_type?: string;
  tracking_number?: string;
  current_status?: string;
  order_status?: string;
  histories: TrackingHistoryItem[];
  recipient?: {
    name?: string;
    phone?: string;
    address?: string;
  };
  message?: string;
}

export const getOrderTracking = (id: string): Promise<{ status: boolean; data: OrderTrackingData }> => {
  return apiClient<{ status: boolean; data: OrderTrackingData }>(`/customer/orders/${id}/tracking`);
};

export interface SubmitCodNegotiationData {
  action: 'accept' | 'reject' | 'nego';
  proposed_delivery_at?: string;
  proposed_shipping_cost?: number;
  notes?: string;
}

export const getCodNegotiations = (orderId: string): Promise<{ status: boolean; data: import("@/types").CodNegotiation[]; latest: import("@/types").CodNegotiation | null }> => {
  return apiClient<{ status: boolean; data: import("@/types").CodNegotiation[]; latest: import("@/types").CodNegotiation | null }>(`/customer/orders/${orderId}/cod-negotiations`);
};

export const submitCodNegotiation = (
  orderId: string,
  data: SubmitCodNegotiationData
): Promise<{ status: boolean; message: string; data: import("@/types").CodNegotiation; order: Order }> => {
  return apiClient<{ status: boolean; message: string; data: import("@/types").CodNegotiation; order: Order }>(
    `/customer/orders/${orderId}/cod-negotiations`,
    {
      method: 'POST',
      body: JSON.stringify(data),
    }
  );
};

export interface SubmitServiceRequestData {
  service_deadline: string;
  service_request_details?: string;
  service_reference_url?: string;
}

export const submitServiceRequest = (
  orderId: string,
  data: SubmitServiceRequestData
): Promise<{ status: boolean; message: string; data: Order }> => {
  return apiClient<{ status: boolean; message: string; data: Order }>(
    `/customer/orders/${orderId}/service-request`,
    {
      method: 'POST',
      body: JSON.stringify(data),
    }
  );
};

export interface SubmitServiceDecisionData {
  action: 'confirm' | 'reject';
  rejection_reason?: string;
}

export const submitServiceDecision = (
  orderId: string,
  data: SubmitServiceDecisionData
): Promise<{ status: boolean; message: string; data: Order }> => {
  return apiClient<{ status: boolean; message: string; data: Order }>(
    `/customer/orders/${orderId}/service-decision`,
    {
      method: 'POST',
      body: JSON.stringify(data),
    }
  );
};


