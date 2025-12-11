import { redirect } from "next/navigation"
import { Stack, Typography } from "@mui/material"

import { PrinterManifestView } from "@/components/printer/manifest-view"
import { fetchApprovedRiders } from "@/lib/riders-server"
import { getServerUser } from "@/lib/server-auth"

export default async function PrinterDashboardPage() {
  const authData = await getServerUser()
  const user = authData?.user ?? null

  if (!user) {
    redirect("/login")
  }

  if (!["printer", "supervisor"].includes(user.role)) {
    redirect("/dashboard")
  }

  const riders = await fetchApprovedRiders()

  const formattedRiders = riders.map((rider) => ({
    rider_id: rider.rider_id,
    rider_name: rider.rider_name,
    contact: rider.contact,
    email: rider.email,
  }))

  return (
    <Stack spacing={3}>
      <Typography component="h1" variant="h4" fontWeight={600}>
        Rider Manifest Printing
      </Typography>
      <PrinterManifestView
        riders={formattedRiders}
        defaultDate={new Date().toISOString().slice(0, 10)}
        printedBy={user.name}
        userRole={user.role}
      />
    </Stack>
  )
}
