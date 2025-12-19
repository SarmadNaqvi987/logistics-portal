import { redirect } from "next/navigation"
import dayjs from "dayjs"
import utc from "dayjs/plugin/utc"

dayjs.extend(utc)

import { ensureRiderUserRecord, fetchRiderAssignmentsForDate, fetchRiderProfile } from "@/lib/riders-server"
import { RiderDashboard } from "@/components/rider/rider-dashboard"

type RiderPageProps = {
  searchParams: Record<string, string | undefined>
}

export default async function RiderHomePage({ searchParams }: RiderPageProps) {
  const { user, sessionUserId } = await ensureRiderUserRecord()

  if (!sessionUserId) {
    redirect("/rider/login")
  }

  if (!user || user.role !== "rider") {
    redirect("/dashboard")
  }

  const profile = await fetchRiderProfile(sessionUserId)

  if (!profile || profile.status !== "Approved") {
    redirect("/rider/onboarding")
  }

  const pakistanToday = dayjs().utcOffset(300).format("YYYY-MM-DD")
  const dateParam = searchParams?.date ?? pakistanToday
  const assignments = await fetchRiderAssignmentsForDate(user.id, dateParam)
  const serverTime = new Date().toISOString()

  return (
    <RiderDashboard
      riderName={profile.name}
      initialDate={dateParam}
      initialAssignments={assignments}
      initialServerTime={serverTime}
    />
  )
}
