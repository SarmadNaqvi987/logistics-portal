"use client"

import { Grid, Paper, Typography, Box } from "@mui/material"
import {
  Receipt as InvoiceIcon,
  LocalShipping as ShipmentIcon,
  AttachMoney as MoneyIcon,
  Payments as PaymentIcon,
  Pending as PendingIcon,
  Loop as ProcessingIcon,
  AssignmentReturn as ReturnIcon,
  CheckCircle as DeliveredIcon,
} from "@mui/icons-material"
import type { DashboardSummary } from "@/types"
import { formatCurrency } from "@/lib/utils"

interface SummaryCardsProps {
  summary: DashboardSummary
}

export default function SummaryCards({ summary }: SummaryCardsProps) {
  const cards = [
    {
      title: "Total Invoices",
      value: summary.totalInvoices.toString(),
      icon: <InvoiceIcon sx={{ fontSize: 40, color: "#e90100" }} />,
      color: "#e90100",
    },
    {
      title: "Total Shipments",
      value: summary.totalShipments.toString(),
      icon: <ShipmentIcon sx={{ fontSize: 40, color: "#2c2c2c" }} />,
      color: "#2c2c2c",
    },
    {
      title: "Total Amount",
      value: formatCurrency(summary.totalAmount),
      icon: <MoneyIcon sx={{ fontSize: 40, color: "#e90100" }} />,
      color: "#e90100",
    },
    {
      title: "Total Paid",
      value: formatCurrency(summary.totalPaid),
      icon: <PaymentIcon sx={{ fontSize: 40, color: "#2c2c2c" }} />,
      color: "#2c2c2c",
    },
    {
      title: "Pending Amount",
      value: formatCurrency(summary.pendingAmount),
      icon: <PendingIcon sx={{ fontSize: 40, color: "#e90100" }} />,
      color: "#e90100",
    },
    {
      title: "In Process",
      value: summary.inProgressOrders.toString(),
      icon: <ProcessingIcon sx={{ fontSize: 40, color: "#2c2c2c" }} />,
      color: "#2c2c2c",
    },
    {
      title: "Returns",
      value: summary.returnOrders.toString(),
      icon: <ReturnIcon sx={{ fontSize: 40, color: "#e90100" }} />,
      color: "#e90100",
    },
    {
      title: "Delivered",
      value: summary.deliveredOrders.toString(),
      icon: <DeliveredIcon sx={{ fontSize: 40, color: "#2c2c2c" }} />,
      color: "#2c2c2c",
    },
  ]

  return (
    <Grid container spacing={3}>
      {cards.map((card, index) => (
        <Grid size={{xs:12,sm:6,md:3}} key={index}>
          <Paper
            elevation={2}
            sx={{
              p: 3,
              display: "flex",
              flexDirection: "column",
              height: 140,
              borderTop: `4px solid ${card.color}`,
              borderRadius: "4px",
            }}
          >
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <Box>
                <Typography variant="h6" component="div" sx={{ fontWeight: "bold" }}>
                  {card.value}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  {card.title}
                </Typography>
              </Box>
              {card.icon}
            </Box>
          </Paper>
        </Grid>
      ))}
    </Grid>
  )
}
