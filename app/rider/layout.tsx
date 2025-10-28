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
        background: "linear-gradient(180deg, rgba(29, 78, 216, 0.08) 0%, rgba(15, 23, 42, 0.08) 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        py: 8,
      }}
    >
      <Container maxWidth="md" sx={{ display: "flex", justifyContent: "center" }}>
        {children}
      </Container>
    </Box>
  )
}
