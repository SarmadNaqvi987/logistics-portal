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
import { Invoice, Order } from "@/types"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/auth-provider"
import CompanyDropdown from "@/components/company-selection/company-dropdown"
import { useCompanySelection } from "@/components/company-selection/company-selection-context"
import { toast } from "react-hot-toast"

export default function InvoiceDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const { selectedCompanyId } = useCompanySelection()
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
    if (!user) return
    const urlPhone = searchParams.get("phone") || ""
    setPhone(urlPhone)

    if (urlPhone) {
      fetchOrders(urlPhone)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const fetchOrders = async (overridePhone?: string) => {
    const actualPhone = overridePhone ?? phone
    if (!actualPhone) return

    const params = new URLSearchParams()
    params.set("phone", actualPhone)
    router.replace(`?${params.toString()}`)

    setLoading(true)
    let query = supabase
      .from("orders")
      .select("*")
      .ilike("consignee_phone", `%${actualPhone}%`)

    const companyIdForFilter = selectedCompanyId ?? user?.company_id ?? null

    if (!companyIdForFilter && user?.role !== "super_admin") {
      toast.error("Select a company to search orders.")
      setLoading(false)
      return
    }

    if (companyIdForFilter) {
      query = query.eq("company_id", companyIdForFilter)
    }

    const { data, error } = await query
    setLoading(false)

    if (error) {
      setError(error.message)
      toast.error("Failed to fetch orders")
      setOrders([])
    } else {
      setOrders(data || [])
    }
  }


  return (
    <LocalizationProvider dateAdapter={AdapterDayjs
    }>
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
          Find Orders by Consignee Phone
        </Typography>
        <Box display="flex" gap={2} alignItems="center" flexWrap="wrap">
          <CompanyDropdown />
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
