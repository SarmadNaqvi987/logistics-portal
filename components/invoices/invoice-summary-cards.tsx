"use client"

import React from "react"
import { useState, useEffect } from "react"
import { Grid, Paper, Typography, Box, Divider, Tooltip, CircularProgress } from "@mui/material"
import {
  LocalShipping as ShipmentIcon,
  Send as DispatchIcon,
  Payments as PaymentIcon,
  AccountBalance as ReceivedIcon,
} from "@mui/icons-material"
import { formatCurrency } from "@/lib/utils"
import type { Invoice, Order } from "@/types"
import { isPaymentReceived } from "@/lib/order-display"

interface InvoiceSummaryProps {
  invoice: Invoice
  orders: Order[]
  isLoading?: boolean
}

export default function InvoiceSummaryCards({ invoice, orders, isLoading = false }: InvoiceSummaryProps) {
  // Calculate the summary values from the invoice and orders
  const totalShipments = orders.length
  const totalDispatched = orders.filter((order) => order.status === "Delivered").length
  const totalPayments = invoice.total_amount || orders.reduce((sum, order) => sum + (order.cod_amount || 0), 0)
  const receivedPayments = orders
    .filter((order) => isPaymentReceived(order.payment_status))
    .reduce((sum, order) => sum + (order.cod_amount || 0), 0)

  const [animatedValues, setAnimatedValues] = useState({
    totalShipments: 0,
    totalDispatched: 0,
    totalPayments: 0,
    receivedPayments: 0,
  })

  useEffect(() => {
    if (isLoading) return

    const duration = 1000 // Animation duration in ms
    const steps = 20 // Number of steps in the animation
    const interval = duration / steps
    let step = 0

    const timer = setInterval(() => {
      step++
      const progress = step / steps

      setAnimatedValues({
        totalShipments: Math.floor(totalShipments * progress),
        totalDispatched: Math.floor(totalDispatched * progress),
        totalPayments: totalPayments * progress,
        receivedPayments: receivedPayments * progress,
      })

      if (step === steps) {
        clearInterval(timer)
        setAnimatedValues({
          totalShipments,
          totalDispatched,
          totalPayments,
          receivedPayments,
        })
      }
    }, interval)

    return () => clearInterval(timer)
  }, [totalShipments, totalDispatched, totalPayments, receivedPayments, isLoading])

  const cards = [
    {
      title: "Total Shipments",
      value: animatedValues.totalShipments.toString(),
      icon: <ShipmentIcon />,
      color: "#e90100",
      tooltip: "Total number of shipments in this invoice",
      percentage: totalShipments > 0 ? Math.round((totalDispatched / totalShipments) * 100) : 0,
      percentageLabel: "Dispatched",
    },
    {
      title: "Total Dispatched",
      value: animatedValues.totalDispatched.toString(),
      icon: <DispatchIcon />,
      color: "#2c2c2c",
      tooltip: "Number of shipments that have been dispatched",
      percentage: totalShipments > 0 ? Math.round((totalDispatched / totalShipments) * 100) : 0,
      percentageLabel: "Completion",
    },
    {
      title: "Total Payments",
      value: formatCurrency(animatedValues.totalPayments),
      icon: <PaymentIcon />,
      color: "#e90100",
      tooltip: "Total payment amount for this invoice",
      percentage: totalPayments > 0 ? Math.round((receivedPayments / totalPayments) * 100) : 0,
      percentageLabel: "Received",
    },
    {
      title: "Received Payments",
      value: formatCurrency(animatedValues.receivedPayments),
      icon: <ReceivedIcon />,
      color: "#2c2c2c",
      tooltip: "Amount of payments received so far",
      percentage: totalPayments > 0 ? Math.round((receivedPayments / totalPayments) * 100) : 0,
      percentageLabel: "of Total",
    },
  ]

  if (isLoading) {
    return (
      <Grid container spacing={3}>
        {[0, 1, 2, 3].map((index) => (
          <Grid size={{xs:12,sm:6,md:3}} key={index}>
            <Paper
              elevation={2}
              sx={{
                p: 3,
                display: "flex",
                flexDirection: "column",
                height: 160,
                borderRadius: "8px",
                position: "relative",
                overflow: "hidden",
              }}
            >
              <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100%" }}>
                <CircularProgress size={40} sx={{ color: index % 2 === 0 ? "#e90100" : "#2c2c2c" }} />
              </Box>
            </Paper>
          </Grid>
        ))}
      </Grid>
    )
  }

  return (
    <Grid container spacing={3}>
      {cards.map((card, index) => (
        <Grid size={{xs:12,sm:6,md:3}} key={index}>
          <Tooltip title={card.tooltip} arrow placement="top">
            <Paper
              elevation={3}
              sx={{
                p: 3,
                display: "flex",
                flexDirection: "column",
                height: 180,
                borderRadius: "8px",
                position: "relative",
                overflow: "hidden",
                transition: "transform 0.3s, box-shadow 0.3s",
                "&:hover": {
                  transform: "translateY(-5px)",
                  boxShadow: "0 10px 20px rgba(0,0,0,0.1)",
                },
                "&::before": {
                  content: '""',
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: "5px",
                  backgroundColor: card.color,
                },
              }}
            >
              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 2 }}>
                <Typography variant="h6" component="div" sx={{fontSize:15, fontWeight: 500, color: "text.secondary" }}>
                  {card.title}
                </Typography>
                <Box
                  sx={{
                    backgroundColor: `${card.color}15`,
                    borderRadius: "50%",
                    width: 40,
                    height: 40,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {React.cloneElement(card.icon, { sx: { color: card.color } })}
                </Box>
              </Box>

              <Typography variant="h6" component="div" sx={{ fontWeight: "bold", mb: 1 }}>
                {card.value}
              </Typography>

              <Divider sx={{ my: 1 }} />

              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mt: "auto" }}>
                <Typography variant="body2" color="text.secondary" >
                  {card.percentageLabel}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{
                    fontWeight: "bold",
                    color:
                      card.percentage >= 70 ? "success.main" : card.percentage >= 40 ? "warning.main" : "error.main",
                  }}
                >
                  {card.percentage}%
                </Typography>
              </Box>

              <Box
                sx={{
                  width: "100%",
                  height: "4px",
                  backgroundColor: "#f0f0f0",
                  borderRadius: "2px",
                  mt: 0.5,
                  overflow: "hidden",
                }}
              >
                <Box
                  sx={{
                    width: `${card.percentage}%`,
                    height: "100%",
                    backgroundColor: card.color,
                    transition: "width 1s ease-in-out",
                  }}
                />
              </Box>
            </Paper>
          </Tooltip>
        </Grid>
      ))}
    </Grid>
  )
}
