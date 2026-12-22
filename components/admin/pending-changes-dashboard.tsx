"use client"

import { useState, useEffect } from "react"
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  CircularProgress,
  Alert,
  Divider,
  Collapse,
} from "@mui/material"
import {
  CheckCircle as ApproveIcon,
  Cancel as RejectIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  Person as PersonIcon,
  CalendarToday as CalendarIcon,
} from "@mui/icons-material"
import { supabase } from "@/lib/supabase"
import { formatDate } from "@/lib/utils"
import { normalizePaymentStatus } from "@/lib/order-display"
import { useAuth } from "@/components/auth-provider"
import { useCompanySelection } from "@/components/company-selection/company-selection-context"
import {
  tableActionsWideCellSx,
  tableActionsWideHeaderSx,
  tableScrollContainerSx,
} from "@/lib/table-actions"

export default function PendingChangesDashboard() {
  const { user } = useAuth()
  const { selectedCompanyId } = useCompanySelection()
  const companyIdForFilter = selectedCompanyId ?? user?.company_id ?? null
  const [pendingChanges, setPendingChanges] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({})
  const [selectedChange, setSelectedChange] = useState<any | null>(null)
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false)
  const [reviewComment, setReviewComment] = useState("")
  const [reviewAction, setReviewAction] = useState<"approve" | "reject" | null>(null)
  const [reviewLoading, setReviewLoading] = useState(false)
  const [reviewError, setReviewError] = useState<string | null>(null)
  const [reviewSuccess, setReviewSuccess] = useState(false)

  useEffect(() => {
    fetchPendingChanges()
  }, [companyIdForFilter])

  const fetchPendingChanges = async () => {
    setLoading(true)
    try {
      // Fetch pending changes
      let changesQuery = supabase
        .from("pending_order_changes")
        .select(
          `
          *,
          requested_by_user:requested_by(name, email),
          order:order_id(*)
        `,
        )
        .eq("status", "Pending")
        .order("requested_at", { ascending: false })

      if (companyIdForFilter) {
        changesQuery = changesQuery.eq("company_id", companyIdForFilter)
      } else if (user?.role !== "super_admin") {
        setPendingChanges([])
        setLoading(false)
        return
      }

      const { data: changesData, error: changesError } = await changesQuery

      if (changesError) throw changesError

      // Fetch item changes for each pending change
      const pendingChangesWithItems = await Promise.all(
        changesData.map(async (change) => {
          let itemChangesQuery = supabase
            .from("pending_order_item_changes")
            .select("*")
            .eq("pending_order_change_id", change.id)

          if (companyIdForFilter) {
            itemChangesQuery = itemChangesQuery.eq("company_id", companyIdForFilter)
          }

          const { data: itemChanges, error: itemChangesError } = await itemChangesQuery

          if (itemChangesError) throw itemChangesError

          return {
            ...change,
            item_changes: itemChanges,
          }
        }),
      )

      setPendingChanges(pendingChangesWithItems)
    } catch (error: any) {
      console.error("Error fetching pending changes:", error)
      setError(error.message || "Failed to load pending changes")
    } finally {
      setLoading(false)
    }
  }

  const toggleRowExpanded = (id: string) => {
    setExpandedRows((prev) => ({
      ...prev,
      [id]: !prev[id],
    }))
  }

  const handleOpenReviewDialog = (change: any, action: "approve" | "reject") => {
    setSelectedChange(change)
    setReviewAction(action)
    setReviewComment("")
    setReviewError(null)
    setReviewSuccess(false)
    setReviewDialogOpen(true)
  }

  const handleCloseReviewDialog = () => {
    setReviewDialogOpen(false)
    setSelectedChange(null)
    setReviewAction(null)
  }

  const handleReviewSubmit = async () => {
    if (!selectedChange || !reviewAction || !user) return

    setReviewLoading(true)
    setReviewError(null)
    setReviewSuccess(false)

    try {
      const companyId = selectedChange.company_id ?? companyIdForFilter

      if (reviewAction === "approve") {
        // Get the updated order data
        const newOrderData = selectedChange.new_data

        // Update the order
        let orderUpdate = supabase
          .from("orders")
          .update({
            consignee_name: newOrderData.consignee_name,
            consignee_address: newOrderData.consignee_address,
            consignee_phone: newOrderData.consignee_phone,
            consignee_city: newOrderData.consignee_city,
            total_weight: newOrderData.total_weight,
            cod_amount: newOrderData.cod_amount,
            status: newOrderData.status,
            payment_status: normalizePaymentStatus(newOrderData.payment_status),
            tracking_id: newOrderData.tracking_id,
            updated_at: new Date().toISOString(),
          })
          .eq("id", selectedChange.order_id)

        if (companyId) {
          orderUpdate = orderUpdate.eq("company_id", companyId)
        }

        const { error: orderError } = await orderUpdate

        if (orderError) throw orderError

        // Process item changes
        if (selectedChange.item_changes && selectedChange.item_changes.length > 0) {
          // Handle item deletions
          const itemsToDelete = selectedChange.item_changes
            .filter((change: any) => change.action === "delete")
            .map((change: any) => change.order_item_id)

          if (itemsToDelete.length > 0) {
            let deleteQuery = supabase.from("order_items").delete().in("id", itemsToDelete)
            if (companyId) {
              deleteQuery = deleteQuery.eq("company_id", companyId)
            }
            const { error: deleteError } = await deleteQuery

            if (deleteError) throw deleteError
          }

          // Handle item updates
          const itemsToUpdate = selectedChange.item_changes
            .filter((change: any) => change.action === "update")
            .map((change: any) => ({
              id: change.order_item_id,
              order_id: selectedChange.order_id,
              product_description: change.new_data.product_description,
              quantity: change.new_data.quantity,
              weight: change.new_data.weight,
            }))

          if (itemsToUpdate.length > 0) {
            for (const item of itemsToUpdate) {
              let itemUpdate = supabase
                .from("order_items")
                .update({
                  product_description: item.product_description,
                  quantity: item.quantity,
                  weight: item.weight,
                })
                .eq("id", item.id)

              if (companyId) {
                itemUpdate = itemUpdate.eq("company_id", companyId)
              }

              const { error: updateError } = await itemUpdate

              if (updateError) throw updateError
            }
          }

          // Handle item additions
          const itemsToAdd = selectedChange.item_changes
            .filter((change: any) => change.action === "add")
            .map((change: any) => ({
              id: crypto.randomUUID(),
              order_id: selectedChange.order_id,
              product_description: change.new_data.product_description,
              quantity: change.new_data.quantity,
              weight: change.new_data.weight,
              created_at: new Date().toISOString(),
              company_id: companyId,
            }))

          if (itemsToAdd.length > 0) {
            const { error: addError } = await supabase.from("order_items").insert(itemsToAdd)

            if (addError) throw addError
          }
        }

        // Add to status history if status changed
        if (selectedChange.original_data.status !== newOrderData.status) {
          const { error: historyError } = await supabase.from("status_history").insert({
            id: crypto.randomUUID(),
            order_id: selectedChange.order_id,
            status: newOrderData.status,
            updated_by: user.id,
            created_at: new Date().toISOString(),
            company_id: companyId,
          })

          if (historyError) throw historyError
        }
      }

      // Update the pending change status
      const { error: updateError } = await supabase
        .from("pending_order_changes")
        .update({
          status: reviewAction === "approve" ? "Approved" : "Rejected",
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
          comments: reviewComment,
        })
        .eq("id", selectedChange.id)

      if (updateError) throw updateError

      setReviewSuccess(true)
      setTimeout(() => {
        handleCloseReviewDialog()
        fetchPendingChanges() // Refresh the list
      }, 1500)
    } catch (error: any) {
      console.error("Error processing review:", error)
      setReviewError(error.message || "Failed to process review")
    } finally {
      setReviewLoading(false)
    }
  }

  const renderChangeDiff = (change: any) => {
    const original = change.original_data
    const updated = change.new_data

    const changedFields = []

    // Check for changes in basic fields
    const fieldsToCheck = [
      { key: "consignee_name", label: "Consignee Name" },
      { key: "consignee_address", label: "Consignee Address" },
      { key: "consignee_phone", label: "Consignee Phone" },
      { key: "consignee_city", label: "Consignee City" },
      { key: "total_weight", label: "Total Weight" },
      { key: "cod_amount", label: "COD Amount" },
      { key: "status", label: "Status" },
      { key: "payment_status", label: "Payment Status" },
      { key: "tracking_id", label: "Tracking ID" },
    ]

    for (const field of fieldsToCheck) {
      // Payment status is compared and shown as Received / Not Received (covers legacy values)
      const display = (data: typeof original) =>
        field.key === "payment_status" ? normalizePaymentStatus(data[field.key]) : data[field.key]
      if (display(original) !== display(updated)) {
        changedFields.push({
          field: field.label,
          original: display(original),
          updated: display(updated),
        })
      }
    }

    return (
      <Box sx={{ mt: 2 }}>
        <Typography variant="subtitle1" gutterBottom>
          Changed Fields
        </Typography>
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Field</TableCell>
                <TableCell>Original Value</TableCell>
                <TableCell>New Value</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {changedFields.length > 0 ? (
                changedFields.map((field, index) => (
                  <TableRow key={index}>
                    <TableCell>{field.field}</TableCell>
                    <TableCell>{field.original}</TableCell>
                    <TableCell>{field.updated}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={3} align="center">
                    No field changes
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>

        {change.item_changes && change.item_changes.length > 0 && (
          <>
            <Typography variant="subtitle1" gutterBottom sx={{ mt: 2 }}>
              Item Changes
            </Typography>
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Action</TableCell>
                    <TableCell>Product Description</TableCell>
                    <TableCell>Quantity</TableCell>
                    <TableCell>Weight</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {change.item_changes.map((itemChange: any, index: number) => (
                    <TableRow key={index}>
                      <TableCell>
                        <Chip
                          label={itemChange.action}
                          color={
                            itemChange.action === "add"
                              ? "success"
                              : itemChange.action === "delete"
                                ? "error"
                                : "warning"
                          }
                          size="small"
                        />
                      </TableCell>
                      <TableCell>
                        {itemChange.action === "delete"
                          ? itemChange.original_data.product_description
                          : itemChange.action === "add"
                            ? itemChange.new_data.product_description
                            : `${itemChange.original_data.product_description} → ${itemChange.new_data.product_description}`}
                      </TableCell>
                      <TableCell>
                        {itemChange.action === "delete"
                          ? itemChange.original_data.quantity
                          : itemChange.action === "add"
                            ? itemChange.new_data.quantity
                            : `${itemChange.original_data.quantity} → ${itemChange.new_data.quantity}`}
                      </TableCell>
                      <TableCell>
                        {itemChange.action === "delete"
                          ? itemChange.original_data.weight
                          : itemChange.action === "add"
                            ? itemChange.new_data.weight
                            : `${itemChange.original_data.weight} → ${itemChange.new_data.weight}`}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </>
        )}
      </Box>
    )
  }

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
        <CircularProgress />
      </Box>
    )
  }

  if (error) {
    return (
      <Box sx={{ p: 2 }}>
        <Alert severity="error">{error}</Alert>
      </Box>
    )
  }

  return (
    <Box>
      <Typography variant="h5" gutterBottom>
        Pending Order Changes
      </Typography>

      {pendingChanges.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: "center" }}>
          <Typography variant="body1">No pending changes to review.</Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper} sx={tableScrollContainerSx}>
          <Table sx={{ minWidth: 860 }}>
            <TableHead>
              <TableRow>
                <TableCell>Order ID</TableCell>
                <TableCell>Requested By</TableCell>
                <TableCell>Date</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="center" sx={tableActionsWideHeaderSx}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pendingChanges.map((change) => (
                <>
                  <TableRow key={change.id} hover>
                    <TableCell>{change.order_id.substring(0, 8)}...</TableCell>
                    <TableCell>
                      {change.requested_by_user ? (
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                          <PersonIcon fontSize="small" />
                          {change.requested_by_user.name}
                        </Box>
                      ) : (
                        "Unknown"
                      )}
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        <CalendarIcon fontSize="small" />
                        {formatDate(change.requested_at)}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip label={change.status} color="warning" size="small" />
                    </TableCell>
                    <TableCell align="center" sx={tableActionsWideCellSx}>
                      <Box sx={{ display: "flex", justifyContent: "center", gap: 1 }}>
                        <Button
                          size="small"
                          variant="outlined"
                          color="primary"
                          onClick={() => toggleRowExpanded(change.id)}
                          startIcon={expandedRows[change.id] ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                        >
                          {expandedRows[change.id] ? "Hide Details" : "View Details"}
                        </Button>
                        <Button
                          size="small"
                          variant="contained"
                          color="success"
                          startIcon={<ApproveIcon />}
                          onClick={() => handleOpenReviewDialog(change, "approve")}
                        >
                          Approve
                        </Button>
                        <Button
                          size="small"
                          variant="contained"
                          color="error"
                          startIcon={<RejectIcon />}
                          onClick={() => handleOpenReviewDialog(change, "reject")}
                        >
                          Reject
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                  <TableRow key={`details-${change.id}`}>
                    <TableCell style={{ paddingBottom: 0, paddingTop: 0 }} colSpan={6}>
                      <Collapse in={expandedRows[change.id]} timeout="auto" unmountOnExit>
                        <Box sx={{ margin: 2 }}>{renderChangeDiff(change)}</Box>
                      </Collapse>
                    </TableCell>
                  </TableRow>
                </>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Review Dialog */}
      <Dialog open={reviewDialogOpen} onClose={handleCloseReviewDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {reviewAction === "approve" ? "Approve" : "Reject"} Order Changes
          {selectedChange && (
            <Typography variant="subtitle2" color="text.secondary">
              Order ID: {selectedChange.order_id.substring(0, 8)}...
            </Typography>
          )}
        </DialogTitle>
        <DialogContent>
          {reviewError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {reviewError}
            </Alert>
          )}
          {reviewSuccess && (
            <Alert severity="success" sx={{ mb: 2 }}>
              Changes have been {reviewAction === "approve" ? "approved" : "rejected"} successfully!
            </Alert>
          )}

          <TextField
            label="Comments"
            multiline
            rows={4}
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
            fullWidth
            margin="normal"
            placeholder={`Add comments about why you're ${
              reviewAction === "approve" ? "approving" : "rejecting"
            } these changes...`}
          />

          {selectedChange && (
            <Box sx={{ mt: 2 }}>
              <Divider sx={{ my: 2 }} />
              <Typography variant="subtitle1" gutterBottom>
                Change Summary
              </Typography>
              {renderChangeDiff(selectedChange)}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseReviewDialog} color="inherit">
            Cancel
          </Button>
          <Button
            onClick={handleReviewSubmit}
            color={reviewAction === "approve" ? "success" : "error"}
            variant="contained"
            disabled={reviewLoading}
            startIcon={
              reviewLoading ? (
                <CircularProgress size={20} color="inherit" />
              ) : reviewAction === "approve" ? (
                <ApproveIcon />
              ) : (
                <RejectIcon />
              )
            }
          >
            {reviewLoading ? "Processing..." : reviewAction === "approve" ? "Confirm Approval" : "Confirm Rejection"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
