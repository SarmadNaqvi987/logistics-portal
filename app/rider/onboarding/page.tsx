import { redirect } from "next/navigation"
import { Alert, Stack, Typography } from "@mui/material"

import { RiderOnboardingForm } from "@/components/rider/rider-onboarding-form"
import { ensureRiderUserRecord, fetchRiderProfile } from "@/lib/riders-server"

export default async function RiderOnboardingPage() {
  const { user, sessionUserId } = await ensureRiderUserRecord()

  if (!sessionUserId) {
    redirect("/rider/login")
  }

  if (user && user.role !== "rider") {
    redirect("/dashboard")
  }

  const profile = await fetchRiderProfile(sessionUserId)

  if (profile?.status === "Approved") {
    redirect("/rider")
  }

  const isPending = profile?.status === "Pending"
  const isRejected = profile?.status === "Rejected"

  return (
    <Stack spacing={3} alignItems="center" width="100%">
      <Typography component="h1" variant="h4" fontWeight={600} textAlign="center">
        Rider Onboarding
      </Typography>

      {isPending && (
        <Alert severity="info" sx={{ maxWidth: 720, width: "100%" }}>
          Your onboarding form has been submitted. A supervisor will review your details shortly.
        </Alert>
      )}

      {isRejected && (
        <Alert severity="warning" sx={{ maxWidth: 720, width: "100%" }}>
          <Stack spacing={0.5}>
            <Typography variant="body2" fontWeight={600}>
              Your previous submission was rejected. Please review the details and resubmit for approval.
            </Typography>
            {profile?.rejection_reason && (
              <Typography variant="body2" color="text.secondary">
                Supervisor note: {profile.rejection_reason}
              </Typography>
            )}
          </Stack>
        </Alert>
      )}

      <RiderOnboardingForm profile={profile ?? undefined} locked={isPending} />
    </Stack>
  )
}
