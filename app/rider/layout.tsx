import type { ReactNode } from "react"

import { Box, Container } from "@mui/material"

import { ensureRiderUserRecord } from "@/lib/riders-server"

export const metadata = {
  title: "Rider Portal • AJN Logistics",
}

export default async function RiderLayout({ children }: { children: ReactNode }) {
  await ensureRiderUserRecord()

  return (
    <Box
      component="main"
      sx={{
        minHeight: "100vh",
        display: "flex",
        alignItems: { xs: "flex-start", md: "center" },
        justifyContent: "center",
        py: { xs: 2, md: 8 },
      }}
    >
      <Container maxWidth="md" sx={{ display: "flex", justifyContent: "center" }}>
        {children}
      </Container>
    </Box>
  )
}
