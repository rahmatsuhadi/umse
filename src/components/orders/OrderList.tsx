"use client"

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useInfiniteOrders } from "@/features/order/hooks";
import { checkQrisStatus, QrisCheckStatusPayload } from "@/features/order/api";
import { Order, ShippingItem } from "@/types";
import OrderStatusTab from "./OrderStatusTab";
import OrderCard from "./OrderCard";
import OrderDetailModal from "./modal/DetailOrder";
import { ReviewModalOrder } from "./modal/ReviewOrder";
import { CompleteOrderModal } from "./modal/CompletedOrder";
import { DeliveredOrderModal } from "./modal/DeliveredOrder";
import ComplainOrderModal from "./modal/ComplainOrderModal";
import OrderSkeletonCard from "./OrderSkeletonCard";
import OrderEmpty from "./OrderEmpty";
import { PaymentStatusModal } from "./modal/PaymentStatusModal";



// const confirmReceived = (id: string) => alert(`Konfirmasi terima: ${id}`);



export default function OrderList() {
    // const [ordersData] = useState(orders);
    const router = useRouter();
    const searchParams = useSearchParams();

    const statusFromParams = searchParams.get("status") || "";
    const startDate = searchParams.get("startDate") || "";
    const endDate = searchParams.get("endDate") || "";
    const search = searchParams.get("q") || "";
    const [activeStatus, setActiveStatus] = useState<string>(statusFromParams);

    // Bangun filter secara dinamis
    const filter: Record<string, string> = {};

    if (statusFromParams) {
        if (statusFromParams === "pending") {
            filter.status = "awaiting_payment,pending";
        } else {
            filter.status = statusFromParams;
        }
    }

    if (startDate || endDate) {
        filter.created_at = `${startDate}:${endDate}`;
    }


    const { data, isLoading, hasNextPage, fetchNextPage } = useInfiniteOrders({ filter: filter, ...(search && { search }) })

    const ordersData = data?.pages.flatMap(page => page.data) ?? [];



    // Sync state to URL param on tab change
    const handleTabChange = (status: string) => {
        setActiveStatus(status);

        const params = new URLSearchParams(searchParams.toString());
        if (status) {
            params.set("status", status);
        } else {
            params.delete("status");
        }
        router.replace(`?${params.toString()}`, {
            scroll: false
        });
    };

    // Keep state in sync if user uses browser back/forward
    useEffect(() => {
        setActiveStatus(statusFromParams);
    }, [statusFromParams]);

    const filteredOrders = ordersData.filter((order) => {
        if (activeStatus === "awaiting_payment") {
            return order.status === "awaiting_payment" && (order.payment_status === "unpaid" || order.payment_status === "rejected");
        }
        if (activeStatus === "pending") {
            return order.status === "pending" || (order.status === "awaiting_payment" && order.payment_status === "pending");
        }
        return activeStatus ? order.status === activeStatus : true;
    });


    const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

    const [selectedItemReview, setSelectedItemReview] = useState<ShippingItem | null>(null);

    const [orderToComplete, setOrderToComplete] = useState<Order | null>(null);

    const [orderToDelivered, setDeliveredOrder] = useState<Order | null>(null);

    const [paymentStatusOrderId, setPaymentStatusOrderId] = useState<string | null>(null);

    const [orderToComplain, setOrderToComplain] = useState<Order | null>(null);

    const queryClient = useQueryClient();
    const [checkingOrderIds, setCheckingOrderIds] = useState<Set<string>>(new Set());
    const checkedOrderIdsRef = useRef<Set<string>>(new Set());

    const buildCheckStatusPayloads = useCallback((order: Order): QrisCheckStatusPayload[] => {
        const nmid = order.store?.nmid?.trim();
        if (!nmid) return [];

        const payloads: QrisCheckStatusPayload[] = [];

        if (!order.is_order_paid && order.payment_status !== "paid") {
            const invoiceId =
                order.payment_bpd?.invoice_id ||
                order.payment_invoice_id ||
                order.order_number;
            const rawAmount = order.requires_shipping_payment
                ? (order.payment_bpd?.nominal?.value ??
                   order.subtotal?.value ??
                   Number(order.subtotal?.amount ?? 0))
                : (order.payment_bpd?.nominal?.value ??
                   order.total?.value ??
                   Number(order.total?.amount ?? 0));
            const amount = Math.round(Number(rawAmount));

            if (invoiceId && amount > 0) {
                payloads.push({
                    nmid,
                    amount: String(amount),
                    invoice_id: invoiceId,
                });
            }
        }

        if (
            order.requires_shipping_payment &&
            !order.is_shipping_paid &&
            order.shipping_payment_status !== "paid"
        ) {
            const shippingInvoiceId =
                order.payment_shipping?.invoice_id ||
                order.payment_shipping?.payment_id ||
                order.shipping_payment_id;
            const rawShippingAmount =
                order.payment_shipping?.nominal?.value ??
                order.shipping_cost?.value ??
                Number(order.shipping_cost?.amount ?? 0);
            const shippingAmount = Math.round(Number(rawShippingAmount));

            if (shippingInvoiceId && shippingAmount > 0) {
                payloads.push({
                    nmid,
                    amount: String(shippingAmount),
                    invoice_id: shippingInvoiceId,
                });
            }
        }

        return payloads;
    }, []);

    const runBatchPaymentCheck = useCallback(async (ordersToCheck: Order[], isManual = false) => {
        const payloads = ordersToCheck.flatMap(buildCheckStatusPayloads);


        setCheckingOrderIds((prev) => {
            const next = new Set(prev);
            ordersToCheck.forEach((o) => next.add(o.id));
            return next;
        });
        try {
            const results = await Promise.allSettled(
                payloads.map((payload) => checkQrisStatus(payload))
            );

            let completedCount = 0;
            let expiredCount = 0;

            for (const result of results) {
                if (result.status === "fulfilled") {
                    const qrStatus = result.value?.data?.qr_status?.toUpperCase();
                    if (qrStatus === "COMPLETED") completedCount++;
                    if (qrStatus === "EXPIRED") expiredCount++;
                }
            }

            if (completedCount > 0 || expiredCount > 0) {
                await queryClient.invalidateQueries({ queryKey: ["orders"] });
                if (completedCount > 0) {
                    toast.success(`${completedCount} pembayaran berhasil dikonfirmasi.`);
                }
                if (expiredCount > 0) {
                    toast.info(`${expiredCount} pembayaran telah kadaluarsa.`);
                }
            } else if (isManual) {
                toast.info("Status pembayaran sudah diperiksa. Belum ada perubahan status.");
            }
        } finally {
            setCheckingOrderIds((prev) => {
                const next = new Set(prev);
                ordersToCheck.forEach((o) => next.delete(o.id));
                return next;
            });
        }
    }, [buildCheckStatusPayloads, queryClient]);

    useEffect(() => {
        if (activeStatus !== "awaiting_payment") {
            checkedOrderIdsRef.current.clear();
            return;
        }
        if (isLoading || filteredOrders.length === 0) return;

        const uncheckedOrders = filteredOrders.filter(
            (order) => !checkedOrderIdsRef.current.has(order.id)
        );
        if (uncheckedOrders.length === 0) return;

        uncheckedOrders.forEach((order) => checkedOrderIdsRef.current.add(order.id));
        runBatchPaymentCheck(uncheckedOrders, false);
    }, [activeStatus, isLoading, filteredOrders, runBatchPaymentCheck]);

    return (
        <div className="lg:col-span-3 ">
            {/* <!-- Order Status Tabs --> */}
            <OrderStatusTab activeStatus={activeStatus} handleTabChange={handleTabChange} meta={data?.pages[0]?.meta} />

            {/* <!-- Orders Container --> */}
            <div id="ordersContainer" className="space-y-3 sm:space-y-4">
                {isLoading ? Array(1).fill(null).map((_, index) => (
                    <OrderSkeletonCard key={index}/>
                )) : filteredOrders.length > 0 ?

                    filteredOrders.map((order) => (
                        <OrderCard
                            key={order.id}
                            order={order}
                            onCompleteOrder={() => setOrderToComplete(order)}
                            onDeliveredOrder={() => setDeliveredOrder(order)}
                            // formatDate={formatDate}
                            viewOrderDetail={() => setSelectedOrder(order)}
                            // trackOrder={trackOrder}
                            openReviewModal={(item) => setSelectedItemReview(item)}
                            viewPaymentStatus={(id) => setPaymentStatusOrderId(id)}
                            onComplainOrder={(order) => setOrderToComplain(order)}
                            onCheckPaymentStatus={
                                order.status === "awaiting_payment"
                                    ? () => runBatchPaymentCheck([order], true)
                                    : undefined
                            }
                            isCheckingPayment={checkingOrderIds.has(order.id)}
                            // confirmReceived={confirmReceived}
                        />
                    )) : (
                        <OrderEmpty/>
                    )}

                {selectedOrder && (
                    <OrderDetailModal
                        open={!!selectedOrder}
                        orderId={selectedOrder.id}
                        onClose={() => setSelectedOrder(null)}
                    />
                )}

                {selectedItemReview && (
                    <ReviewModalOrder
                        orderId={selectedItemReview.order_id}
                        open={!!selectedItemReview}
                        item={selectedItemReview}
                        onClose={() => setSelectedItemReview(null)}
                    />

                )}
                {orderToComplete && (
                    <CompleteOrderModal
                        open={!!orderToComplete}
                        onClose={() => setOrderToComplete(null)}
                        order={orderToComplete}
                    />
                )}

                {orderToDelivered && (
                    <DeliveredOrderModal
                        open={!!orderToDelivered}
                        onClose={() => setDeliveredOrder(null)}
                        order={orderToDelivered}
                    />
                )}

                {paymentStatusOrderId && (
                    <PaymentStatusModal
                        open={!!paymentStatusOrderId}
                        orderId={paymentStatusOrderId}
                        onClose={() => setPaymentStatusOrderId(null)}
                    />
                )}

                {orderToComplain && (
                    <ComplainOrderModal
                        open={!!orderToComplain}
                        order={orderToComplain}
                        onClose={() => setOrderToComplain(null)}
                    />
                )}




                {/* <!-- Load More --> */}
                {hasNextPage && (
                    <div className="text-center mt-6 sm:mt-8" >
                        <button
                            type="button"
                            onClick={() => fetchNextPage()}
                            className="bg-gray-200 text-gray-700 px-4 sm:px-6 py-3 rounded-md hover:bg-gray-300 transition duration-300 text-sm sm:text-base"
                        >
                            <i className="fas fa-plus mr-2"></i>Muat Lebih Banyak
                        </button>
                    </div>
                )}

            </div>
            <div>


            </div>


        </div >

    )
}