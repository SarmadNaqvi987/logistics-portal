import { redirect } from "next/navigation"
import { Box, Stack, Typography } from "@mui/material"

import { SupervisorReviewList } from "@/components/rider/supervisor-review-list"
import { getServerUser } from "@/lib/server-auth"
import { fetchRiderProfiles } from "@/lib/riders-server"

const APPROVER_ROLES = new Set(["supervisor", "admin", "super_admin"])

export default async function RiderApprovalsPage() {
  const { user } = await getServerUser()

  if (!user) {
    redirect("/login")
  }

  if (!APPROVER_ROLES.has(user.role)) {
    redirect("/dashboard")
  }

  const profiles = await fetchRiderProfiles()

  return (
    <Stack spacing={3}>
      <Box>
        <Typography component="h1" variant="h4" fontWeight={600}>
          Rider Onboarding Approvals
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Review rider onboarding submissions, approve qualified riders, or request additional information.
        </Typography>
      </Box>

      <SupervisorReviewList profiles={profiles} />
    </Stack>
  )
}
