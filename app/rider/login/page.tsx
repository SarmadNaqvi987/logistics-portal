// File: app/rider/login/page.tsx
"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Button, Paper, Stack, Typography } from "@mui/material"
import { Google as GoogleIcon } from "@mui/icons-material"
import { Toaster, toast } from "react-hot-toast"

import { supabase } from "@/lib/supabase"

export default function RiderLoginPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const redirectTo = useMemo(() => {
    const origin =
      typeof window === "undefined"
        ? process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXT_PUBLIC_SITE_URL
        : window.location.origin
    if (!origin) {
      return undefined
    }

    const url = new URL("/api/auth/callback", origin)
    url.searchParams.set("next", "/rider/onboarding")
    return url.toString()
  }, [])

  const handleGoogleSignIn = async () => {
    setLoading(true)
    try {
      console.log("Starting Google sign-in, redirectTo:", redirectTo,)
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectTo!,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent'
          }
        }
      })
      if (error) {
        console.error("Google sign-in failed:", error)
        toast.error("Unable to start Google sign-in. Try again.")
        setLoading(false)
        return
      }
      console.log("Google sign-in data:", data)
      // if (data?.url) {
      //   // Redirect user to Google
      //   window.location.assign(data.url)
      // } else {
      //   toast.error("Unable to initiate Google login.")
      //   setLoading(false)
      // }
      toast.success("Redirecting to Google…")
    } catch (err) {
      console.error("Google OAuth error:", err)
      toast.error("Unexpected error starting Google sign-in.")
      setLoading(false)
    }
  }

  const handleBackToPortal = () => {
    router.push("/login")
  }

  return (
    <Paper elevation={4} sx={{ maxWidth: 420, width: "100%", p: 5 }}>
      <Stack spacing={4} alignItems="center">
        <Toaster position="top-center" />
        <Stack spacing={1} alignItems="center">
          <Typography component="h1" variant="h4" fontWeight={600}>
            Rider Access
          </Typography>
          <Typography variant="body2" color="text.secondary" align="center">
            Sign in with Google to access the rider onboarding and daily assignments.
          </Typography>
        </Stack>

        <Button
          fullWidth
          size="large"
          variant="contained"
          color="primary"
          startIcon={<GoogleIcon />}
          onClick={handleGoogleSignIn}
          disabled={loading}
        >
          {loading ? "Connecting…" : "Continue with Google"}
        </Button>

        <Button variant="text" color="inherit" onClick={handleBackToPortal}>
          Back to admin portal
        </Button>
      </Stack>
    </Paper>
  )
}
