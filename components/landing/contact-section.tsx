"use client"

import type React from "react"

import { useState } from "react"
import {
  Box,
  Container,
  Grid,
  Typography,
  TextField,
  Button,
  Paper,
  Alert,
  CircularProgress,
  IconButton,
} from "@mui/material"
import { Phone, Email, LocationOn, Facebook, Twitter, Instagram, LinkedIn } from "@mui/icons-material"
import { supabase } from "@/lib/supabase"

export default function ContactSection() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
  })
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setSuccess(false)
    setError(null)

    try {
      // Save to Supabase
      const { error: supabaseError } = await supabase.from("contact_submissions").insert({
        name: formData.name,
        email: formData.email,
        phone: formData.phone || null,
        message: formData.message,
        status: "New",
      })

      if (supabaseError) {
        throw supabaseError
      }

      // Reset form
      setFormData({
        name: "",
        email: "",
        phone: "",
        message: "",
      })

      setSuccess(true)
    } catch (err) {
      console.error("Error submitting contact form:", err)
      setError("Something went wrong. Please try again later.")
    } finally {
      setLoading(false)
    }
  }

  // Update the color scheme and Grid syntax in the render method
  return (
    <Box id="contact" sx={{ py: 8, bgcolor: "#f8f9fa" }}>
      <Container maxWidth="lg">
        <Box sx={{ textAlign: "center", mb: 6 }}>
          <Typography
            variant="h6"
            component="span"
            sx={{
              color: "#e90100",
              fontWeight: "bold",
              textTransform: "uppercase",
              letterSpacing: 1,
            }}
          >
            Contact Us
          </Typography>
          <Typography variant="h3" component="h2" fontWeight="bold" sx={{ mt: 1, mb: 2, color: "#2c2c2c" }}>
            Get In Touch
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 700, mx: "auto" }}>
            Have questions or ready to start shipping with ANJ Logistics? Contact us today.
          </Typography>
        </Box>

        <Grid container spacing={4}>
          <Grid size={{xs:12,md:5}} >
            <Paper elevation={2} sx={{ p: 4, borderRadius: 4, height: "100%" }}>
              <Typography variant="h5" fontWeight="bold" gutterBottom color="#2c2c2c">
                Contact Information
              </Typography>
              <Typography variant="body1" paragraph>
                Reach out to us through any of the following channels:
              </Typography>

              <Box sx={{ display: "flex", alignItems: "center", mb: 3 }}>
                <Box
                  sx={{
                    bgcolor: "#e90100",
                    color: "white",
                    borderRadius: "50%",
                    width: 40,
                    height: 40,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    mr: 2,
                  }}
                >
                  <Phone />
                </Box>
                <Box>
                  <Typography variant="body2" color="text.secondary">
                    Phone
                  </Typography>
                  <Typography variant="body1">+1 (123) 456-7890</Typography>
                </Box>
              </Box>

              <Box sx={{ display: "flex", alignItems: "center", mb: 3 }}>
                <Box
                  sx={{
                    bgcolor: "#e90100",
                    color: "white",
                    borderRadius: "50%",
                    width: 40,
                    height: 40,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    mr: 2,
                  }}
                >
                  <Email />
                </Box>
                <Box>
                  <Typography variant="body2" color="text.secondary">
                    Email
                  </Typography>
                  <Typography variant="body1">info@anjlogistics.com</Typography>
                </Box>
              </Box>

              <Box sx={{ display: "flex", alignItems: "center", mb: 4 }}>
                <Box
                  sx={{
                    bgcolor: "#e90100",
                    color: "white",
                    borderRadius: "50%",
                    width: 40,
                    height: 40,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    mr: 2,
                  }}
                >
                  <LocationOn />
                </Box>
                <Box>
                  <Typography variant="body2" color="text.secondary">
                    Address
                  </Typography>
                  <Typography variant="body1">123 Logistics Way, Business District, City, Country</Typography>
                </Box>
              </Box>

              <Typography variant="h6" fontWeight="bold" gutterBottom color="#2c2c2c">
                Follow Us
              </Typography>
              <Box sx={{ display: "flex", gap: 2 }}>
                <IconButton
                  sx={{
                    bgcolor: "#e90100",
                    color: "white",
                    "&:hover": { bgcolor: "#c50000" },
                  }}
                >
                  <Facebook />
                </IconButton>
                <IconButton
                  sx={{
                    bgcolor: "#e90100",
                    color: "white",
                    "&:hover": { bgcolor: "#c50000" },
                  }}
                >
                  <Twitter />
                </IconButton>
                <IconButton
                  sx={{
                    bgcolor: "#e90100",
                    color: "white",
                    "&:hover": { bgcolor: "#c50000" },
                  }}
                >
                  <Instagram />
                </IconButton>
                <IconButton
                  sx={{
                    bgcolor: "#e90100",
                    color: "white",
                    "&:hover": { bgcolor: "#c50000" },
                  }}
                >
                  <LinkedIn />
                </IconButton>
              </Box>
            </Paper>
          </Grid>

          <Grid size={{xs:12,md:7}}>
            <Paper elevation={2} sx={{ p: 4, borderRadius: 4 }}>
              <Typography variant="h5" fontWeight="bold" gutterBottom color="#2c2c2c">
                Send Us a Message
              </Typography>
              <Typography variant="body1" paragraph>
                Fill out the form below and we'll get back to you as soon as possible.
              </Typography>

              {success && (
                <Alert severity="success" sx={{ mb: 3 }}>
                  Your message has been sent successfully! We'll get back to you soon.
                </Alert>
              )}

              {error && (
                <Alert severity="error" sx={{ mb: 3 }}>
                  {error}
                </Alert>
              )}

              <Box component="form" onSubmit={handleSubmit}>
                <Grid container spacing={2}>
                  <Grid size={{xs:12,sm:6}}>
                    <TextField
                      fullWidth
                      label="Your Name"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      required
                      disabled={loading}
                    />
                  </Grid>
                  <Grid size={{xs:12,sm:6}}>
                    <TextField
                      fullWidth
                      label="Your Email"
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={handleChange}
                      required
                      disabled={loading}
                    />
                  </Grid>
                  <Grid size={{xs:12}}>
                    <TextField
                      fullWidth
                      label="Phone Number"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      disabled={loading}
                    />
                  </Grid>
                  <Grid size={{xs:12}}>
                    <TextField
                      fullWidth
                      label="Your Message"
                      name="message"
                      multiline
                      rows={4}
                      value={formData.message}
                      onChange={handleChange}
                      required
                      disabled={loading}
                    />
                  </Grid>
                  <Grid size={{xs:12}}>
                    <Button
                      type="submit"
                      variant="contained"
                      size="large"
                      disabled={loading}
                      sx={{
                        borderRadius: 2,
                        px: 4,
                        py: 1.5,
                        bgcolor: "#e90100",
                        "&:hover": {
                          bgcolor: "#c50000",
                        },
                      }}
                    >
                      {loading ? <CircularProgress size={24} color="inherit" /> : "Send Message"}
                    </Button>
                  </Grid>
                </Grid>
              </Box>
            </Paper>
          </Grid>
        </Grid>
      </Container>
    </Box>
  )
}
