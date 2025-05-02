"use client"

import { Grid } from "@mui/material"
import SummaryCard from "./summary-card"
import type { DashboardSummary } from "@/types"
import { formatCurrency } from "@/lib/utils"
import {
  Inventory as InventoryIcon,
  AttachMoney as MoneyIcon,
  MoneyOff as MoneyOffIcon,
  HourglassEmpty as PendingIcon,
  AssignmentReturn as ReturnIcon,
  CheckCircle as DeliveredIcon,
} from "@mui/icons-material"

interface SummaryCardsProps {
  summary: DashboardSummary
}

export default function SummaryCards({ summary }: SummaryCardsProps) {
  return (
    <Grid container spacing={3}>
      <Grid item xs={12} sm={6} md={4}>
        <SummaryCard title="Total Orders" value={summary.totalOrders} icon={<InventoryIcon />} color="#1976d2" />
      </Grid>
      <Grid item xs={12} sm={6} md={4}>
        <SummaryCard
          title="Total Amount"
          value={formatCurrency(summary.totalAmount)}
          icon={<MoneyIcon />}
          color="#2e7d32"
        />
      </Grid>
      <Grid item xs={12} sm={6} md={4}>
        <SummaryCard
          title="Pending Amount"
          value={formatCurrency(summary.pendingAmount)}
          icon={<MoneyOffIcon />}
          color="#ed6c02"
        />
      </Grid>
      <Grid item xs={12} sm={6} md={4}>
        <SummaryCard
          title="In Progress Orders"
          value={summary.inProgressOrders}
          icon={<PendingIcon />}
          color="#0288d1"
        />
      </Grid>
      <Grid item xs={12} sm={6} md={4}>
        <SummaryCard title="Return Orders" value={summary.returnOrders} icon={<ReturnIcon />} color="#d32f2f" />
      </Grid>
      <Grid item xs={12} sm={6} md={4}>
        <SummaryCard
          title="Delivered Orders"
          value={summary.deliveredOrders}
          icon={<DeliveredIcon />}
          color="#2e7d32"
        />
      </Grid>
    </Grid>
  )
}
