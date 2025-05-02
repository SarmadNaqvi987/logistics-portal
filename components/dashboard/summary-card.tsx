import { Card, CardContent, Typography, Box } from "@mui/material"
import type { ReactNode } from "react"

interface SummaryCardProps {
  title: string
  value: string | number
  icon: ReactNode
  color: string
}

export default function SummaryCard({ title, value, icon, color }: SummaryCardProps) {
  return (
    <Card sx={{ height: "100%" }}>
      <CardContent>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Box>
            <Typography variant="subtitle2" color="text.secondary">
              {title}
            </Typography>
            <Typography variant="h4" component="div" sx={{ mt: 1 }}>
              {value}
            </Typography>
          </Box>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: `${color}20`,
              borderRadius: "50%",
              width: 48,
              height: 48,
              color: color,
            }}
          >
            {icon}
          </Box>
        </Box>
      </CardContent>
    </Card>
  )
}
