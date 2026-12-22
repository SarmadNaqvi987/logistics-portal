"use client"

import type React from "react"

import { useState, useEffect } from "react"
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    TextField,
    Grid,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Typography,
    IconButton,
    Divider,
    Box,
    Alert,
    CircularProgress,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
} from "@mui/material"
import { Close as CloseIcon, Edit as EditIcon, Delete as DeleteIcon, Add as AddIcon } from "@mui/icons-material"
import { supabase } from "@/lib/supabase"
import type { Order, OrderItem } from "@/types"
import {
    normalizeOrderStatus,
    normalizePaymentStatus,
    ORDER_STATUS,
    ORDER_STATUS_OPTIONS,
    PAYMENT_STATUS_OPTIONS,
} from "@/lib/order-display"
import { useAuth } from "@/components/auth-provider"
import { tableActionsCellSx, tableActionsHeaderSx, tableScrollContainerSx } from "@/lib/table-actions"

interface OrderEditDialogProps {
    open: boolean
    onClose: () => void
    order: Order
    onOrderUpdated: () => void
}

export default function OrderEditDialog({ open, onClose, order, onOrderUpdated }: OrderEditDialogProps) {
    const { user } = useAuth()
    const [userRole, setUserRole] = useState<string | null>(null)
    const canManageDirectly = userRole === "admin" || userRole === "super_admin"
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [success, setSuccess] = useState(false)
    const [successMessage, setSuccessMessage] = useState("")
    const [checkingRole, setCheckingRole] = useState(true)

    // Form state
    const [formData, setFormData] = useState({
        consignee_name: order.consignee_name || "",
        consignee_address: order.consignee_address || "",
        consignee_phone: order.consignee_phone || "",
        consignee_city: order.consignee_city || "",
        total_weight: order.total_weight || 0,
        cod_amount: order.cod_amount || 0,
        status: (normalizeOrderStatus(order.status) ?? ORDER_STATUS.BOOKED) as string,
        payment_status: normalizePaymentStatus(order.payment_status) as string,
        tracking_id: order.tracking_id || "",
    })

    // Order items state
    const [orderItems, setOrderItems] = useState<OrderItem[]>(order.items || [])
    const [newItem, setNewItem] = useState<Partial<OrderItem>>({
        product_description: "",
        quantity: 1,
        weight: 0,
    })

    // Check user role
    useEffect(() => {
        const checkUserRole = async () => {
            if (!user) {
                setUserRole(null)
                setCheckingRole(false)
                return
            }

            try {
                // const { data, error } = await supabase.from("users").select("role").eq("id", user.id).single()

                // if (error) throw error

                setUserRole(user.role)
            } catch (error) {
                console.error("Error checking user role:", error)
                setUserRole(null)
            } finally {
                setCheckingRole(false)
            }
        }

        checkUserRole()
    }, [user])

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target
        setFormData({
            ...formData,
            [name]: value,
        })
    }

    const handleSelectChange = (e: any) => {
        const { name, value } = e.target
        setFormData({
            ...formData,
            [name]: value,
        })
    }

    const handleNewItemChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target
        setNewItem({
            ...newItem,
            [name]: name === "product_description" ? value : Number(value),
        })
    }

    const handleAddItem = () => {
        if (!newItem.product_description || !newItem.quantity || !newItem.weight) {
            return
        }

        const newOrderItem: OrderItem = {
            id: `temp-${Date.now()}`,
            order_id: order.id,
            product_description: newItem.product_description || "",
            product_detail: newItem.product_description || "",
            quantity: newItem.quantity || 1,
            weight: newItem.weight || 0,
            created_at: new Date().toISOString(),
        }

        setOrderItems([...orderItems, newOrderItem])
        setNewItem({
            product_description: "",
            quantity: 1,
            weight: 0,
        })
    }

    const handleRemoveItem = (itemId: string) => {
        setOrderItems(orderItems.filter((item) => item.id !== itemId))
    }

    const handleSubmit = async () => {
        // Validate form
        if (!formData.consignee_name || !formData.consignee_address || !formData.consignee_phone) {
            setError("Please fill in all required fields.")
            return
        }

        if (orderItems.length === 0) {
            setError("Order must have at least one item.")
            return
        }

        setLoading(true)
        setError(null)
        setSuccess(false)
        setSuccessMessage("")

        try {
            const companyId = order.company_id ?? user?.company_id ?? null
            // If admin, update directly
            if (canManageDirectly) {
                // Update order
                let orderUpdate = supabase
                    .from("orders")
                    .update({
                        consignee_name: formData.consignee_name,
                        consignee_address: formData.consignee_address,
                        consignee_phone: formData.consignee_phone,
                        consignee_city: formData.consignee_city,
                        total_weight: formData.total_weight,
                        cod_amount: formData.cod_amount,
                        status: formData.status,
                        payment_status: formData.payment_status,
                        tracking_id: formData.tracking_id,
                        updated_at: new Date().toISOString(),
                    })
                    .eq("id", order.id)

                if (companyId) {
                    orderUpdate = orderUpdate.eq("company_id", companyId)
                }

                const { error: orderError } = await orderUpdate

                if (orderError) throw orderError

                // Delete existing items
                let deleteQuery = supabase.from("order_items").delete().eq("order_id", order.id)
                if (companyId) {
                    deleteQuery = deleteQuery.eq("company_id", companyId)
                }
                const { error: deleteError } = await deleteQuery

                if (deleteError) throw deleteError

                // Insert new items
                const itemsToInsert = orderItems.map((item) => ({
                    id: item.id.startsWith("temp-") ? crypto.randomUUID() : item.id,
                    order_id: order.id,
                    product_description: item.product_description,
                    quantity: item.quantity,
                    weight: item.weight,
                    created_at: new Date().toISOString(),
                    company_id: companyId,
                }))

                const { error: insertError } = await supabase.from("order_items").insert(itemsToInsert)

                if (insertError) throw insertError

                // Add to status history if status changed
                if (formData.status !== normalizeOrderStatus(order.status)) {
                    const { error: historyError } = await supabase.from("status_history").insert({
                        id: crypto.randomUUID(),
                        order_id: order.id,
                        status: formData.status,
                        updated_by: user?.id || "",
                        created_at: new Date().toISOString(),
                        company_id: companyId,
                    })

                    if (historyError) throw historyError
                }

                setSuccessMessage("Order updated successfully!")
            } else {
                // For non-admin users, create a pending change request
                // Prepare original order data
                const originalOrder = {
                    ...order,
                    items: order.items || [],
                }

                // Prepare new order data
                const newOrder = {
                    ...order,
                    consignee_name: formData.consignee_name,
                    consignee_address: formData.consignee_address,
                    consignee_phone: formData.consignee_phone,
                    consignee_city: formData.consignee_city,
                    total_weight: formData.total_weight,
                    cod_amount: formData.cod_amount,
                    status: formData.status,
                    payment_status: formData.payment_status,
                    tracking_id: formData.tracking_id,
                }

                // Insert pending order change
                const { data: pendingChange, error: pendingError } = await supabase
                    .from("pending_order_changes")
                    .insert({
                        order_id: order.id,
                        original_data: originalOrder,
                        new_data: newOrder,
                        requested_by: user?.id || "",
                        status: "Pending",
                        company_id: companyId,
                    })
                    .select()

                if (pendingError) throw pendingError

                const pendingChangeId = pendingChange[0].id

                // Process order items changes
                const originalItems = order.items || []
                const newItems = orderItems

                // Find items to add, update, or delete
                const itemChanges = []

                // Items to add or update
                for (const newItem of newItems) {
                    const originalItem = originalItems.find((item) => item.id === newItem.id)
                    if (!originalItem) {
                        // New item
                        itemChanges.push({
                            pending_order_change_id: pendingChangeId,
                            action: "add",
                            new_data: newItem,
                            company_id: companyId,
                        })
                    } else if (
                        originalItem.product_description !== newItem.product_description ||
                        originalItem.quantity !== newItem.quantity ||
                        originalItem.weight !== newItem.weight
                    ) {
                        // Updated item
                        itemChanges.push({
                            pending_order_change_id: pendingChangeId,
                            order_item_id: originalItem.id,
                            action: "update",
                            original_data: originalItem,
                            new_data: newItem,
                            company_id: companyId,
                        })
                    }
                }

                // Items to delete
                for (const originalItem of originalItems) {
                    const stillExists = newItems.some((item) => item.id === originalItem.id)
                    if (!stillExists) {
                        itemChanges.push({
                            pending_order_change_id: pendingChangeId,
                            order_item_id: originalItem.id,
                            action: "delete",
                            original_data: originalItem,
                            company_id: companyId,
                        })
                    }
                }

                // Insert item changes if any
                if (itemChanges.length > 0) {
                    const { error: itemChangesError } = await supabase.from("pending_order_item_changes").insert(itemChanges)

                    if (itemChangesError) throw itemChangesError
                }

                setSuccessMessage(
                    "Your changes have been submitted for approval. You will be notified once an administrator reviews them.",
                )
            }

            setSuccess(true)
            setTimeout(() => {
                onOrderUpdated()
                onClose()
            }, 2000)
        } catch (error: any) {
            console.error("Error updating order:", error)
            setError(error.message || "Failed to update order. Please try again.")
        } finally {
            setLoading(false)
        }
    }

    if (checkingRole) {
        return (
            <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
                <DialogContent>
                    <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
                        <CircularProgress />
                    </Box>
                </DialogContent>
            </Dialog>
        )
    }

    if (!userRole) {
        return (
            <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
                <DialogTitle>
                    Access Denied
                    <IconButton aria-label="close" onClick={onClose} sx={{ position: "absolute", right: 8, top: 8 }}>
                        <CloseIcon />
                    </IconButton>
                </DialogTitle>
                <DialogContent>
                    <Alert severity="error">You must be logged in to edit orders.</Alert>
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose} color="primary">
                        Close
                    </Button>
                </DialogActions>
            </Dialog>
        )
    }

    return (
        <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
            <DialogTitle>
                {canManageDirectly ? "Edit Order" : "Request Order Changes"}
                <IconButton aria-label="close" onClick={onClose} sx={{ position: "absolute", right: 8, top: 8 }}>
                    <CloseIcon />
                </IconButton>
            </DialogTitle>
            <DialogContent>
                {error && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                        {error}
                    </Alert>
                )}
                {success && (
                    <Alert severity="success" sx={{ mb: 2 }}>
                        {successMessage}
                    </Alert>
                )}

                {!canManageDirectly && (
                    <Alert severity="info" sx={{ mb: 2 }}>
                        As a {userRole}, your changes will be submitted for approval by an administrator.
                    </Alert>
                )}

                <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
                    Consignee Information
                </Typography>
                <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                            name="consignee_name"
                            label="Name"
                            value={formData.consignee_name}
                            onChange={handleInputChange}
                            fullWidth
                            required
                            margin="normal"
                        />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                            name="consignee_phone"
                            label="Phone"
                            value={formData.consignee_phone}
                            onChange={handleInputChange}
                            fullWidth
                            required
                            margin="normal"
                        />
                    </Grid>
                    <Grid size={{ xs: 12 }}>
                        <TextField
                            name="consignee_address"
                            label="Address"
                            value={formData.consignee_address}
                            onChange={handleInputChange}
                            fullWidth
                            required
                            margin="normal"
                            multiline
                            rows={2}
                        />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                            name="consignee_city"
                            label="City"
                            value={formData.consignee_city}
                            onChange={handleInputChange}
                            fullWidth
                            margin="normal"
                        />
                    </Grid>
                </Grid>

                <Divider sx={{ my: 3 }} />

                <Typography variant="h6" gutterBottom>
                    Shipment Details
                </Typography>
                <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                            name="total_weight"
                            label="Total Weight (kg)"
                            type="number"
                            value={formData.total_weight}
                            onChange={handleInputChange}
                            fullWidth
                            margin="normal"
                            InputProps={{ inputProps: { min: 0, step: 0.1 } }}
                        />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                            name="cod_amount"
                            label="COD Amount"
                            type="number"
                            value={formData.cod_amount}
                            onChange={handleInputChange}
                            fullWidth
                            margin="normal"
                            InputProps={{ inputProps: { min: 0, step: 0.01 } }}
                        />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                        <FormControl fullWidth margin="normal">
                            <InputLabel>Status</InputLabel>
                            <Select  disabled={userRole ==="viewer"} name="status" value={formData.status} label="Status" onChange={handleSelectChange}>
                                {ORDER_STATUS_OPTIONS.map((status) => (
                                    <MenuItem key={status} value={status}>
                                        {status}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                        <FormControl fullWidth margin="normal">
                            <InputLabel>Payment Status</InputLabel>
                            <Select
                            disabled={userRole ==="viewer"}
                                name="payment_status"
                                value={formData.payment_status}
                                label="Payment Status"
                                onChange={handleSelectChange}
                            >
                                {PAYMENT_STATUS_OPTIONS.map((option) => (
                                    <MenuItem key={option} value={option}>
                                        {option}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                            name="tracking_id"
                            label="Tracking ID"
                            value={formData.tracking_id}
                            onChange={handleInputChange}
                            disabled
                            fullWidth
                            margin="normal"
                        />
                    </Grid>
                </Grid>

                <Divider sx={{ my: 3 }} />

                <Typography variant="h6" gutterBottom>
                    Order Items
                </Typography>

                <TableContainer component={Paper} sx={{ mb: 3, ...tableScrollContainerSx }}>
                    <Table>
                        <TableHead>
                            <TableRow>
                                <TableCell>Product Description</TableCell>
                                <TableCell align="right">Quantity</TableCell>
                                <TableCell align="right">Weight (kg)</TableCell>
                                <TableCell align="right" sx={tableActionsHeaderSx}>Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {orderItems.map((item) => (
                                <TableRow key={item.id}>
                                    <TableCell>{item.product_description}</TableCell>
                                    <TableCell align="right">{item.quantity}</TableCell>
                                    <TableCell align="right">{item.weight}</TableCell>
                                    <TableCell align="right" sx={tableActionsCellSx}>
                                        <IconButton size="small" color="error" onClick={() => handleRemoveItem(item.id)}>
                                            <DeleteIcon />
                                        </IconButton>
                                    </TableCell>
                                </TableRow>
                            ))}
                            {orderItems.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={4} align="center">
                                        No items added yet
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>

                <Box sx={{ mb: 3, p: 2, bgcolor: "#f5f5f5", borderRadius: 1 }}>
                    <Typography variant="subtitle1" gutterBottom>
                        Add New Item
                    </Typography>
                    <Grid container spacing={2} alignItems="center">
                        <Grid size={{ xs: 12, sm: 5 }}>
                            <TextField
                                name="product_description"
                                label="Product Description"
                                value={newItem.product_description}
                                onChange={handleNewItemChange}
                                fullWidth
                                size="small"
                            />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 2 }}>
                            <TextField
                                name="quantity"
                                label="Quantity"
                                type="number"
                                value={newItem.quantity}
                                onChange={handleNewItemChange}
                                fullWidth
                                size="small"
                                InputProps={{ inputProps: { min: 1 } }}
                            />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 2 }}>
                            <TextField
                                name="weight"
                                label="Weight (kg)"
                                type="number"
                                value={newItem.weight}
                                onChange={handleNewItemChange}
                                fullWidth
                                size="small"
                                InputProps={{ inputProps: { min: 0, step: 0.1 } }}
                            />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 3 }}>
                            <Button
                                variant="contained"
                                startIcon={<AddIcon />}
                                onClick={handleAddItem}
                                fullWidth
                                disabled={!newItem.product_description || !newItem.quantity || !newItem.weight}
                            >
                                Add Item
                            </Button>
                        </Grid>
                    </Grid>
                </Box>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} color="inherit">
                    Cancel
                </Button>
                <Button
                    onClick={handleSubmit}
                    color="primary"
                    variant="contained"
                    disabled={loading}
                    startIcon={loading ? <CircularProgress size={20} /> : <EditIcon />}
                >
                    {loading ? "Saving..." : canManageDirectly ? "Save Changes" : "Submit for Approval"}
                </Button>
            </DialogActions>
        </Dialog>
    )
}
