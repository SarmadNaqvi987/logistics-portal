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
  const [loading, setLoading] = useState(false)

  const searchParams = useSearchParams()
  const router = useRouter()

  useEffect(() => {
    const urlPhone = searchParams.get("phone") || ""
    setPhone(urlPhone)

    if (urlPhone) {
      fetchOrders(urlPhone)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fetchOrders = async (overridePhone?: string) => {
    const actualPhone = overridePhone ?? phone
    if (!actualPhone) return

    const params = new URLSearchParams()
    params.set("phone", actualPhone)
    router.replace(`?${params.toString()}`)

    setLoading(true)
    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .ilike("consignee_phone", `%${actualPhone}%`)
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
      <Box display="flex" flexDirection="row" justifyContent={'space-between'} alignContent={'center'} alignItems={'center'} gap={3} mb={4}>
       <Typography variant="h4" component="h1" gutterBottom>Find Orders by Consignee Phone</Typography>
        <Box display="flex" gap={2}>
          <TextField
            label="Consignee Phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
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
