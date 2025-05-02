"use client"

import { useState } from "react"
import { Box, Container, Typography, Paper, Avatar, Rating, IconButton } from "@mui/material"
import { ArrowBack, ArrowForward } from "@mui/icons-material"
import Slider from "react-slick"
import "slick-carousel/slick/slick.css"
import "slick-carousel/slick/slick-theme.css"

export default function TestimonialsSection() {
  const [sliderRef, setSliderRef] = useState<Slider | null>(null)

  const testimonials = [
    {
      name: "Sarah Johnson",
      position: "E-commerce Manager",
      company: "Fashion Trends Inc.",
      rating: 5,
      text: "ANJ Logistics has transformed our delivery process. Their COD service is reliable, and the tracking system gives our customers peace of mind. Highly recommended!",
      avatar: "/placeholder.svg?height=100&width=100",
    },
    {
      name: "Michael Chen",
      position: "Operations Director",
      company: "Tech Gadgets Ltd.",
      rating: 5,
      text: "We've been using ANJ Logistics for over a year now, and their service has been exceptional. The payment remittance is quick, and their customer support is outstanding.",
      avatar: "/placeholder.svg?height=100&width=100",
    },
    {
      name: "Priya Sharma",
      position: "CEO",
      company: "Home Essentials Co.",
      rating: 4,
      text: "ANJ Logistics has helped us expand our business to new regions with their reliable delivery network. Their warehousing solutions have also reduced our operational costs significantly.",
      avatar: "/placeholder.svg?height=100&width=100",
    },
    {
      name: "David Wilson",
      position: "Logistics Manager",
      company: "Global Retail Solutions",
      rating: 5,
      text: "The API integration with our e-commerce platform was seamless. ANJ Logistics has streamlined our shipping process and improved our customer satisfaction rates.",
      avatar: "/placeholder.svg?height=100&width=100",
    },
  ]

  const settings = {
    dots: true,
    infinite: true,
    speed: 500,
    slidesToShow: 2,
    slidesToScroll: 1,
    autoplay: true,
    autoplaySpeed: 5000,
    pauseOnHover: true,
    responsive: [
      {
        breakpoint: 960,
        settings: {
          slidesToShow: 1,
          slidesToScroll: 1,
        },
      },
    ],
  }

  return (
    <Box id="testimonials" sx={{ py: 8, bgcolor: "white" }}>
      <Container maxWidth="lg">
        <Box sx={{ textAlign: "center", mb: 6 }}>
          <Typography
            variant="h6"
            component="span"
            sx={{
              color: "primary.main",
              fontWeight: "bold",
              textTransform: "uppercase",
              letterSpacing: 1,
            }}
          >
            Testimonials
          </Typography>
          <Typography variant="h3" component="h2" fontWeight="bold" sx={{ mt: 1, mb: 2 }}>
            What Our Clients Say
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 700, mx: "auto" }}>
            Don't just take our word for it. Here's what our clients have to say about our services.
          </Typography>
        </Box>

        <Box sx={{ position: "relative", px: { xs: 0, md: 6 }, my: 4 }}>
          <IconButton
            onClick={() => sliderRef?.slickPrev()}
            sx={{
              position: "absolute",
              left: { xs: -16, md: 0 },
              top: "50%",
              transform: "translateY(-50%)",
              zIndex: 1,
              bgcolor: "white",
              boxShadow: 2,
              "&:hover": { bgcolor: "grey.100" },
            }}
          >
            <ArrowBack />
          </IconButton>

          <Slider ref={(slider:any) => setSliderRef(slider)} {...settings}>
            {testimonials.map((testimonial, index) => (
              <Box key={index} sx={{ p: 2 }}>
                <Paper
                  elevation={2}
                  sx={{
                    p: 4,
                    borderRadius: 4,
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
                    <Avatar src={testimonial.avatar} alt={testimonial.name} sx={{ width: 60, height: 60, mr: 2 }} />
                    <Box>
                      <Typography variant="h6" fontWeight="bold">
                        {testimonial.name}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {testimonial.position}, {testimonial.company}
                      </Typography>
                    </Box>
                  </Box>
                  <Rating value={testimonial.rating} readOnly sx={{ mb: 2 }} />
                  <Typography variant="body1" sx={{ flex: 1 }}>
                    "{testimonial.text}"
                  </Typography>
                </Paper>
              </Box>
            ))}
          </Slider>

          <IconButton
            onClick={() => sliderRef?.slickNext()}
            sx={{
              position: "absolute",
              right: { xs: -16, md: 0 },
              top: "50%",
              transform: "translateY(-50%)",
              zIndex: 1,
              bgcolor: "white",
              boxShadow: 2,
              "&:hover": { bgcolor: "grey.100" },
            }}
          >
            <ArrowForward />
          </IconButton>
        </Box>
      </Container>
    </Box>
  )
}
