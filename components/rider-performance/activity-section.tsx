"use client"

import { useMemo } from "react"
import dayjs from "dayjs"
import {
  Box,
  Button,
  Chip,
  Divider,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  Paper,
} from "@mui/material"

type AssignmentRecord = {
  id: string
  scheduled_date: string
  sequence: number
  status: string
  status_locked_reason?: string | null
  order?: {
    status?: string | null
    tracking_id?: string | null
    tracking_number?: string | null
    consignee_name?: string | null
    cod_amount?: number | null
  } | null
}

type ActivitySectionProps = {
  assignments: AssignmentRecord[]
  startDateValue: string
  endDateValue: string
  selectedDay: string | null
  riderId: string
}

type DayGroup = {
  date: string
  delivered: number
  reattempt: number
  cancelled: number
  total: number
}

export default function ActivitySection({
  assignments,
  startDateValue,
  endDateValue,
  selectedDay,
  riderId,
}: ActivitySectionProps) {
  const grouped = useMemo(() => {
    const map = new Map<string, DayGroup>()

    assignments.forEach((assignment) => {
      const key = dayjs(assignment.scheduled_date).format("YYYY-MM-DD")
      const group =
        map.get(key) ??
        {
          date: key,
          delivered: 0,
          reattempt: 0,
          cancelled: 0,
          total: 0,
        }

      const normalizedOrderStatus = (assignment.order?.status ?? "").toLowerCase()
      const isDelivered = assignment.status === "completed" || normalizedOrderStatus.includes("delivered")
      const isCancelled =
        normalizedOrderStatus.includes("cancel") || normalizedOrderStatus.includes("return") || assignment.status === "cancelled"
      const isReattempt =
        normalizedOrderStatus.includes("reattempt") ||
        normalizedOrderStatus.includes("re attempt") ||
        assignment.status === "locked"

      if (isDelivered) group.delivered += 1
      else if (isCancelled) group.cancelled += 1
      else if (isReattempt) group.reattempt += 1

      group.total += 1
      map.set(key, group)
    })

    return Array.from(map.values()).sort((a, b) => (a.date < b.date ? 1 : -1))
  }, [assignments])

  const topGroups = grouped.slice(0, 10)
  const detailAssignments = selectedDay
    ? assignments.filter((assignment) => dayjs(assignment.scheduled_date).isSame(selectedDay, "day"))
    : []

  const buildDayLink = (day: string) => {
    const params = new URLSearchParams()
    params.set("startDate", startDateValue)
    params.set("endDate", endDateValue)
    params.set("day", day)
    return `/rider-performance/${riderId}?${params.toString()}`
  }

  const handleDownload = () => {
    const exportAssignments = selectedDay ? detailAssignments : assignments
    if (exportAssignments.length === 0) return

    const header = ["Date", "Sequence", "Status", "Tracking", "Consignee", "COD"].join(",")
    const rows = exportAssignments.map((assignment) => {
      const tracking = assignment.order?.tracking_id ?? assignment.order?.tracking_number ?? ""
      const consignee = assignment.order?.consignee_name ?? ""
      const cod = assignment.order?.cod_amount ?? 0
      const date = dayjs(assignment.scheduled_date).format("YYYY-MM-DD")
      const status =
        assignment.order?.status ??
        (assignment.status_locked_reason ? `${assignment.status} (${assignment.status_locked_reason})` : assignment.status)

      return [
        date,
        assignment.sequence,
        `"${status}"`,
        `"${tracking}"`,
        `"${consignee.replace(/"/g, '""')}"`,
        cod,
      ].join(",")
    })

    const csv = [header, ...rows].join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = selectedDay ? `rider-activity-${selectedDay}.csv` : "rider-activity.csv"
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ xs: "flex-start", sm: "center" }}>
        <Typography variant="subtitle1" fontWeight={600}>
          Daily Summary
        </Typography>
        <Button variant="outlined" size="small" onClick={handleDownload} disabled={assignments.length === 0}>
          Download Excel
        </Button>
      </Stack>

      {topGroups.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No assignments found in the selected date range.
        </Typography>
      ) : (
        <Paper variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Delivered</TableCell>
                <TableCell>Reattempt</TableCell>
                <TableCell>Cancelled</TableCell>
                <TableCell>Total</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {topGroups.map((group) => (
                <TableRow key={group.date} hover>
                  <TableCell>{dayjs(group.date).format("DD MMM YYYY")}</TableCell>
                  <TableCell>{group.delivered}</TableCell>
                  <TableCell>{group.reattempt}</TableCell>
                  <TableCell>{group.cancelled}</TableCell>
                  <TableCell>{group.total}</TableCell>
                  <TableCell align="right">
                    <Button size="small" variant="text" href={buildDayLink(group.date)}>
                      View day
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {grouped.length > 10 && (
            <Typography variant="caption" color="text.secondary" sx={{ px: 2, py: 1, display: "block" }}>
              Showing latest 10 days. Narrow the date range to see other days.
            </Typography>
          )}
        </Paper>
      )}

      <Divider />

      {selectedDay ? (
        <Stack spacing={2}>
          <Typography variant="subtitle1" fontWeight={600}>
            Shipments for {dayjs(selectedDay).format("DD MMM YYYY")}
          </Typography>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Sequence</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Tracking</TableCell>
                  <TableCell>Consignee</TableCell>
                  <TableCell>COD (PKR)</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {detailAssignments.map((assignment) => {
                  const tracking = assignment.order?.tracking_id ?? assignment.order?.tracking_number ?? "—"
                  const isToday = dayjs(assignment.scheduled_date).isSame(dayjs(), "day")
                  const normalizedOrderStatus = (assignment.order?.status ?? "").toLowerCase()

                  let chipColor: "default" | "success" | "error" | "warning" = "default"
                  if (!isToday) {
                    if (assignment.status === "completed" || normalizedOrderStatus.includes("delivered")) {
                      chipColor = "success"
                    } else if (normalizedOrderStatus.includes("cancel") || normalizedOrderStatus.includes("return")) {
                      chipColor = "error"
                    } else if (
                      normalizedOrderStatus.includes("reattempt") ||
                      normalizedOrderStatus.includes("re attempt") ||
                      assignment.status === "locked"
                    ) {
                      chipColor = "warning"
                    }
                  }

                  const statusLabel =
                    assignment.order?.status ??
                    (assignment.status_locked_reason ? `${assignment.status} · ${assignment.status_locked_reason}` : assignment.status)

                  return (
                    <TableRow key={assignment.id}>
                      <TableCell>{assignment.sequence}</TableCell>
                      <TableCell>
                        <Chip label={statusLabel} color={chipColor} size="small" />
                      </TableCell>
                      <TableCell>{tracking}</TableCell>
                      <TableCell>{assignment.order?.consignee_name ?? "—"}</TableCell>
                      <TableCell>{(assignment.order?.cod_amount ?? 0).toLocaleString("en-PK")}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TableContainer>
          {detailAssignments.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              No shipments found for this day.
            </Typography>
          )}
        </Stack>
      ) : (
        <Typography variant="body2" color="text.secondary">
          Select a day to view all shipments for that date.
        </Typography>
      )}
    </Stack>
  )
}
