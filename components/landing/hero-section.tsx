"use client"

import type React from "react"

import { useState } from "react"
import {
  Box,
  Container,
  Typography,
  TextField,
  Button,
  Grid,
  Paper,
  CircularProgress,
  Chip,
  Fade,
  Alert,
} from "@mui/material"
import { LocalShipping, Search } from "@mui/icons-material"
import { supabase } from "@/lib/supabase"
import { formatDate } from "@/lib/utils"
import { getOrderStatusDescription } from "@/lib/order-display"
import type { Order } from "@/types"

export default function HeroSection() {
  const [trackingId, setTrackingId] = useState("")
  const [loading, setLoading] = useState(false)
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [searched, setSearched] = useState(false)

  const handleTrackShipment = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!trackingId.trim()) {
      setError("Please enter a tracking ID")
      return
    }

    setLoading(true)
    setError(null)
    setOrder(null)
    setSearched(true)

    try {
      // Search for the order by ID
      const { data, error: searchError } = await supabase.from("orders").select("*").eq("tracking_id", trackingId).maybeSingle()

      if (searchError) {
        throw searchError
      }

      if (!data) {
        setError("No shipment found with this tracking ID")
        return
      }

      setOrder(data as Order)
    } catch (err) {
      console.error("Error tracking shipment:", err)
      setError("No shipment found with this tracking ID")
    } finally {
      setLoading(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "In Process":
        return "primary"
      case "Delivered":
        return "success"
      case "Return":
        return "error"
      default:
        return "default"
    }
  }

  const statusDescription = order ? getOrderStatusDescription(order.status) : null

  return (
    <Box
      sx={{
        background:
          "linear-gradient(rgba(44, 44, 44, 0.65), rgba(44, 44, 44, 0.65)), url('/hero.webp?height=1080&width=1920')",
        backgroundSize: "cover",
        backgroundPosition: "center",
        color: "white",
        py: { xs: 8, md: 12 },
        height: { xs: "auto", md: "80vh" },
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Background elements */}
      <Box
        sx={{
          position: "absolute",
          top: -100,
          right: -100,
          width: 300,
          height: 300,
          borderRadius: "50%",
          background: "rgba(233, 1, 0, 0.1)",
        }}
      />
      <Box
        sx={{
          position: "absolute",
          bottom: -150,
          left: -150,
          width: 400,
          height: 400,
          borderRadius: "50%",
          background: "rgba(233, 1, 0, 0.05)",
        }}
      />

      <Container maxWidth="lg" sx={{ mt: { xs: 0, md: 10 }, position: "relative", zIndex: 1 }}>
        {searched ?
          <Grid container spacing={4} alignItems="center">
            <Grid size={{ xs: 12, md: 6 }}>
              <Typography
                variant="h2"
                component="h1"
                fontWeight="bold"
                gutterBottom
                sx={{ fontSize: { xs: "2.5rem", md: "3.5rem" } }}
              >
                Fast & Reliable Logistics Solutions
              </Typography>
              <Typography variant="h5" paragraph sx={{ mb: 4, opacity: 0.9 }}>
                Track your shipments in real-time and experience seamless delivery services with Dot Transport.
              </Typography>
              <Box
                component="form"
                onSubmit={handleTrackShipment}
                sx={{
                  display: "flex",
                  flexDirection: { xs: "column", sm: "row" },
                  gap: 1,
                  maxWidth: 500,
                }}
              >
                <TextField
                  fullWidth
                  variant="outlined"
                  placeholder="Enter your tracking ID"
                  value={trackingId}
                  onChange={(e) => setTrackingId(e.target.value)}
                  InputProps={{
                    startAdornment: <Search sx={{ mr: 1, color: "action.active" }} />,
                    sx: { bgcolor: "white", borderRadius: 2 },
                  }}
                />
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  size="large"
                  disabled={loading}
                  sx={{
                    px: 4,
                    whiteSpace: "nowrap",
                    borderRadius: 2,
                    bgcolor: "#e90100",
                    "&:hover": {
                      bgcolor: "#c50000",
                    },
                  }}
                >
                  {loading ? <CircularProgress size={24} color="inherit" /> : "Track"}
                </Button>
              </Box>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }} sx={{ mt: { xs: 4, md: 0 } }}>
              <Fade in={searched}>
                <Box>
                  {loading ? (
                    <Paper
                      elevation={3}
                      sx={{
                        p: 4,
                        borderRadius: 4,
                        display: "flex",
                        justifyContent: "center",
                        alignItems: "center",
                        height: 300,
                      }}
                    >
                      <CircularProgress />
                    </Paper>
                  ) : error ? (
                    <Paper
                      elevation={3}
                      sx={{
                        p: 4,
                        borderRadius: 4,
                        display: "flex",
                        justifyContent: "center",
                        alignItems: "center",
                        height: 300,
                      }}
                    >
                      <Box sx={{ display: "flex", justifyContent: "flex-end"}}>
                        <Button
                          onClick={() => {
                            setOrder(null);
                            setSearched(false);
                            setTrackingId("");
                          }}
                          sx={{
                            minWidth: "auto",
                            color: "text.secondary",
                            "&:hover": { color: "text.primary" },
                          }}
                        >
                          ✕
                        </Button>
                      </Box>
                      <Alert severity="error" sx={{ width: "100%" }}>
                        {error}
                      </Alert>
                    </Paper>
                  ) : order ? (
                    <Paper elevation={3} sx={{ p: 4, borderRadius: 4 }}>
                      <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
                        <Button
                          onClick={() => {
                            setOrder(null);
                            setSearched(false);
                            setTrackingId("");
                          }}
                          sx={{
                            minWidth: "auto",
                            color: "text.secondary",
                            "&:hover": { color: "text.primary" },
                          }}
                        >
                          ✕
                        </Button>
                      </Box>
                      <Box sx={{ display: "flex", alignItems: "center", mb: 3 }}>
                        <LocalShipping sx={{ fontSize: 40, color: "#e90100", mr: 2 }} />
                        <Typography variant="h5" fontWeight="bold">
                          Shipment Details
                        </Typography>
                      </Box>
                      <Grid container spacing={2}>
                        <Grid size={{ xs: 6 }}>
                          <Typography variant="body2" color="text.secondary">
                            Tracking ID
                          </Typography>
                          <Typography variant="body1" fontWeight="medium">
                            {order.tracking_id}
                          </Typography>
                        </Grid>
                        <Grid size={{ xs: 6 }}>
                          <Typography variant="body2" color="text.secondary">
                            Status
                          </Typography>
                          <Chip label={order.status} color={getStatusColor(order.status)} size="small" />
                          {statusDescription && (
                            <Typography
                              sx={{
                                mt: 0.5,
                                fontSize: "10px",
                                lineHeight: 1.35,
                                color: "text.secondary",
                              }}
                            >
                              {statusDescription}
                            </Typography>
                          )}
                        </Grid>
                        <Grid size={{ xs: 6 }}>
                          <Typography variant="body2" color="text.secondary">
                            Booking Date
                          </Typography>
                          <Typography variant="body1">{formatDate(order.booking_date)}</Typography>
                        </Grid>
                        <Grid size={{ xs: 6 }}>
                          <Typography variant="body2" color="text.secondary">
                            Consignee
                          </Typography>
                          <Typography variant="body1">{order.consignee_name}</Typography>
                        </Grid>
                        <Grid size={{ xs: 6 }}>
                          <Typography variant="body2" color="text.secondary">
                            Delivery Address
                          </Typography>
                          <Typography variant="body1">
                            {order.consignee_address}, {order.consignee_city}
                          </Typography>
                        </Grid>
                        <Grid size={{ xs: 6 }}>
                          <Box
                            sx={{
                              mt: 2,
                              p: 2,
                              bgcolor: "rgba(233, 1, 0, 0.1)",
                              borderRadius: 2,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                            }}
                          >
                            <Typography variant="body2">Estimated delivery time</Typography>
                            <Typography variant="body1" fontWeight="bold">
                              {order.status === "Delivered"
                                ? "Delivered"
                                : order.status === "Return"
                                  ? "Returned"
                                  : "1-3 business days"}
                            </Typography>
                          </Box>
                        </Grid>
                      </Grid>
                    </Paper>
                  ) : null}
                </Box>
              </Fade>
            </Grid>
          </Grid> :
          <Grid container spacing={4} alignItems="center">
            <Grid size={{md:3}}></Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Typography
                variant="h2"
                component="h1"
                fontWeight="bold"
                gutterBottom
                sx={{ fontSize: { xs: "2.5rem", md: "3.5rem" } }}
              >
                Fast & Reliable Logistics Solutions
              </Typography>
              <Typography variant="h5" paragraph sx={{ mb: 4, opacity: 0.9 }}>
                Track your shipments in real-time and experience seamless delivery services with Dot Transport.
              </Typography>
              <Box
                component="form"
                onSubmit={handleTrackShipment}
                sx={{
                  display: "flex",
                  flexDirection: { xs: "column", sm: "row" },
                  gap: 1,
                  maxWidth: 500,
                }}
              >
                <TextField
                  fullWidth
                  variant="outlined"
                  placeholder="Enter your tracking ID"
                  value={trackingId}
                  onChange={(e) => setTrackingId(e.target.value)}
                  InputProps={{
                    startAdornment: <Search sx={{ mr: 1, color: "action.active" }} />,
                    sx: { bgcolor: "white", borderRadius: 2 },
                  }}
                />
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  size="large"
                  disabled={loading}
                  sx={{
                    px: 4,
                    whiteSpace: "nowrap",
                    borderRadius: 2,
                    bgcolor: "#e90100",
                    "&:hover": {
                      bgcolor: "#c50000",
                    },
                  }}
                >
                  {loading ? <CircularProgress size={24} color="inherit" /> : "Track"}
                </Button>
              </Box>
            </Grid>
                 <Grid size={{md:3}}></Grid>
          </Grid>}
      </Container>
    </Box>
  )
}
