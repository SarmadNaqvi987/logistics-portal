"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Container, Box, CircularProgress, Alert } from "@mui/material"
import { toast } from "react-hot-toast"
import { supabase } from "@/lib/supabase"
import type {
  Order,
  OrderItem,
  OrderStatus,
  PaymentStatus,
  ShipperAdvice,
  StatusHistory,
  ShipperAdviceHistory,
} from "@/types"
import OrderSummary from "@/components/orders/order-summary"
import { useAuth } from "@/components/auth-provider"

export default function OrderDetailPage({orderData,OrderItemData,adviceData,statusData}: {orderData: Order,OrderItemData: OrderItem[],adviceData: ShipperAdviceHistory[],statusData: StatusHistory[]}) {
  const { id } = useParams()
  const { user } = useAuth()
  const router = useRouter()

  const [order, setOrder] = useState<Order | null>({...orderData,items: OrderItemData})

  const [orderItems, setOrderItems] = useState<OrderItem[]>(OrderItemData)
  const [statusHistory, setStatusHistory] = useState<StatusHistory[]>(statusData)
  const [shipperAdviceHistory, setShipperAdviceHistory] = useState<ShipperAdviceHistory[]>(adviceData)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // useEffect(() => {
  //   if (id) {
  //     fetchOrderDetails(id as string)
  //   }
  // }, [id])

  // const fetchOrderDetails = async (orderId: string) => {
  //   setLoading(true)
  //   setError(null)

  //   try {
  //     // Fetch order items
  //   //   const { data: itemsData, error: itemsError } = await supabase
  //   //     .from("order_items")
  //   //     .select("*")
  //   //     .eq("order_id", orderId)

  //   //   if (itemsError) throw itemsError


  //   //   // Set data
  //   //   setOrder({ ...orderData, items: itemsData } as Order)
  //   //   setOrderItems(itemsData as OrderItem[])
  //   //   setStatusHistory(statusData as StatusHistory[])
  //   //   setShipperAdviceHistory(adviceData as ShipperAdviceHistory[])
  //   } catch (error: any) {
  //     console.error("Error fetching order details:", error)
  //     setError("Failed to load order details. Please try again.")
  //   } finally {
  //     setLoading(false)
  //   }
  // }

  const handleUpdateStatus = async (orderId: string, status: OrderStatus, reason?: string) => {
    try {
      // Update order status
      let payload:any = {
        status,
      }
      if(reason){
        payload.reason = reason
      }
      let updateQuery = supabase.from("orders").update(payload).eq("id", orderId)
      const companyId = order?.company_id ?? user?.company_id ?? null
      if (companyId) {
        updateQuery = updateQuery.eq("company_id", companyId)
      }
      const { error: updateError } = await updateQuery
      if (updateError) throw updateError

      // Add to status history
      const insertPayload: any = {
        id: crypto.randomUUID(),
        order_id: orderId,
        status,
        updated_by: user?.id || "",
        created_at: new Date().toISOString(),
        company_id: companyId,
      }
      if (reason) {
        insertPayload.reason = reason
      }
      insertPayload.company_id = companyId
      const { error: historyError } = await supabase.from("status_history").insert(insertPayload)
      if (historyError) throw historyError

      // Refresh order details
      toast.success("Order status updated")
      router.refresh()
    } catch (error: any) {
      console.error("Error updating status:", error)
      toast.error(error.message || "Failed to update status")
      throw error
    }
  }

  const handleUpdatePaymentStatus = async (
    orderId: string,
    paymentStatus: PaymentStatus,
    invoiceNumber?: string,
    paymentId?: string,
  ) => {
    try {
      // Update order payment status
      let updateQuery = supabase
        .from("orders")
        .update({
          payment_status: paymentStatus,
          invoice_number: invoiceNumber || null,
          payment_id: paymentId || null,
        })
        .eq("id", orderId)
      const companyId = order?.company_id ?? user?.company_id ?? null
      if (companyId) {
        updateQuery = updateQuery.eq("company_id", companyId)
      }

      const { error } = await updateQuery

      if (error) throw error

      // Refresh order details
      toast.success("Payment status updated")
      router.refresh()
    } catch (error: any) {
      console.error("Error updating payment status:", error)
      toast.error(error.message || "Failed to update payment status")
      throw error
    }
  }

  const handleUpdateShipperAdvice = async (orderId: string, advice: ShipperAdvice) => {
    try {
      const companyId = order?.company_id ?? user?.company_id ?? null

      // Add to shipper advice history
      const { error } = await supabase.from("shipper_advice_history").insert({
        id: crypto.randomUUID(),
        order_id: orderId,
        advice,
        updated_by: user?.id || "",
        created_at: new Date().toISOString(),
        company_id: companyId,
      })

      if (error) throw error

      // Refresh order details
      toast.success("Shipper advice updated")
      router.refresh()
    } catch (error: any) {
      console.error("Error updating shipper advice:", error)
      toast.error(error.message || "Failed to update shipper advice")
      throw error
    }
  }

//   if (loading) {
//     return (
//       <Container maxWidth="xl">
//         <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "50vh" }}>
//           <CircularProgress />
//         </Box>
//       </Container>
//     )
//   }

  if (error || !order) {
    return (
      <Container maxWidth="xl">
        <Alert severity="error" sx={{ mt: 4 }}>
          {error || "Order not found"}
        </Alert>
      </Container>
    )
  }

  return (
    <Container maxWidth="xl">
      <Box sx={{ my: 4 }}>
        <OrderSummary
          order={order}
          orderItems={orderItems}
          statusHistory={statusHistory}
          shipperAdviceHistory={shipperAdviceHistory}
          onUpdateStatus={handleUpdateStatus}
          onUpdatePaymentStatus={handleUpdatePaymentStatus}
          onUpdateShipperAdvice={handleUpdateShipperAdvice}
        />
      </Box>
    </Container>
  )
}
