"use client"

import { useEffect, useState } from "react"
import { Container, Typography, Box, CircularProgress, Button } from "@mui/material"
import OrderTrackingSearch, { filterOrdersByTrackingNumber } from "@/components/orders/order-tracking-search"
import { Add as AddIcon, CloudUpload as CloudUploadIcon } from "@mui/icons-material"
import { toast } from "react-hot-toast"

import { supabase } from "@/lib/supabase"
import type { Order } from "@/types"
import OrderTable from "@/components/orders/order-table"
import CreateOrderDialog from "@/components/orders/create-order-dialog"
import UploadExcelDialog from "@/components/orders/upload-excel-dialog"
import { useAuth } from "@/components/auth-provider"
import { canEditOrderDetails } from "@/lib/order-permissions"

export default function OrdersPage() {
  const { user } = useAuth()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)
  const [trackingSearch, setTrackingSearch] = useState("")
  const visibleOrders = filterOrdersByTrackingNumber(orders, trackingSearch)

  useEffect(() => {
    if (!user) return
    fetchOrders()
  }, [user])

  const canEditOrders = canEditOrderDetails(user?.role)

  const fetchOrders = async () => {
    setLoading(true)
    try {
      let query = supabase
        .from("orders")
        .select("*, items:order_items(*)")
        .order("created_at", { ascending: false })

      if (user?.role !== "super_admin") {
        const companyIds = new Set<string>()
        if (user?.company_id) {
          companyIds.add(user.company_id)
        }

        const { data: links, error: linksError } = await supabase
          .from("user_companies")
          .select("company_id")
          .eq("user_id", user?.id ?? "")

        if (linksError) {
          throw linksError
        }

        for (const link of links ?? []) {
          if (link.company_id) {
            companyIds.add(link.company_id)
          }
        }

        if (companyIds.size === 0) {
          throw new Error("You are not assigned to a company.")
        }

        query = query.in("company_id", Array.from(companyIds))
      }

      const { data, error } = await query

      if (error) {
        throw error
      }

      setOrders(data as Order[])
    } catch (error: any) {
      console.error("Error fetching orders:", error)
      toast.error(error.message || "Failed to fetch orders")
      setOrders([])
    } finally {
      setLoading(false)
    }
  }

  const handleCreateOrder = async (order: Order, items: any[]) => {
    try {
      if (!canEditOrderDetails(user?.role)) {
        throw new Error("You do not have permission to edit order details.")
      }

      const companyId = user?.company_id || null

      if (!companyId) {
        throw new Error("You must be assigned to a company before creating orders.")
      }

      const orderPayload = {
        ...order,
        company_id: companyId,
      }

      const itemsPayload = items.map((item) => ({
        ...item,
        company_id: companyId,
      }))

      // Insert order
      const { error: orderError } = await supabase.from("orders").insert(orderPayload)

      if (orderError) throw orderError

      // Insert order items
      const { error: itemsError } = await supabase.from("order_items").insert(itemsPayload)

      if (itemsError) throw itemsError

      // Insert status history
      const { error: statusError } = await supabase.from("status_history").insert({
        id: crypto.randomUUID(),
        order_id: order.id,
        status: order.status,
        updated_by: user?.id || "",
        created_at: new Date().toISOString(),
        company_id: companyId,
      })

      if (statusError) throw statusError

      // Refresh orders
      fetchOrders()
      toast.success("Order created")
    } catch (error: any) {
      console.error("Error creating order:", error)
      toast.error(error.message || "Failed to create order")
      throw error
    }
  }

  const handleUploadExcel = async (data: { orders: Order[]; items: any[] }) => {
    try {
      const companyId = user?.company_id || null

      if (!companyId) {
        throw new Error("You must be assigned to a company before uploading orders.")
      }

      const ordersPayload = data.orders.map((order) => ({
        ...order,
        company_id: companyId,
      }))

      const itemsPayload = data.items.map((item) => ({
        ...item,
        company_id: companyId,
      }))

      // Insert orders
      const { error: ordersError } = await supabase.from("orders").insert(ordersPayload)

      if (ordersError) throw ordersError

      // Insert order items
      const { error: itemsError } = await supabase.from("order_items").insert(itemsPayload)

      if (itemsError) throw itemsError

      // Insert status history for each order
      const statusHistory = ordersPayload.map((order) => ({
        id: crypto.randomUUID(),
        order_id: order.id,
        status: order.status,
        updated_by: user?.id || "",
        created_at: new Date().toISOString(),
        company_id: companyId,
      }))

      const { error: statusError } = await supabase.from("status_history").insert(statusHistory)

      if (statusError) throw statusError

      // Refresh orders
      fetchOrders()
      toast.success("Orders uploaded successfully")
    } catch (error: any) {
      console.error("Error uploading Excel data:", error)
      toast.error(error.message || "Failed to upload orders")
      throw error
    }
  }

  return (
    <Container maxWidth="xl">
      <Box sx={{ my: 4 }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 4 }}>
          <Typography variant="h4" component="h1" gutterBottom>
            Tracking ID
          </Typography>
          {canEditOrders && (
            <Box>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => setCreateDialogOpen(true)}
                sx={{ mr: 2 }}
              >
                Create New Order
              </Button>
              <Button variant="outlined" startIcon={<CloudUploadIcon />} onClick={() => setUploadDialogOpen(true)}>
                Upload Excel
              </Button>
            </Box>
          )}
        </Box>

        <OrderTrackingSearch value={trackingSearch} onChange={setTrackingSearch} />

        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
            <CircularProgress />
          </Box>
        ) : orders.length === 0 ? (
          <Typography color="text.secondary">No orders found.</Typography>
        ) : visibleOrders.length === 0 ? (
          <Typography color="text.secondary">No orders found for this tracking number.</Typography>
        ) : (
          <OrderTable orders={visibleOrders} />
        )}
      </Box>

      <CreateOrderDialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        onSubmit={handleCreateOrder}
      />

      {/* <UploadExcelDialog
        open={uploadDialogOpen}
        onClose={() => setUploadDialogOpen(false)}
        onUpload={handleUploadExcel}
        userEmail={user?.email || ""}
        companyId={user?.company_id ?? null}
        invoicePrefix={user?.company?.invoice_prefix ?? null}
        orderPrefix={user?.company?.order_prefix ?? null}
      /> */}
    </Container>
  )
}
