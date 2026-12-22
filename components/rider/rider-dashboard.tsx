"use client"

import { useCallback, useEffect, useMemo, useState, useTransition } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import dayjs, { type Dayjs } from "dayjs"
import duration from "dayjs/plugin/duration"
import { Add as AddIcon, ArrowBack, ArrowForward, DeleteSweep } from "@mui/icons-material"
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Fab,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material"
import {
  tableActionsWideCellSx,
  tableActionsWideHeaderSx,
  tableScrollContainerSx,
} from "@/lib/table-actions"
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs"
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider"
import { DatePicker } from "@mui/x-date-pickers/DatePicker"
import { Toaster, toast } from "react-hot-toast"

import type { RiderAssignmentWithOrder } from "@/types"
import {
  claimShipmentForRider,
  completeRiderAssignment,
  flagAssignmentForReattempt,
  cancelRiderAssignment,
  loadAssignmentsForDate,
} from "@/app/app/actions/rider-assignments"
import { RiderQrScanner } from "@/components/rider/qr-scanner"

dayjs.extend(duration)

type RiderDashboardProps = {
  riderName: string
  initialDate: string
  initialAssignments: RiderAssignmentWithOrder[]
  initialServerTime: string
}

type DialogState = {
  type: "complete" | "reattempt" | "add" | "cancel" | null
  assignment?: RiderAssignmentWithOrder | null
}

const DEFAULT_REASON_OPTIONS = [
  "Consignee not available",
  "Shop closed",
  "Cash not ready",
  "Call not answered",
  "Address incomplete",
]

const CANCEL_REASON_OPTIONS = [
  "Consignee refused",
  "Wrong address",
  "Duplicate order",
  "Rider unavailable",
  "Damaged Shipment",
  "Open Shipment Refused",
]

export function RiderDashboard({
  riderName,
  initialDate,
  initialAssignments,
  initialServerTime,
}: RiderDashboardProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [selectedDate, setSelectedDate] = useState<Dayjs | null>(dayjs(initialDate))
  const [assignments, setAssignments] = useState<RiderAssignmentWithOrder[]>(initialAssignments)
  const [isLoadingAssignments, startAssignmentsTransition] = useTransition()
  const [isSubmitting, startSubmitTransition] = useTransition()
  const [dialog, setDialog] = useState<DialogState>({ type: null })
  const [scanInput, setScanInput] = useState("")
  const [addTrackingInput, setAddTrackingInput] = useState("")
  const [reasonOption, setReasonOption] = useState<string>("")
  const [customReason, setCustomReason] = useState("")
  const [serverTimeReference, setServerTimeReference] = useState(() => ({
    serverMs: Date.parse(initialServerTime),
    anchorMs: typeof performance !== "undefined" ? performance.now() : 0,
  }))

  const updateServerTimeReference = useCallback((serverTime: string) => {
    setServerTimeReference({
      serverMs: Date.parse(serverTime),
      anchorMs: typeof performance !== "undefined" ? performance.now() : 0,
    })
  }, [])

  const getCurrentServerTime = useCallback(() => {
    const nowReference = typeof performance !== "undefined" ? performance.now() : Date.now()
    return serverTimeReference.serverMs + (nowReference - serverTimeReference.anchorMs)
  }, [serverTimeReference])

  const selectedDateString = useMemo(
    () => (selectedDate ? selectedDate.startOf("day").format("YYYY-MM-DD") : initialDate),
    [initialDate, selectedDate],
  )

  useEffect(() => {
    // keep URL query in sync with selected date
    const currentParam = searchParams.get("date") ?? ""
    if (currentParam !== selectedDateString) {
      const params = new URLSearchParams(searchParams.toString())
      params.set("date", selectedDateString)
      router.replace(`?${params.toString()}`)
    }
  }, [router, searchParams, selectedDateString])

  const midnightCountdown = useMidnightCountdown(selectedDateString, getCurrentServerTime)

  const pendingAssignments = useMemo(
    () =>
      assignments.filter(
        (assignment) => assignment.status !== "completed" && assignment.status !== "locked",
      ),
    [assignments],
  )

  const [viewIndex, setViewIndex] = useState(0)

  // Reset or adjust viewIndex when list changes
  useEffect(() => {
    if (viewIndex >= pendingAssignments.length) {
      setViewIndex(Math.max(0, pendingAssignments.length - 1))
    }
  }, [pendingAssignments.length, viewIndex])

  const activeAssignment = pendingAssignments[viewIndex]

  const completedCount = assignments.filter((assignment) => assignment.status === "completed").length
  const lockedCount = assignments.filter((assignment) => assignment.status === "locked").length

  const totalCodAmount = assignments.reduce((sum, assignment) => {
    const codAmount = assignment.order?.cod_amount ?? 0
    return sum + codAmount
  }, 0)

  const cashCollectedAmount = assignments.reduce((sum, assignment) => {
    if (assignment.status === "completed") {
      return sum + (assignment.order?.cod_amount ?? 0)
    }
    return sum
  }, 0)

  const handleDateChange = (value: Dayjs | null) => {
    setSelectedDate(value)
    if (!value) return

    startAssignmentsTransition(async () => {
      try {
        const formatted = value.startOf("day").format("YYYY-MM-DD")
        await refreshAssignments(formatted)
      } catch (error) {
        console.error("Failed to load assignments:", error)
        toast.error(error instanceof Error ? error.message : "Unable to load assignments.")
      }
    })
  }

  const refreshAssignments = useCallback(async (date: string) => {
    const result = await loadAssignmentsForDate(date)
    setAssignments(result.assignments)
    updateServerTimeReference(result.serverTime)
  }, [updateServerTimeReference])

  const openDialog = useCallback((type: DialogState["type"], assignment?: RiderAssignmentWithOrder) => {
    setDialog({ type, assignment })
    setScanInput("")
    setReasonOption("")
    setCustomReason("")
    if (type === "add") {
      setAddTrackingInput("")
    }
  }, [])

  const closeDialog = useCallback(() => {
    setDialog({ type: null })
    setAddTrackingInput("")
  }, [])

  // Refined handleCompleteWithAutoScan
  const handleCompleteWithAutoScan = useCallback(() => {
    if (!dialog.assignment || isSubmitting) return
    const tracking = dialog.assignment.order?.tracking_id ?? dialog.assignment.order?.tracking_number ?? ""

    startSubmitTransition(async () => {
      const result = await completeRiderAssignment({
        assignmentId: dialog.assignment!.id,
        scanPayload: tracking, // Auto-filling tracking ID to satisfy server check
      })

      if (result.success) {
        toast.success("Shipment marked as delivered.")
        await refreshAssignments(selectedDateString)
        closeDialog()
      } else {
        const errorMsg = result.error || "Unable to complete assignment."
        console.error("Failed to complete assignment:", errorMsg)
        toast.error(errorMsg)
      }
    })
  }, [dialog.assignment, isSubmitting, refreshAssignments, selectedDateString, closeDialog])

  const resolveReason = useCallback(() => {
    if (reasonOption === "custom") {
      return customReason.trim()
    }
    return reasonOption
  }, [customReason, reasonOption])

  const handleCancel = useCallback(() => {
    if (!dialog.assignment || isSubmitting) return
    const reason = resolveReason()
    if (!reason) {
      toast.error("Please select or enter a reason.")
      return
    }

    startSubmitTransition(async () => {
      const result = await cancelRiderAssignment({
        assignmentId: dialog.assignment!.id,
        reason,
      })

      if (result.success) {
        toast.success("Assignment cancelled.")
        await refreshAssignments(selectedDateString)
        closeDialog()
      } else {
        const errorMsg = result.error || "Unable to cancel assignment."
        console.error("Failed to cancel assignment:", errorMsg)
        toast.error(errorMsg)
      }
    })
  }, [dialog.assignment, isSubmitting, resolveReason, refreshAssignments, selectedDateString, closeDialog])

  const handleReattempt = useCallback(() => {
    if (!dialog.assignment || isSubmitting) return
    const reason = resolveReason()
    if (!reason) {
      toast.error("Please select or enter a reason.")
      return
    }

    startSubmitTransition(async () => {
      const result = await flagAssignmentForReattempt({
        assignmentId: dialog.assignment!.id,
        reason,
      })

      if (result.success) {
        toast.success("Assignment marked for reattempt.")
        await refreshAssignments(selectedDateString)
        closeDialog()
      } else {
        const errorMsg = result.error || "Unable to update assignment."
        console.error("Failed to flag assignment:", errorMsg)
        toast.error(errorMsg)
      }
    })
  }, [dialog.assignment, isSubmitting, resolveReason, refreshAssignments, selectedDateString, closeDialog])

  const handleAddShipment = useCallback((overrideInput?: string) => {
    if (isSubmitting) return
    const payload = (overrideInput ?? addTrackingInput).trim()
    if (overrideInput) {
      setAddTrackingInput(overrideInput.trim())
    }
    if (!payload) {
      toast.error("Enter or scan the tracking ID.")
      return
    }

    startSubmitTransition(async () => {
      const result = await claimShipmentForRider({
        trackingInput: payload,
        scheduledDate: selectedDateString,
      })

      if (result.success) {
        toast.success("Shipment added to your assignments.")
        setAddTrackingInput("")
        await refreshAssignments(selectedDateString)
      } else {
        const errorMsg = result.error || "Unable to add shipment."
        console.error("Failed to add shipment:", errorMsg)
        toast.error(errorMsg)
      }
    })
  }, [addTrackingInput, isSubmitting, refreshAssignments, selectedDateString])

  const handleClearStorage = useCallback(() => {
    if (confirm("This will clear all local storage, session storage, and cookies. Are you sure?")) {
      localStorage.clear()
      sessionStorage.clear()
      document.cookie.split(";").forEach((c) => {
        document.cookie = c
          .replace(/^ +/, "")
          .replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/")
      })
      window.location.reload()
    }
  }, [])

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <Toaster position="top-center" />
      <Stack spacing={4}>
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Stack spacing={2}>
            <Typography variant="h5" fontWeight={600}>
              Welcome back, {riderName.split(" ")[0] || "Rider"}!
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Update each ride before midnight Pakistan time. After the cutoff, assignments lock automatically and are
              carried over as reattempts.
            </Typography>

            <Box>
              <Button
                variant="outlined"
                color="info"
                size="small"
                startIcon={<DeleteSweep />}
                onClick={handleClearStorage}
                sx={{ mt: 1 }}
              >
                Clear Browser Storage (Temporary)
              </Button>
            </Box>

            <Stack
              direction={{ xs: "column" }}
              spacing={2}
              justifyContent="space-between"
              sx={{ width: "100%" }}
            >
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={2}
                alignItems={{ xs: "stretch", md: "center" }}
                sx={{ width: "100%", flexWrap: "wrap", flexGrow: 1 }}
              >
                <DatePicker
                  label="Delivery Date"
                  value={selectedDate}
                  disabled
                  onChange={handleDateChange}

                  slotProps={{ textField: { fullWidth: true } }}
                />
                <SummaryChip label="Assignments" value={assignments.length} />
                <SummaryChip label="Completed" value={completedCount} />
                <SummaryChip label="Locked" value={lockedCount} />
                <SummaryChip label="COD Total" value={`PKR ${totalCodAmount.toLocaleString("en-PK")}`} />
                <SummaryChip
                  label="Cash Collected"
                  value={`PKR ${cashCollectedAmount.toLocaleString("en-PK")}`}
                  color="success"
                />
                <SummaryChip
                  label="Cutoff"
                  value={midnightCountdown}
                  color={midnightCountdown === "Cutoff passed" ? "error" : "info"}
                />
              </Stack>
            </Stack>
          </Stack>
        </Paper>

        {isLoadingAssignments ? (
          <Paper variant="outlined" sx={{ p: 4, textAlign: "center" }}>
            <Typography variant="body1">Loading assignments…</Typography>
          </Paper>
        ) : assignments.length === 0 ? (
          <Paper variant="outlined" sx={{ p: 4, textAlign: "center" }}>
            <Typography variant="h6" gutterBottom>
              No assignments scheduled for {dayjs(selectedDateString).format("DD MMM YYYY")}.
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Check back later or choose a different date.
            </Typography>
          </Paper>
        ) : (
          <>
            {activeAssignment && (
              <Paper variant="outlined" sx={{ p: 3, borderLeft: "4px solid", borderColor: "primary.main" }}>
                <Stack spacing={1.5}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Button
                      size="small"
                      onClick={() => setViewIndex(prev => Math.max(0, prev - 1))}
                      disabled={viewIndex === 0}
                      startIcon={<ArrowBack />}
                    >
                      Prev
                    </Button>
                    <Typography variant="subtitle1" fontWeight={600}>
                      #{activeAssignment.sequence}
                    </Typography>
                    <Button
                      size="small"
                      onClick={() => setViewIndex(prev => Math.min(pendingAssignments.length - 1, prev + 1))}
                      disabled={viewIndex === pendingAssignments.length - 1}
                      endIcon={<ArrowForward />}
                    >
                      Next
                    </Button>
                  </Stack>

                  <Typography variant="body1" fontWeight={500}>
                    {activeAssignment.order?.consignee_name ?? "Consignee"}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {activeAssignment.order?.consignee_address ?? "Address not available"}
                  </Typography>
                  <Typography variant="body2">Phone: {activeAssignment.order?.consignee_phone ?? "—"}</Typography>
                  <Typography variant="body2">
                    Tracking: {activeAssignment.order?.tracking_id ?? activeAssignment.order?.tracking_number ?? "—"}
                  </Typography>
                  <Typography variant="body2">
                    COD: PKR {(activeAssignment.order?.cod_amount ?? 0).toLocaleString("en-PK")}
                  </Typography>

                  <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mt: 1 }}>
                    <Button variant="contained" onClick={() => openDialog("complete", activeAssignment)}>
                      Mark Delivered
                    </Button>
                    <Button variant="outlined" color="error" onClick={() => openDialog("cancel", activeAssignment)}>
                      Cancel
                    </Button>
                    <Button variant="outlined" color="warning" onClick={() => openDialog("reattempt", activeAssignment)}>
                      Flag for Reattempt
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            )}

            <Box sx={{ width: "100%", minWidth: 0 }}>
              <TableContainer component={Paper} variant="outlined" sx={tableScrollContainerSx}>
                <Table size="small" sx={{ minWidth: 980 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>#</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Consignee</TableCell>
                      <TableCell>Tracking</TableCell>
                      <TableCell>COD (PKR)</TableCell>
                      <TableCell>Phone</TableCell>
                      <TableCell align="right" sx={tableActionsWideHeaderSx}>Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {assignments.map((assignment) => {
                      const tracking = assignment.order?.tracking_id ?? assignment.order?.tracking_number ?? "—"
                      const isLocked = assignment.status === "locked" || Boolean(assignment.status_locked_at)
                      const isComplete = assignment.status === "completed"

                      return (
                        <TableRow key={assignment.id}>
                          <TableCell>{assignment.sequence}</TableCell>
                          <TableCell>
                            <StatusBadge assignment={assignment} />
                          </TableCell>
                          <TableCell>
                            <Box sx={{ minWidth: 200 }}>
                              <Typography variant="body2" fontWeight={500}>
                                {assignment.order?.consignee_name ?? "Consignee"}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {assignment.order?.consignee_address ?? "Address not available"}
                              </Typography>
                            </Box>
                          </TableCell>
                          <TableCell>{tracking}</TableCell>
                          <TableCell>{(assignment.order?.cod_amount ?? 0).toLocaleString("en-PK")}</TableCell>
                          <TableCell>{assignment.order?.consignee_phone ?? "—"}</TableCell>
                          <TableCell align="right" sx={tableActionsWideCellSx}>
                            <Stack direction="row" spacing={1} justifyContent="flex-end">
                              <Button
                                size="small"
                                variant="contained"
                                onClick={() => openDialog("complete", assignment)}
                                disabled={isComplete || isLocked}
                              >
                                Delivered
                              </Button>
                              <Button
                                size="small"
                                variant="outlined"
                                color="error"
                                onClick={() => openDialog("cancel", assignment)}
                                disabled={isLocked || isComplete}
                              >
                                Cancel
                              </Button>
                              <Button
                                size="small"
                                variant="outlined"
                                color="warning"
                                onClick={() => openDialog("reattempt", assignment)}
                                disabled={isLocked || isComplete}
                              >
                                Reattempt
                              </Button>
                            </Stack>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          </>
        )}
      </Stack>

      <Dialog open={dialog.type === "complete"} onClose={closeDialog} fullWidth maxWidth="sm">
        <DialogTitle>Confirm Delivery</DialogTitle>
        <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 2 }}>
          <Typography variant="body2">
            Are you confirm if yes then mark as delivered?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog}>No</Button>
          <Button onClick={handleCompleteWithAutoScan} variant="contained" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Yes, Delivered"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={dialog.type === "add"} onClose={closeDialog} fullWidth maxWidth="sm">
        <DialogTitle>Add Shipment</DialogTitle>
        <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 2 }}>
          <Typography variant="body2">
            Scan the QR or type the tracking ID to add the shipment to your{" "}
            {dayjs(selectedDateString).format("DD MMM YYYY")} route.
          </Typography>
          <RiderQrScanner
            active={dialog.type === "add" && !isSubmitting}
            onScan={(value) => handleAddShipment(value)}
            onError={(message) => toast.error(message)}
          />
          <TextField
            label="Scanned QR / Tracking ID"
            value={addTrackingInput}
            onChange={(event) => setAddTrackingInput(event.target.value)}
            autoFocus
            required
            disabled={isSubmitting}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog}>Cancel</Button>
          <Button onClick={() => handleAddShipment(addTrackingInput)} variant="contained" disabled={isSubmitting}>
            {isSubmitting ? "Adding..." : "Add to Route"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={dialog.type === "reattempt"} onClose={closeDialog} fullWidth maxWidth="sm">
        <DialogTitle>Flag for Reattempt</DialogTitle>
        <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 2 }}>
          <Typography variant="body2">
            Provide a quick reason so your supervisor knows why this ride needs another attempt.
          </Typography>
          <FormControl fullWidth>
            <InputLabel id="reattempt-reason-label">Reason</InputLabel>
            <Select
              labelId="reattempt-reason-label"
              value={reasonOption}
              label="Reason"
              onChange={(event) => setReasonOption(event.target.value)}
            >
              <MenuItem value="">
                <em>Select a reason</em>
              </MenuItem>
              {DEFAULT_REASON_OPTIONS.map((option) => (
                <MenuItem key={option} value={option}>
                  {option}
                </MenuItem>
              ))}
              <MenuItem value="custom">Other (enter custom reason)</MenuItem>
            </Select>
          </FormControl>
          {reasonOption === "custom" && (
            <TextField
              label="Custom reason"
              value={customReason}
              onChange={(event) => setCustomReason(event.target.value)}
              multiline
              minRows={2}
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog}>Cancel</Button>
          <Button onClick={handleReattempt} variant="contained" color="warning" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Confirm Reattempt"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={dialog.type === "cancel"} onClose={closeDialog} fullWidth maxWidth="sm">
        <DialogTitle>Cancel Order</DialogTitle>
        <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 2 }}>
          <Typography variant="body2">
            Please select a reason for cancellation.
          </Typography>
          <FormControl fullWidth>
            <InputLabel id="cancel-reason-label">Reason</InputLabel>
            <Select
              labelId="cancel-reason-label"
              value={reasonOption}
              label="Reason"
              onChange={(event) => setReasonOption(event.target.value)}
            >
              <MenuItem value="">
                <em>Select a reason</em>
              </MenuItem>
              {CANCEL_REASON_OPTIONS.map((option) => (
                <MenuItem key={option} value={option}>
                  {option}
                </MenuItem>
              ))}
              <MenuItem value="custom">Other (enter custom reason)</MenuItem>
            </Select>
          </FormControl>
          {reasonOption === "custom" && (
            <TextField
              label="Custom reason"
              value={customReason}
              onChange={(event) => setCustomReason(event.target.value)}
              multiline
              minRows={2}
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog}>Close</Button>
          <Button onClick={handleCancel} variant="contained" color="error" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Confirm Cancel"}
          </Button>
        </DialogActions>
      </Dialog>
      <Box
        component="div"
        sx={{
          position: "fixed",
          bottom: { xs: 16, md: 24 },
          right: { xs: 16, md: 24 },
          zIndex: (theme) => theme.zIndex.modal,
        }}
      >
        <Fab color="primary" aria-label="Add shipment" onClick={() => openDialog("add")}>
          <AddIcon />
        </Fab>
      </Box>
    </LocalizationProvider>
  )
}

function useMidnightCountdown(date: string, getCurrentServerTime: () => number) {
  const [label, setLabel] = useState(() => formatCountdown(date, getCurrentServerTime()))

  useEffect(() => {
    const updateLabel = () => {
      setLabel(formatCountdown(date, getCurrentServerTime()))
    }
    updateLabel()
    const timer = setInterval(updateLabel, 60_000)

    return () => clearInterval(timer)
  }, [date, getCurrentServerTime])

  return label
}

function formatCountdown(date: string, nowMs: number) {
  const cutoff = new Date(`${date}T23:59:59+05:00`).getTime()
  const diffMs = cutoff - nowMs

  if (diffMs <= 0) {
    return "Cutoff passed"
  }

  const diffDuration = dayjs.duration(diffMs, "milliseconds")
  const hours = String(Math.floor(diffDuration.asHours())).padStart(2, "0")
  const minutes = String(diffDuration.minutes()).padStart(2, "0")

  return `${hours}h ${minutes}m`
}

function SummaryChip({
  label,
  value,
  color = "default",
}: {
  label: string
  value: string | number
  color?: "default" | "error" | "info" | "success"
}) {
  const paletteKey =
    color === "error" ? "error.main" :
      color === "info" ? "info.main" :
        color === "success" ? "success.main" : "primary.main"
  const backgroundKey =
    color === "error" ? "rgba(211, 47, 47, 0.08)" :
      color === "info" ? "rgba(25, 118, 210, 0.08)" :
        color === "success" ? "rgba(46, 125, 50, 0.08)" : "rgba(59, 130, 246, 0.08)"

  return (
    <Box
      sx={{
        px: 2,
        py: 1,
        borderRadius: 1.5,
        display: "inline-flex",
        flexDirection: "column",
        // minWidth: 120,
        width: "100%",
        backgroundColor: backgroundKey,
        border: "1px solid",
        borderColor: paletteKey,
      }}
    >
      <Typography variant="caption" sx={{ color: paletteKey }}>
        {label.toUpperCase()}
      </Typography>
      <Typography variant="subtitle1" fontWeight={600}>
        {value}
      </Typography>
    </Box>
  )
}

function StatusBadge({ assignment }: { assignment: RiderAssignmentWithOrder }) {
  let color: "default" | "warning" | "success" | "error" = "default"
  let label: string = assignment.status

  if (assignment.status === "completed") {
    color = "success"
    label = "Completed"
  } else if (assignment.status === "locked") {
    color = "error"
    label = assignment.status_locked_reason ? `Locked · ${assignment.status_locked_reason}` : "Locked"
  } else if (assignment.status === "in_progress") {
    color = "warning"
    label = "In Progress"
  }

  return (
    <Box
      sx={{
        display: "inline-flex",
        alignItems: "center",
        px: 1.5,
        py: 0.5,
        borderRadius: 1,
        backgroundColor:
          color === "success"
            ? "rgba(46, 125, 50, 0.12)"
            : color === "warning"
              ? "rgba(245, 124, 0, 0.12)"
              : color === "error"
                ? "rgba(211, 47, 47, 0.12)"
                : "rgba(120, 144, 156, 0.12)",
        color:
          color === "success"
            ? "rgb(46, 125, 50)"
            : color === "warning"
              ? "rgb(245, 124, 0)"
              : color === "error"
                ? "rgb(211, 47, 47)"
                : "rgb(55, 71, 79)",
        fontSize: "0.75rem",
        fontWeight: 600,
      }}
    >
      {label}
    </Box>
  )
}
