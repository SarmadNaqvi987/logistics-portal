"use client"

import { useRouter } from "next/navigation"
import { Button, Paper, Stack, Typography, Alert } from "@mui/material"
import { ErrorOutline as ErrorIcon } from "@mui/icons-material"

export default function AuthCodeErrorPage() {
  const router = useRouter()

  return (
    <div style={{ 
      minHeight: '100vh', 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center',
      padding: '20px',
      backgroundColor: '#f5f5f5'
    }}>
      <Paper elevation={4} sx={{ maxWidth: 500, width: "100%", p: 4 }}>
        <Stack spacing={3} alignItems="center">
          <ErrorIcon color="error" sx={{ fontSize: 48 }} />
          
          <Stack spacing={1} alignItems="center">
            <Typography component="h1" variant="h5" fontWeight={600}>
              Authentication Error
            </Typography>
            <Typography variant="body2" color="text.secondary" align="center">
              There was a problem completing your sign-in process.
            </Typography>
          </Stack>

          <Alert severity="error" sx={{ width: '100%' }}>
            <Typography variant="body2">
              The authentication code was invalid or expired. This can happen if you took too long to complete the sign-in process or if there was a network issue.
            </Typography>
          </Alert>

          <Stack spacing={2} width="100%">
            <Button
              fullWidth
              size="large"
              variant="contained"
              color="primary"
              onClick={() => router.push('/rider/login')}
            >
              Try Rider Login Again
            </Button>
            
            <Button
              fullWidth
              size="large"
              variant="outlined"
              onClick={() => router.push('/login')}
            >
              Go to Admin Login
            </Button>
          </Stack>
        </Stack>
      </Paper>
    </div>
  )
}