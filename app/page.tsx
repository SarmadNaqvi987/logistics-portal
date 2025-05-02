"use client"
import { useRouter } from "next/navigation"
import { Box } from "@mui/material"
import LandingHeader from "@/components/landing/landing-header"
import HeroSection from "@/components/landing/hero-section"
import AboutSection from "@/components/landing/about-section"
import ServicesSection from "@/components/landing/services-section"
import ValuePropositionSection from "@/components/landing/value-proposition-section"
import HowItWorksSection from "@/components/landing/how-it-works-section"
import TestimonialsSection from "@/components/landing/testimonials-section"
import ContactSection from "@/components/landing/contact-section"
import Footer from "@/components/landing/footer"
import { useAuth } from "@/components/auth-provider"

export default function LandingPage() {
  const { user } = useAuth()
  const router = useRouter()

  // If user is logged in, redirect to dashboard
  if (user) {
    router.push("/dashboard")
    return null
  }

  return (
    <Box sx={{ bgcolor: "#f8f9fa" }}>
      <LandingHeader />
      <HeroSection />
      <AboutSection />
      <ServicesSection />
      <ValuePropositionSection />
      <HowItWorksSection />
      <TestimonialsSection />
      <ContactSection />
      <Footer />
    </Box>
  )
}
