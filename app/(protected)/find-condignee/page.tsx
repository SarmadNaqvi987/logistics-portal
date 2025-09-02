"use client"

import { useState, useEffect, useTransition } from "react"
import { useParams, useSearchParams, useRouter } from "next/navigation"
import {
  Container,
  Typography,
  Box,
  Paper,
  Button,
  CircularProgress,
  Divider,
  Breadcrumbs,
  Link as MuiLink,
  TextField,
} from "@mui/material"
import { ArrowBack as ArrowBackIcon, GetApp as GetAppIcon } from "@mui/icons-material"
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers"
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs from "dayjs"
import Link from "next/link"
import OrderTable from "@/components/orders/order-table"
import InvoiceSummaryCards from "@/components/invoices/invoice-summary-cards"
import { Invoice, Order } from "@/types"
import { supabase } from "@/lib/supabase"

export default function InvoiceDetailPage() {
  const { id } = useParams()
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [error, setError] = useState<string | null>(null)
  const [generatingExcel, setGeneratingExcel] = useState(false)
  const [generatingLabels, setGeneratingLabels] = useState(false)

  const [phone, setPhone] = useState("")
  const [startDate, setStartDate] = useState<Date | null>(null)
  const [endDate, setEndDate] = useState<Date | null>(null)
  const [loading, setLoading] = useState(false)

  const searchParams = useSearchParams()
  const router = useRouter()

  useEffect(() => {
    const urlPhone = searchParams.get("phone") || ""
    const urlStart = searchParams.get("start_date")
    const urlEnd = searchParams.get("end_date")

    setPhone(urlPhone)
    setStartDate(urlStart ? new Date(urlStart) : null)
    setEndDate(urlEnd ? new Date(urlEnd) : null)

    if (urlPhone && urlStart && urlEnd) {
      fetchOrders(urlPhone, urlStart, urlEnd)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fetchOrders = async (
    overridePhone?: string,
    overrideStart?: string,
    overrideEnd?: string
  ) => {
    const actualPhone = overridePhone ?? phone
    const actualStart = overrideStart ?? startDate?.toISOString()
    const actualEnd = overrideEnd ?? endDate?.toISOString()

    if (!actualPhone || !actualStart || !actualEnd) return

    const params = new URLSearchParams()
    params.set("phone", actualPhone)
    params.set("start_date", actualStart)
    params.set("end_date", actualEnd)
    router.replace(`?${params.toString()}`)

    setLoading(true)
    const { data, error } = await supabase.rpc("find_orders_by_phone_and_date", {
      phone: actualPhone,
      from_date: actualStart,
      to_date: actualEnd,
    })
    setLoading(false)

    if (error) {
      setError(error.message)
      setOrders([])
    } else {
      setOrders(data || [])
    }
  }


  return (
    <LocalizationProvider dateAdapter={AdapterDayjs
    }>
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box display="flex" flexDirection="column" gap={3} mb={4}>
        <Typography variant="h6">Find Orders by Consignee Phone</Typography>
        <Box display="flex" gap={2}>
          <TextField
            label="Consignee Phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <DatePicker
            label="Start Date"
            value={startDate ? dayjs(startDate) : null}
            onChange={(val) => setStartDate(val?.toDate() || null)}
          />
          <DatePicker
            label="End Date"
            value={endDate ? dayjs(endDate) : null}
            onChange={(val) => setEndDate(val?.toDate() || null)}
          />
          <Button variant="contained" onClick={() => fetchOrders()}>
            Search
          </Button>
        </Box>
      </Box>

      {loading ? (
        <CircularProgress />
      ) : (

          <OrderTable orders={orders} showInvoiceColumn={true} />
      )}
    </Container>
    </LocalizationProvider>
  )
}
