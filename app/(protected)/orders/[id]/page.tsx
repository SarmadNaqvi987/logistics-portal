"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { Container, Box, CircularProgress, Alert } from "@mui/material"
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

export default function OrderDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const [order, setOrder] = useState<Order | null>(null)
  const [orderItems, setOrderItems] = useState<OrderItem[]>([])
  const [statusHistory, setStatusHistory] = useState<StatusHistory[]>([])
  const [shipperAdviceHistory, setShipperAdviceHistory] = useState<ShipperAdviceHistory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (id) {
      fetchOrderDetails(id as string)
    }
  }, [id])

  const fetchOrderDetails = async (orderId: string) => {
    setLoading(true)
    setError(null)

    try {
      // Fetch order
      const { data: orderData, error: orderError } = await supabase
        .from("orders")
        .select("*")
        .eq("id", orderId)
        .single()

      if (orderError) throw orderError

      // Fetch order items
      const { data: itemsData, error: itemsError } = await supabase
        .from("order_items")
        .select("*")
        .eq("order_id", orderId)

      if (itemsError) throw itemsError

      // Fetch status history
      const { data: statusData, error: statusError } = await supabase
        .from("status_history")
        .select("*")
        .eq("order_id", orderId)
        .order("created_at", { ascending: false })

      if (statusError) throw statusError

      // Fetch shipper advice history
      const { data: adviceData, error: adviceError } = await supabase
        .from("shipper_advice_history")
        .select("*")
        .eq("order_id", orderId)
        .order("created_at", { ascending: false })

      if (adviceError) throw adviceError

      // Set data
      setOrder({ ...orderData, items: itemsData } as Order)
      setOrderItems(itemsData as OrderItem[])
      setStatusHistory(statusData as StatusHistory[])
      setShipperAdviceHistory(adviceData as ShipperAdviceHistory[])
    } catch (error: any) {
      console.error("Error fetching order details:", error)
      setError("Failed to load order details. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateStatus = async (orderId: string, status: OrderStatus) => {
    try {
      // Update order status
      const { error: updateError } = await supabase.from("orders").update({ status }).eq("id", orderId)

      if (updateError) throw updateError

      // Add to status history
      const { error: historyError } = await supabase.from("status_history").insert({
        id: crypto.randomUUID(),
        order_id: orderId,
        status,
        updated_by: user?.id || "",
        created_at: new Date().toISOString(),
      })

      if (historyError) throw historyError

      // Refresh order details
      fetchOrderDetails(orderId)
    } catch (error) {
      console.error("Error updating status:", error)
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
      const { error } = await supabase
        .from("orders")
        .update({
          payment_status: paymentStatus,
          invoice_number: invoiceNumber || null,
          payment_id: paymentId || null,
        })
        .eq("id", orderId)

      if (error) throw error

      // Refresh order details
      fetchOrderDetails(orderId)
    } catch (error) {
      console.error("Error updating payment status:", error)
      throw error
    }
  }

  const handleUpdateShipperAdvice = async (orderId: string, advice: ShipperAdvice) => {
    try {
      // Add to shipper advice history
      const { error } = await supabase.from("shipper_advice_history").insert({
        id: crypto.randomUUID(),
        order_id: orderId,
        advice,
        updated_by: user?.id || "",
        created_at: new Date().toISOString(),
      })

      if (error) throw error

      // Refresh order details
      fetchOrderDetails(orderId)
    } catch (error) {
      console.error("Error updating shipper advice:", error)
      throw error
    }
  }

  if (loading) {
    return (
      <Container maxWidth="xl">
        <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "50vh" }}>
          <CircularProgress />
        </Box>
      </Container>
    )
  }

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
