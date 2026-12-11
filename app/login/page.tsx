"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Container, Box, Typography, TextField, Button, Paper, Alert } from "@mui/material"
import { serverSignIn } from "../app/actions/auth"
import toast,{Toaster} from 'react-hot-toast'
// import { useAuth } from "@/components/auth-provider"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  // const { signIn } = useAuth()
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const { data, error } = await serverSignIn(email, password)
      if (error || !data) {
        if (error) {
          toast.error(error.message)
        } else {
          toast.error("Unable to sign in. Please try again.")
        }
        return
      }

      const destination = data.redirectTo ?? "/dashboard"
      toast.success("Login successful! Redirecting...")
      router.push(destination)
    } catch (err) {
      setError("An error occurred. Please try again.")
      console.error("Login error:", err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Box sx={{
        background:
          "linear-gradient(rgba(44, 44, 44, 0.65), rgba(44, 44, 44, 0.65)), url('/hero.webp?height=1080&width=1920')",
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}>
        <Toaster/>
      <Container component="main" maxWidth="xs" >
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            minHeight: "100vh",
          }}
        >
          <Paper
            elevation={3}
            sx={{
              p: 4,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              width: "100%",
            }}
          >
            <Typography component="h1" variant="h5" sx={{ mb: 3 }}>
              Dot Transport
            </Typography>

            {error && (
              <Alert severity="error" sx={{ width: "100%", mb: 2 }}>
                {error}
              </Alert>
            )}

            <Box component="form" onSubmit={handleSubmit} sx={{ width: "100%" }}>
              <TextField
                margin="normal"
                required
                fullWidth
                id="email"
                label="Email Address"
                name="email"
                autoComplete="email"
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <TextField
                margin="normal"
                required
                fullWidth
                name="password"
                label="Password"
                type="password"
                id="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Button type="submit" fullWidth variant="contained" sx={{ mt: 3, mb: 2 }} disabled={loading}>
                {loading ? "Signing in..." : "Sign In"}
              </Button>
            </Box>
          </Paper>
        </Box>
      </Container>
    </Box>
  )
}
