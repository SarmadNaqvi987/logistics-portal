"use client"

import type React from "react"

import { useState } from "react"
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Grid,
  IconButton,
  Box,
  Typography,
  Divider,
} from "@mui/material"
import { Close as CloseIcon, Add as AddIcon, Delete as DeleteIcon } from "@mui/icons-material"
import type { Order, OrderItem } from "@/types"
import { ORDER_STATUS, PAYMENT_NOT_RECEIVED } from "@/lib/order-display"

interface CreateOrderDialogProps {
  open: boolean
  onClose: () => void
  onSubmit: (order: Order, items: OrderItem[]) => Promise<void>
}

export default function CreateOrderDialog({ open, onClose, onSubmit }: CreateOrderDialogProps) {
  const [loading, setLoading] = useState(false)
  const [order, setOrder] = useState<Partial<Order>>({
    order_id: "",
    booking_date: new Date().toISOString().split("T")[0],
    consignee_name: "",
    consignee_address: "",
    consignee_phone: "",
    consignee_city: "",
    cod_amount: 0,
    total_weight: 0,
    status: ORDER_STATUS.BOOKED,
    payment_status: PAYMENT_NOT_RECEIVED,
  })

  const [items, setItems] = useState<Partial<OrderItem>[]>([
    {
      product_description: "",
      quantity: 1,
      weight: 0,
    },
  ])

  const handleOrderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setOrder({
      ...order,
      [name]: name === "cod_amount" || name === "total_weight" ? Number.parseFloat(value) : value,
    })
  }

  const handleItemChange = (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    const newItems = [...items]
    newItems[index] = {
      ...newItems[index],
      [name]: name === "quantity" || name === "weight" ? Number.parseFloat(value) : value,
    }

    // Update total weight
    const totalWeight = newItems.reduce((sum, item) => sum + (item.weight || 0) * (item.quantity || 1), 0)
    setOrder({
      ...order,
      total_weight: totalWeight,
    })

    setItems(newItems)
  }

  const addItem = () => {
    setItems([
      ...items,
      {
        product_description: "",
        quantity: 1,
        weight: 0,
      },
    ])
  }

  const removeItem = (index: number) => {
    if (items.length === 1) return

    const newItems = [...items]
    newItems.splice(index, 1)

    // Update total weight
    const totalWeight = newItems.reduce((sum, item) => sum + (item.weight || 0) * (item.quantity || 1), 0)
    setOrder({
      ...order,
      total_weight: totalWeight,
    })

    setItems(newItems)
  }

  const handleSubmit = async () => {
    setLoading(true)

    try {
      const orderId = crypto.randomUUID()
      const now = new Date().toISOString()

      const newOrder: Order = {
        id: orderId,
        order_id: order.order_id || orderId,
        booking_date: order.booking_date || now,
        consignee_name: order.consignee_name || "",
        consignee_address: order.consignee_address || "",
        consignee_phone: order.consignee_phone || "",
        consignee_city: order.consignee_city || "",
        cod_amount: order.cod_amount || 0,
        total_weight: order.total_weight || 0,
        status: ORDER_STATUS.BOOKED,
        payment_status: PAYMENT_NOT_RECEIVED,
        created_at: now,
      }

      const newItems: OrderItem[] = items.map((item) => ({
        id: crypto.randomUUID(),
        order_id: orderId,
        product_description: item.product_description || "",
        quantity: item.quantity || 1,
        weight: item.weight || 0,
        created_at: now,
      }))

      await onSubmit(newOrder, newItems)

      // Reset form
      setOrder({
        booking_date: new Date().toISOString().split("T")[0],
        consignee_name: "",
        consignee_address: "",
        consignee_phone: "",
        consignee_city: "",
        cod_amount: 0,
        total_weight: 0,
        status: ORDER_STATUS.BOOKED,
        payment_status: PAYMENT_NOT_RECEIVED,
      })

      setItems([
        {
          product_description: "",
          quantity: 1,
          weight: 0,
        },
      ])

      onClose()
    } catch (error) {
      console.error("Error creating order:", error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        Create New Order
        <IconButton
          aria-label="close"
          onClick={onClose}
          sx={{
            position: "absolute",
            right: 8,
            top: 8,
          }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Grid container spacing={2}>
          <Grid size={{xs:12}}>
            <Typography variant="subtitle1" gutterBottom>
              Consignee Information
            </Typography>
          </Grid>
          <Grid size={{xs:12,sm:6}}>
          <TextField
              name="order_id"
              label="Order ID"
              fullWidth
              value={order.order_id}
              onChange={handleOrderChange}
              required
            />
          </Grid>
          <Grid size={{xs:12,sm:6}}>
            <TextField
              name="booking_date"
              label="Booking Date"
              type="date"
              fullWidth
              value={order.booking_date}
              onChange={handleOrderChange}
              InputLabelProps={{ shrink: true }}
            />
          </Grid>

          <Grid size={{xs:12,sm:6}}>
            <TextField
              name="consignee_name"
              label="Consignee Name"
              fullWidth
              value={order.consignee_name}
              onChange={handleOrderChange}
              required
            />
          </Grid>

          <Grid size={{xs:12}}>
            <TextField
              name="consignee_address"
              label="Address"
              fullWidth
              value={order.consignee_address}
              onChange={handleOrderChange}
              required
            />
          </Grid>

          <Grid size={{xs:12,sm:6}}>
            <TextField
              name="consignee_phone"
              label="Phone Number"
              fullWidth
              value={order.consignee_phone}
              onChange={handleOrderChange}
              required
            />
          </Grid>

          <Grid size={{xs:12,sm:6}}>
            <TextField
              name="consignee_city"
              label="City"
              fullWidth
              value={order.consignee_city}
              onChange={handleOrderChange}
              required
            />
          </Grid>

          <Grid size={{xs:12,sm:6}}>
            <TextField
              name="cod_amount"
              label="COD Amount"
              type="number"
              fullWidth
              value={order.cod_amount}
              onChange={handleOrderChange}
              required
              InputProps={{ inputProps: { min: 0, step: 0.01 } }}
            />
          </Grid>

          <Grid size={{xs:12,sm:6}}>
            <TextField
              name="total_weight"
              label="Total Weight"
              type="number"
              fullWidth
              value={order.total_weight}
              onChange={handleOrderChange}
              InputProps={{ readOnly: true, inputProps: { min: 0, step: 0.01 } }}
            />
          </Grid>

          <Grid size={{xs:12}}>
            <Divider sx={{ my: 2 }} />
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
              <Typography variant="subtitle1">Order Items</Typography>
              <Button startIcon={<AddIcon />} onClick={addItem} variant="outlined" size="small">
                Add Item
              </Button>
            </Box>
          </Grid>

          {items.map((item, index) => (
            <Grid size={{xs:12}} key={index}>
              <Box sx={{ p: 2, border: "1px solid #e0e0e0", borderRadius: 1, mb: 2 }}>
                <Grid container spacing={2}>
                  <Grid size={{xs:12,sm:4}}>
                    <TextField
                      name="product_description"
                      label="Product Description"
                      fullWidth
                      value={item.product_description}
                      onChange={(e) => handleItemChange(index, e as React.ChangeEvent<HTMLInputElement>)}
                      required
                    />
                  </Grid>

                  <Grid size={{xs:12,sm:2}}>
                    <TextField
                      name="quantity"
                      label="Quantity"
                      type="number"
                      fullWidth
                      value={item.quantity}
                      onChange={(e) => handleItemChange(index, e as React.ChangeEvent<HTMLInputElement>)}
                      required
                      InputProps={{ inputProps: { min: 1 } }}
                    />
                  </Grid>

                  <Grid size={{xs:12,sm:4}}>
                    <TextField
                      name="weight"
                      label="Weight"
                      type="number"
                      fullWidth
                      value={item.weight}
                      onChange={(e) => handleItemChange(index, e as React.ChangeEvent<HTMLInputElement>)}
                      required
                      InputProps={{ inputProps: { min: 0, step: 0.01 } }}
                    />
                  </Grid>

                  <Grid size={{xs:12,sm:2}} sx={{ display: "flex", alignItems: "center" }}>
                    <IconButton color="error" onClick={() => removeItem(index)} disabled={items.length === 1}>
                      <DeleteIcon />
                    </IconButton>
                  </Grid>
                </Grid>
              </Box>
            </Grid>
          ))}
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button onClick={handleSubmit} variant="contained" color="primary" disabled={loading}>
          {loading ? "Creating..." : "Create Order"}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
