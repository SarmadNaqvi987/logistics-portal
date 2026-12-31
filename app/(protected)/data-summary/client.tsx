"use client"

import { useState } from "react"
import { Container, Typography, Box, Button, Grid, Stack, TextField } from "@mui/material"
import { CloudUpload as CloudUploadIcon } from "@mui/icons-material"
import { supabase } from "@/lib/supabase"
import type { Order, DashboardSummary } from "@/types"
import SummaryCards from "@/components/dashboard/summary-cards"
import OrderTable from "@/components/orders/order-table"
import { useAuth } from "@/components/auth-provider"
import CompanyDropdown from "@/components/company-selection/company-dropdown"
import { useCompanySelection } from "@/components/company-selection/company-selection-context"
import { getAuthorizedCompanyIds } from "@/lib/company-access"

import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'
import { toast } from "react-hot-toast"

function getErrorMessage(error: unknown, fallback: string) {
  if (!error) return fallback
  if (typeof error === "string" && error.trim()) return error
  if (typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message
    if (typeof message === "string" && message.trim()) return message
  }
  return fallback
}

function addOneCalendarDay(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number)
  const nextDay = new Date(Date.UTC(year, month - 1, day + 1))
  return nextDay.toISOString().slice(0, 10)
}

export default function DashboardPage() {
  const { user } = useAuth()
  const { selectedCompanyId } = useCompanySelection()
  const [orders, setOrders] = useState<Order[]>([])
  const [dataSummary, setDataSummary] = useState<DashboardSummary|null>(null)
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const fetchSummary = async () => {
    const companyId = selectedCompanyId ?? user?.company_id ?? null

    if (!companyId && user?.role !== "super_admin") {
      toast.error("Select a company to view the summary.")
      return
    }

    if (!startDate || !endDate) {
      toast.error("Select a start date and end date.")
      return
    }

    const params: Record<string, any> = {
      start_date: startDate,
      end_date: endDate,
    }

    if (companyId) {
      params.company_id = companyId
    }

    const { data, error } = await supabase.rpc("get_summary_data_by_date_range", params)

    if (error) {
      console.error("Error fetching summary:", error)
      toast.error(getErrorMessage(error, "Failed to fetch summary"))
    } else {
      setDataSummary(data)
    }

    try {
      let ordersQuery = supabase
        .from("orders")
        .select("*, items:order_items(*)")
        .gte("created_at", startDate)
        .lt("created_at", addOneCalendarDay(endDate))
        .order("created_at", { ascending: false })

      if (companyId) {
        ordersQuery = ordersQuery.eq("company_id", companyId)
      } else if (user && user.role !== "super_admin") {
        const authorizedCompanyIds = await getAuthorizedCompanyIds(supabase, user)
        if (authorizedCompanyIds !== "all") {
          if (authorizedCompanyIds.length === 0) {
            throw new Error("You are not assigned to a company.")
          }
          ordersQuery = ordersQuery.in("company_id", authorizedCompanyIds)
        }
      }

      const { data: ordersData, error: ordersError } = await ordersQuery

      if (ordersError) {
        throw ordersError
      }

      setOrders((ordersData as Order[]) ?? [])
    } catch (ordersError) {
      console.error("Error fetching orders:", ordersError)
      toast.error(getErrorMessage(ordersError, "Failed to fetch orders"))
      setOrders([])
    }
  };


 const exportExcel = async () => {


  const workbook = XLSX.utils.book_new();

  const flatRows: any[] = [];

  orders.forEach((order) => {
    const items = order.items && order.items.length > 0 ? order.items : [null]

    items.forEach((item) => {
      flatRows.push({
        booking_date: order.booking_date ? new Date(order.booking_date).toLocaleDateString() : "",
        order_status: order.status,
        "Received by": order.reason || "",
        Tracking_Number: order.tracking_id || "",
        consignee_name: order.consignee_name,
        consignee_phone: order.consignee_phone,
        consignee_address: order.consignee_address,
        product_detail: item?.product_detail || "",
        quantity: item?.quantity ?? "",
      })
    })
  })

  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(flatRows), 'Logistics Report');

  if (dataSummary) {
    const summaryData = Object.entries(dataSummary).map(([key, value]) => ({
      Metric: key,
      Value: value
    }));
    const summarySheet = XLSX.utils.json_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');
  }

  const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], { type: 'application/octet-stream' });
  saveAs(blob, `logistics_export_${Date.now()}.xlsx`);
};

  return (
    <Container maxWidth="xl">
      <Box sx={{ my: 4 }}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 4 }}>
              <Typography variant="h4" component="h1" gutterBottom>
                Data Summary
              </Typography>
              {user?.role !== 'viewer' && (
                <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
                  <CompanyDropdown />
                  <TextField
                    label="Start Date"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    InputLabelProps={{ shrink: true }}
                    sx={{ minWidth: 140 }}
                  />
                  <TextField
                    label="End Date"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    InputLabelProps={{ shrink: true }}
                    sx={{ minWidth: 140 }}
                  />

                  <Button
                    variant="contained"
                    startIcon={<CloudUploadIcon />}
                    onClick={() => fetchSummary()}
                    sx={{ mr: 2 }}
                  >
                    Fetch Summary
                  </Button>
                  <Button
                    variant="outlined"
                    onClick={exportExcel}
                  >
                    Export Excel
                  </Button>
                </Stack>)}
            </Box>
          </Grid>
          {dataSummary && <Grid size={{ xs: 12 }}>
            <SummaryCards summary={dataSummary} />
          </Grid>}
          <Grid size={{ xs: 12 }}>
            <Typography variant="h5" sx={{ mt: 4, mb: 2 }}>
              Orders
            </Typography>

            {orders.length === 0 ? (
              <Typography color="text.secondary">No orders found.</Typography>
            ) : (
              <OrderTable orders={orders} />
            )}
          </Grid>
        </Grid>
      </Box>
    </Container>
  )
}
