import { Location } from "./address"
import { Complaint } from "./complaint"
import { Payment } from "./payment"
import { Price } from "./product"
import { ShippingItem } from "./shipping"
import { Store } from "./store"
import { User } from "./user"

export type StatusOrder = 'awaiting_payment' | 'processing' | 'expired'| 'paid' | 'shipped' | 'completed' | 'delivered' | 'cancelled' | 'refunded' | 'pending'
export type StatusPayment = 'unpaid' | 'pending' | 'paid' | 'uploaded' | 'verified' | 'rejected' | 'expired' | 'refunded'

export interface CodNegotiation {
    id: string;
    order_id: string;
    user_id: string;
    negotiator_type: 'customer' | 'seller';
    negotiator_type_label: string;
    round: number;
    proposed_delivery_at: string;
    proposed_delivery_at_formatted: string;
    proposed_shipping_cost: Price | number | {
        amount: string;
        currency: string;
        formatted: string;
        value: number;
    };
    status: 'dinego' | 'diterima' | 'ditolak';
    status_label: string;
    status_color: string;
    notes?: string | null;
    created_at: string;
    created_at_formatted: string;
}

export interface Order {
    order_number: string
    complaint?: Complaint
    has_complaint?: boolean
    
    id: string
    customer_id: string
    customer: User
    payment_status: StatusPayment
    payment_status_label: string
    payment_method?: string
    payment_method_label?: string
    shipping_village: Location
    shipping_regency: Location
    shipping_district: Location
    shipping_province: Location
    shipping_address_line: string
    shipping_postal_code: string
    payment_due_at:string
    shipping_service:string
    payment:Payment
    shipping_service_type:string
    estimated_delivery:string
    tracking_number:string
    cancellation_reason?:string
    delivered_at:string
    cancelled_at:string
    paid_at:string
    expired_at:string
    shipped_at:string
    status: StatusOrder
    stats_label: string
    shipping_cost: Price
    shipping_note?: string
    shipping_notes?: string
    subtotal: Price
    can_be_reviewed: boolean
    store_id: string
    store: Store & {
        qris_url: string
    }
    items: ShippingItem[]
    status_label: string
    shipping_recipient_name: string
    shipping_recipient_phone_number: string
    total_weight: number
    note?: string
    created_at: string
    total: Price
    shipping_proof_images: string[]
    qr_string?: string | null
    va_number?: string | null
    payment_invoice_id?: string | null
    payment_expired_at?: string | null
    shipping_payment_id?: string | null
    shipping_payment_status?: string | null
    shipping_qr_string?: string | null
    shipping_payment_expired_at?: string | null
    shipping_paid_at?: string | null
    requires_shipping_payment?: boolean
    is_order_paid?: boolean
    is_shipping_paid?: boolean
    is_fully_paid?: boolean
    payment_bpd?: {
        invoice_id?: string | null
        nominal?: Price
        amount?: Price
        status?: string
        status_label?: string
        qr_string?: string | null
        expired_at?: string | null
        paid_at?: string | null
        is_paid?: boolean
    }
    payment_shipping?: {
        payment_id?: string | null
        invoice_id?: string | null
        nominal?: Price
        amount?: Price
        status?: string
        status_label?: string
        qr_string?: string | null
        shipping_qr_string?: string | null
        expired_at?: string | null
        paid_at?: string | null
        is_paid?: boolean
    } | null
    cod_negotiations?: CodNegotiation[]
    latest_cod_negotiation?: CodNegotiation | null
    service_deadline?: string | null
    service_deadline_formatted?: string | null
    service_request_details?: string | null
    service_reference_url?: string | null
    service_status?: 'pending_submission' | 'pending_confirmation' | 'confirmed' | 'rejected' | null
    service_status_label?: string | null
    service_confirmed_at?: string | null
    service_rejected_at?: string | null
    service_rejection_reason?: string | null
}