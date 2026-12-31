"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Container, Box, CircularProgress, Alert } from "@mui/material"
import { toast } from "react-hot-toast"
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
import { addShipperAdvice, updateOrderComments, updateOrderStatus, updatePaymentStatus } from "@/app/app/actions/orders"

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

  useEffect(() => {
    setOrder({ ...orderData, items: OrderItemData })
    setOrderItems(OrderItemData)
    setStatusHistory(statusData)
    setShipperAdviceHistory(adviceData)
  }, [orderData, OrderItemData, statusData, adviceData])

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
      const result = await updateOrderStatus(orderId, status, `/orders/${orderId}`, reason)

      setOrder((prev) =>
        prev
          ? {
              ...prev,
              status,
              reason: status === "Cancelled" ? (reason ?? prev.reason ?? "") : prev.reason,
            }
          : prev
      )
      if (result.historySaved) {
        setStatusHistory((prev) => [
          {
            id: crypto.randomUUID(),
            order_id: orderId,
            status,
            created_at: new Date().toISOString(),
            updated_by: user?.id || "",
            company_id: order?.company_id ?? user?.company_id ?? null,
          },
          ...prev,
        ])
      }

      if (result.warning) {
        toast.error(result.warning)
      } else {
        toast.success("Order status updated")
      }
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
      await updatePaymentStatus(orderId, paymentStatus, `/orders/${orderId}`, {
        invoiceNumber: invoiceNumber || null,
        paymentId: paymentId || null,
      })

      toast.success("Payment status updated")
      router.refresh()
    } catch (error: any) {
      console.error("Error updating payment status:", error)
      toast.error(error.message || "Failed to update payment status")
      throw error
    }
  }

  const handleUpdateComments = async (orderId: string, comments: string) => {
    try {
      await updateOrderComments(orderId, comments)
      setOrder((prev) => (prev ? { ...prev, reason: comments.trim() || null } : prev))
      toast.success("Received by updated")
      router.refresh()
    } catch (error: any) {
      console.error("Error updating comments:", error)
      toast.error(error.message || "Failed to update received by")
      throw error
    }
  }

  const handleUpdateShipperAdvice = async (orderId: string, advice: ShipperAdvice) => {
    try {
      await addShipperAdvice(orderId, advice)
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
          onUpdateComments={handleUpdateComments}
        />
      </Box>
    </Container>
  )
}
