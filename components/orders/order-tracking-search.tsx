"use client"

import { TextField, InputAdornment } from "@mui/material"
import { Search as SearchIcon } from "@mui/icons-material"

type OrderTrackingSearchProps = {
  value: string
  onChange: (value: string) => void
}

export default function OrderTrackingSearch({ value, onChange }: OrderTrackingSearchProps) {
  return (
    <TextField
      id="order-tracking-search"
      label="Search Tracking Number"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      size="small"
      sx={{ minWidth: { xs: "100%", sm: 280 }, mb: 2 }}
      InputProps={{
        startAdornment: (
          <InputAdornment position="start">
            <SearchIcon fontSize="small" />
          </InputAdornment>
        ),
      }}
    />
  )
}

export function filterOrdersByTrackingNumber<T extends { tracking_id?: string | null }>(
  orders: T[],
  trackingNumber: string
) {
  const query = trackingNumber.trim().toLowerCase()
  if (!query) return orders
  return orders.filter((order) => (order.tracking_id || "").toLowerCase().includes(query))
}
