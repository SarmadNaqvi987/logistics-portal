"use client"

import { useState, useEffect } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { Container, Typography, Box, Button, CircularProgress, TextField } from "@mui/material"
import OrderTable from "@/components/orders/order-table"
import type { Order } from "@/types"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/auth-provider"
import CompanyDropdown from "@/components/company-selection/company-dropdown"
import { useCompanySelection } from "@/components/company-selection/company-selection-context"
import { toast } from "react-hot-toast"

// Route path is kept as /find-condignee so existing links keep working.
export default function TrackingSearchPage() {
  const { user } = useAuth()
  const { selectedCompanyId } = useCompanySelection()
  const [orders, setOrders] = useState<Order[]>([])
  const [trackingId, setTrackingId] = useState("")
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)

  const searchParams = useSearchParams()
  const router = useRouter()

  useEffect(() => {
    if (!user) return
    const urlTrackingId = searchParams.get("trackingId") || ""
    setTrackingId(urlTrackingId)

    if (urlTrackingId) {
      fetchOrders(urlTrackingId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const fetchOrders = async (overrideTrackingId?: string) => {
    const value = (overrideTrackingId ?? trackingId).trim()
    if (!value) {
      toast.error("Enter a Tracking ID to search.")
      return
    }

    const companyIdForFilter = selectedCompanyId ?? user?.company_id ?? null

    if (!companyIdForFilter && user?.role !== "super_admin") {
      toast.error("Select a company to search orders.")
      return
    }

    const params = new URLSearchParams()
    params.set("trackingId", value)
    router.replace(`?${params.toString()}`)

    setLoading(true)
    let query = supabase
      .from("orders")
      .select(
        `
          *,
          items:order_items(*)
        `,
      )
      .eq("tracking_id", value)

    if (companyIdForFilter) {
      query = query.eq("company_id", companyIdForFilter)
    }

    const { data, error } = await query
    setLoading(false)
    setSearched(true)

    if (error) {
      toast.error("Failed to fetch orders")
      setOrders([])
    } else {
      setOrders((data || []) as Order[])
    }
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box
        display="flex"
        flexDirection={{ xs: "column", md: "row" }}
        justifyContent="space-between"
        alignItems="center"
        gap={3}
        mb={4}
      >
        <Typography variant="h4" component="h1" gutterBottom>
          Find Order by Tracking ID
        </Typography>
        <Box
          component="form"
          display="flex"
          gap={2}
          alignItems="center"
          flexWrap="wrap"
          onSubmit={(e) => {
            e.preventDefault()
            fetchOrders()
          }}
        >
          <CompanyDropdown />
          <TextField label="Tracking ID" value={trackingId} onChange={(e) => setTrackingId(e.target.value)} />
          <Button type="submit" variant="contained" disabled={loading}>
            Search
          </Button>
        </Box>
      </Box>

      {loading ? (
        <CircularProgress />
      ) : searched && orders.length === 0 ? (
        <Typography color="text.secondary">No order found for this Tracking ID.</Typography>
      ) : (
        <OrderTable key={orders.map((o) => o.id).join(",")} orders={orders} showInvoiceColumn={true} />
      )}
    </Container>
  )
}
