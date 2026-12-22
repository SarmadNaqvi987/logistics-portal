"use client"

import { useMemo, useState, useTransition } from "react"
import dayjs, { type Dayjs } from "dayjs"
import {
  Box,
  Button,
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
  Typography,
} from "@mui/material"
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs"
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider"
import { DatePicker } from "@mui/x-date-pickers/DatePicker"
import { toast } from "react-hot-toast"
import { tableActionsCellSx, tableActionsHeaderSx, tableScrollContainerSx } from "@/lib/table-actions"

import type { RiderManifestRecord } from "@/types"
import { getRiderManifest, removeAssignmentFromManifest } from "@/app/app/actions/printer"
import { generateRouteSheetPdf } from "@/lib/utils"

type RiderOption = {
  rider_id: string
  rider_name: string
  contact: string | null
  email: string | null
}

type PrinterManifestViewProps = {
  riders: RiderOption[]
  defaultDate?: string
  printedBy?: string
  userRole?: string | null
}

type ManifestState = {
  riderName: string
  scheduledDate: string
  assignments: RiderManifestRecord[]
}

const initialManifestState: ManifestState = {
  riderName: "",
  scheduledDate: "",
  assignments: [],
}

export function PrinterManifestView({ riders, defaultDate, printedBy, userRole }: PrinterManifestViewProps) {
  const [selectedRiderId, setSelectedRiderId] = useState<string>(riders[0]?.rider_id ?? "")
  const [selectedDate, setSelectedDate] = useState<Dayjs | null>(
    defaultDate ? dayjs(defaultDate) : dayjs().startOf("day"),
  )
  const [manifest, setManifest] = useState<ManifestState>(initialManifestState)
  const [isPending, startTransition] = useTransition()
  const [removingId, setRemovingId] = useState<string | null>(null)

  const totalCodAmount = useMemo(
    () => manifest.assignments.reduce((sum, assignment) => sum + (assignment.cod_amount ?? 0), 0),
    [manifest.assignments],
  )

  const handleLoadManifest = () => {
    if (!selectedRiderId || !selectedDate) {
      toast.error("Select a rider and date first.")
      return
    }

    startTransition(async () => {
      try {
        const scheduledDate = selectedDate.startOf("day").format("YYYY-MM-DD")
        const nextManifest = await getRiderManifest({
          riderId: selectedRiderId,
          scheduledDate,
        })

        if (nextManifest.assignments.length === 0) {
          toast("No assignments found for that rider and date.", { icon: "ℹ️" })
        }

        setManifest(nextManifest)
      } catch (error) {
        console.error("Failed to load manifest:", error)
        toast.error(error instanceof Error ? error.message : "Unable to load rider manifest.")
        setManifest(initialManifestState)
      }
    })
  }

  const handleRemoveAssignment = (assignmentId: string) => {
    if (!selectedDate) return
    startTransition(async () => {
      try {
        setRemovingId(assignmentId)
        await removeAssignmentFromManifest(assignmentId)
        setManifest((prev) => ({
          ...prev,
          assignments: prev.assignments.filter((item) => item.assignment_id !== assignmentId),
        }))
        toast.success("Shipment removed from today’s manifest.")
      } catch (error: any) {
        console.error("Failed to remove assignment:", error)
        toast.error(error?.message || "Unable to remove shipment.")
      } finally {
        setRemovingId(null)
      }
    })
  }

  const handleDownloadPdf = async () => {
    if (manifest.assignments.length === 0) {
      toast.error("Load assignments before downloading.")
      return
    }

    try {
      const blob = await generateRouteSheetPdf(manifest.assignments, {
        riderName: manifest.riderName,
        scheduledDate: manifest.scheduledDate,
        totalCodAmount,
        printedBy,
      })

      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = `Courier_Route_Sheet_${manifest.riderName.replace(/\s+/g, "_")}_${manifest.scheduledDate}.pdf`
      anchor.click()
      URL.revokeObjectURL(url)
      toast.success("Manifest downloaded.")
    } catch (error) {
      console.error("Failed to generate manifest PDF:", error)
      toast.error("Unable to generate manifest PDF.")
    }
  }

  const selectedRider = riders.find((option) => option.rider_id === selectedRiderId)
  const isToday = selectedDate ? selectedDate.isSame(dayjs(), "day") : false
  const canRemoveToday = userRole === "supervisor" && isToday

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <Paper sx={{ p: 4 }}>
        <Stack spacing={3}>
          <Box>
            <Typography component="h1" variant="h5" fontWeight={600}>
              Rider Delivery Manifest
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Choose a rider and delivery date to generate a printable manifest. Each PDF renders two records per row
              on an A4 sheet.
            </Typography>
          </Box>

          <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
            <FormControl sx={{ minWidth: 240 }}>
              <InputLabel id="printer-rider-select-label">Rider</InputLabel>
              <Select
                labelId="printer-rider-select-label"
                label="Rider"
                value={selectedRiderId}
                onChange={(event) => setSelectedRiderId(event.target.value)}
                disabled={riders.length === 0}
              >
                {riders.map((option) => (
                  <MenuItem key={option.rider_id} value={option.rider_id}>
                    {option.rider_name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <DatePicker
              label="Delivery Date"
              value={selectedDate}
              onChange={(value) => setSelectedDate(value)}
              slotProps={{ textField: { fullWidth: true } }}
            />

            <Button
              variant="contained"
              color="primary"
              onClick={handleLoadManifest}
              disabled={isPending || riders.length === 0}
              sx={{ minWidth: 160 }}
            >
              {isPending ? "Loading..." : "Load Assignments"}
            </Button>

            <Button
              variant="outlined"
              color="secondary"
              onClick={handleDownloadPdf}
              disabled={manifest.assignments.length === 0}
              sx={{ minWidth: 160 }}
            >
              Download PDF
            </Button>
          </Stack>

          {riders.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No approved riders available yet. Approve a rider profile before printing manifests.
            </Typography>
          ) : (
            selectedRider && (
              <Box>
                <Typography variant="subtitle1" fontWeight={600}>
                  Rider Details
                </Typography>
                <Typography variant="body2">
                  {selectedRider.rider_name}
                  {selectedRider.contact ? ` • ${selectedRider.contact}` : ""}
                  {selectedRider.email ? ` • ${selectedRider.email}` : ""}
                </Typography>
              </Box>
            ))}

          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <SummaryStat label="Total Assignments" value={manifest.assignments.length} />
            <SummaryStat label="Total COD Amount" value={`PKR ${totalCodAmount.toLocaleString("en-PK")}`} />
          </Stack>

          <TableContainer component={Paper} variant="outlined" sx={tableScrollContainerSx}>
            <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>#</TableCell>
                      <TableCell>Consignee Name</TableCell>
                      <TableCell>Address</TableCell>
                      <TableCell>Tracking ID</TableCell>
                      <TableCell align="right">COD Amount</TableCell>
                      <TableCell>Phone</TableCell>
                      {canRemoveToday && <TableCell align="right" sx={tableActionsHeaderSx}>Actions</TableCell>}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {manifest.assignments.length === 0 ? (
                      <TableRow>
                    <TableCell colSpan={6} align="center">
                      {isPending ? "Loading assignments…" : "No assignments loaded yet."}
                    </TableCell>
                  </TableRow>
                ) : (
                  manifest.assignments.map((assignment, index) => (
                    <TableRow key={assignment.assignment_id}>
                      <TableCell>{assignment.sequence || index + 1}</TableCell>
                      <TableCell>{assignment.consignee_name}</TableCell>
                      <TableCell>{assignment.consignee_address}</TableCell>
                      <TableCell>{assignment.tracking_id ?? assignment.tracking_number ?? "—"}</TableCell>
                      <TableCell align="right">
                        {assignment.cod_amount ? assignment.cod_amount.toLocaleString("en-PK") : "0"}
                      </TableCell>
                      <TableCell>{assignment.consignee_phone}</TableCell>
                      {canRemoveToday && (
                        <TableCell align="right" sx={tableActionsCellSx}>
                          <Button
                            size="small"
                            color="error"
                            onClick={() => handleRemoveAssignment(assignment.assignment_id)}
                            disabled={removingId === assignment.assignment_id}
                          >
                            {removingId === assignment.assignment_id ? "Removing..." : "Remove"}
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Stack>
      </Paper>
    </LocalizationProvider>
  )
}

function SummaryStat({ label, value }: { label: string; value: string | number }) {
  return (
    <Paper variant="outlined" sx={{ p: 2, flex: 1, minWidth: 180 }}>
      <Typography variant="caption" color="text.secondary">
        {label.toUpperCase()}
      </Typography>
      <Typography variant="h6" fontWeight={600}>
        {value}
      </Typography>
    </Paper>
  )
}
