import { redirect } from "next/navigation"
import { Stack, Typography } from "@mui/material"

import { PrinterManifestView } from "@/components/printer/manifest-view"
import { fetchApprovedRiders } from "@/lib/riders-server"
import { getServerUser } from "@/lib/server-auth"

const PRINTER_ROLES = new Set(["printer", "supervisor", "admin", "super_admin"])

export default async function PrinterDashboardPage() {
  const { user } = await getServerUser()

  if (!user) {
    redirect("/login")
  }

  if (!PRINTER_ROLES.has(user.role)) {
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
      <PrinterManifestView riders={formattedRiders} defaultDate={new Date().toISOString().slice(0, 10)} />
    </Stack>
  )
}
