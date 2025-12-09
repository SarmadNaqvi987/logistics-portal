import { redirect } from "next/navigation"

import {
  Box,
  Chip,
  Container,
  Grid,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material"
import Link from "next/link"
import dayjs from "dayjs"

import { getServerUser } from "@/lib/server-auth"
import { formatDate } from "@/lib/utils"
import AssignmentStatusSelector from "@/components/rider-performance/assignment-status-selector"

type AssignmentRecord = {
  id: string
  scheduled_date: string
  sequence: number
  status: string
  status_locked_reason?: string | null
  order?: {
    tracking_id?: string | null
    tracking_number?: string | null
    consignee_name?: string | null
    cod_amount?: number | null
  } | null
}

export default async function RiderPerformancePage({
  params,
}: {
  params: Promise<{ riderId: string }>
}) {
  const promParams = await params
  const { riderId } = promParams
  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user) {
    redirect("/login")
  }

  if (!["supervisor", "admin", "super_admin"].includes(user?.role)) {
    redirect("/dashboard")
  }

  const { data: rider, error: riderError } = await supabase
    .from("users")
    .select("id, name, email, role, active, created_at")
    .eq("id", riderId || "")
    .maybeSingle()

  if (riderError) {
    throw riderError
  }

  if (!rider || rider.role !== "rider") {
    redirect("/users")
  }

  const startDate = dayjs().subtract(30, "day").format("YYYY-MM-DD")

  const { data: assignmentsData, error: assignmentsError } = await supabase
    .from("rider_assignments")
    .select(
      `
        id,
        scheduled_date,
        sequence,
        status,
        status_locked_reason,
        order:orders!rider_assignments_order_id_fkey (
          id,
          tracking_id,
          tracking_number,
          consignee_name,
          cod_amount
        )
      `,
    )
    .eq("rider_id", riderId)
    .gte("scheduled_date", startDate)
    .order("scheduled_date", { ascending: false })
    .limit(25)

  if (assignmentsError) {
    throw assignmentsError
  }

  const assignments = (assignmentsData ?? []) as AssignmentRecord[]

  const summary = assignments.reduce(
    (acc, assignment) => {
      acc.total += 1
      if (assignment.status === "completed") acc.completed += 1
      if (assignment.status === "locked") acc.locked += 1
      if (assignment.status === "in_progress" || assignment.status === "queued") {
        acc.inProgress += 1
      }

      const codValue = assignment.order?.cod_amount ?? 0
      acc.codTotal += codValue
      return acc
    },
    { total: 0, completed: 0, locked: 0, inProgress: 0, codTotal: 0 },
  )
  if (!rider) {
    return <div>Rider not found</div>
  }
  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Stack spacing={4}>
        <Paper sx={{ p: 4 }}>
          <Stack spacing={1} mb={2}>
            <Typography variant="overline" color="text.secondary">
              Rider Performance
            </Typography>
            <Typography variant="h4">{rider.name}</Typography>
            <Typography variant="body2" color="text.secondary">
              {rider.email}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
            <Chip
              label={rider.active ? "Active" : "Inactive"}
              color={rider.active ? "success" : "error"}
              size="small"
            />
            <Chip label={`Created ${formatDate(rider.created_at)}`} size="small" variant="outlined" />
            <Link href="/users" className="text-sm font-medium text-blue-600">
              Back to users
            </Link>
          </Stack>
        </Paper>

        <Grid container spacing={2}>
          {[
            { label: "Assignments (30d)", value: summary.total },
            { label: "Completed", value: summary.completed },
            { label: "In Progress / Queued", value: summary.inProgress },
            { label: "Locked", value: summary.locked },
            { label: "COD Total", value: `PKR ${summary.codTotal.toLocaleString("en-PK")}` },
          ].map((item) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={item.label}>
              <Paper sx={{ p: 3 }}>
                <Typography variant="subtitle2" color="text.secondary">
                  {item.label}
                </Typography>
                <Typography variant="h5" fontWeight={600}>
                  {item.value}
                </Typography>
              </Paper>
            </Grid>
          ))}
        </Grid>

        <Paper>
          <Box sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Recent Activity
            </Typography>
            {assignments.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No assignments in the past 30 days.
              </Typography>
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Date</TableCell>
                      <TableCell>Sequence</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Tracking</TableCell>
                      <TableCell>Consignee</TableCell>
                      <TableCell>COD (PKR)</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {assignments.map((assignment) => {
                      const tracking = assignment.order?.tracking_id ?? assignment.order?.tracking_number ?? "—"
                      return (
                        <TableRow key={assignment.id}>
                          <TableCell>
                            {dayjs(assignment.scheduled_date).format("DD MMM YYYY")}
                          </TableCell>
                          <TableCell>{assignment.sequence}</TableCell>
                          <TableCell>
                            <AssignmentStatusSelector assignmentId={assignment.id} currentStatus={assignment.status} />
                          </TableCell>
                          <TableCell>{tracking}</TableCell>
                          <TableCell>{assignment.order?.consignee_name ?? "—"}</TableCell>
                          <TableCell>
                            {(assignment.order?.cod_amount ?? 0).toLocaleString("en-PK")}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Box>
        </Paper>
      </Stack>
    </Container>
  )
}
