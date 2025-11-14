export type ActivityTimelinePoint = {
  date: string
  label: string
  total: number
  completed: number
  cancelled: number
  reattempt: number
}

export type SupervisorDashboardData = {
  topPerformer?: {
    riderId: string
    name: string
    averageDeliverySeconds: number
    completedAssignments: number
  }
  topCancelledRider?: {
    riderId: string
    name: string
    cancelledCount: number
  }
  topReattemptRider?: {
    riderId: string
    name: string
    reattemptCount: number
  }
  activityTimeline: ActivityTimelinePoint[]
}
