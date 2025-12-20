import { redirect } from "next/navigation"

import {
  Box,
  Button,
  Chip,
  Container,
  Grid,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material"
import Link from "next/link"
import dayjs from "dayjs"

import { getServerUser } from "@/lib/server-auth"
import { formatDate } from "@/lib/utils"
import ActivitySection from "@/components/rider-performance/activity-section"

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

export default async function RiderPerformancePage({
  params,
  searchParams,
}: {
  params: Promise<{ riderId: string }>
  searchParams?: Promise<{ startDate?: string; endDate?: string; day?: string }>
}) {
  const promParams = await params
  const promSearchParams = (await searchParams) ?? {}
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

  const today = dayjs()
  const defaultStart = today.subtract(30, "day")

  const parsedStart = promSearchParams.startDate
    ? dayjs(promSearchParams.startDate, "YYYY-MM-DD", true)
    : null
  const parsedEnd = promSearchParams.endDate ? dayjs(promSearchParams.endDate, "YYYY-MM-DD", true) : null

  let startDate = parsedStart?.isValid() ? parsedStart : defaultStart
  let endDate = parsedEnd?.isValid() ? parsedEnd : today

  if (startDate.isAfter(endDate)) {
    const temp = startDate
    startDate = endDate
    endDate = temp
  }

  const startDateValue = startDate.format("YYYY-MM-DD")
  const endDateValue = endDate.format("YYYY-MM-DD")
  const dateRangeLabel = `${startDate.format("DD MMM YYYY")} - ${endDate.format("DD MMM YYYY")}`
  const selectedDay =
    promSearchParams.day && dayjs(promSearchParams.day, "YYYY-MM-DD", true).isValid()
      ? promSearchParams.day
      : null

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
          status,
          tracking_id,
          tracking_number,
          consignee_name,
          cod_amount
        )
      `,
    )
    .eq("rider_id", riderId)
    .gte("scheduled_date", startDateValue)
    .lte("scheduled_date", endDateValue)
    .order("scheduled_date", { ascending: false })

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
            { label: `Assignments (${dateRangeLabel})`, value: summary.total },
            { label: "Completed", value: summary.completed },
            { label: "In Progress / Queued", value: summary.inProgress },
            // { label: "Locked", value: summary.locked },
            { label: "COD Total", value: `PKR ${summary.codTotal.toLocaleString("en-PK")}` },
          ].map((item) => (
            <Grid size={{ xs: 12, sm: 6, md: 3 }} key={item.label}>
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
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={2}
              alignItems={{ xs: "flex-start", md: "center" }}
              justifyContent="space-between"
            >
              <Box>
                <Typography variant="h6" gutterBottom>
                  Recent Activity
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Showing assignments from {dateRangeLabel}.
                </Typography>
              </Box>
              <Box
                component="form"
                method="get"
                sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center" }}
              >
                <TextField
                  label="Start date"
                  name="startDate"
                  type="date"
                  size="small"
                  defaultValue={startDateValue}
                  InputLabelProps={{ shrink: true }}
                />
                <TextField
                  label="End date"
                  name="endDate"
                  type="date"
                  size="small"
                  defaultValue={endDateValue}
                  InputLabelProps={{ shrink: true }}
                />
                <Button type="submit" variant="contained" size="small">
                  Apply
                </Button>
                <Button
                  href={`/rider-performance/${riderId}`}
                  variant="text"
                  size="small"
                  color="secondary"
                >
                  Reset
                </Button>
              </Box>
            </Stack>
            <ActivitySection
              assignments={assignments}
              startDateValue={startDateValue}
              endDateValue={endDateValue}
              selectedDay={selectedDay}
              riderId={riderId}
              canEdit={true}
            />
          </Box>
        </Paper>
      </Stack>
    </Container>
  )
}
