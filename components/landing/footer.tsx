import { Box, Container, Grid, Typography, Link, Divider, IconButton } from "@mui/material"
import { Facebook, Twitter, Instagram, LinkedIn } from "@mui/icons-material"

export default function Footer() {
  return (
    <Box sx={{ bgcolor: "#2c2c2c", color: "white", pt: 6, pb: 4 }}>
      <Container maxWidth="lg">
        <Grid container spacing={4}>
          <Grid size={{xs:12,md:4}} >
            <Typography variant="h6" fontWeight="bold" gutterBottom>
              ANJ LOGISTICS
            </Typography>
            <Typography variant="body2" sx={{ mb: 2, opacity: 0.8 }}>
              Your trusted partner for reliable logistics solutions. We specialize in Cash on Delivery services,
              warehousing, and fulfillment for businesses of all sizes.
            </Typography>
            <Box sx={{ display: "flex", gap: 1 }}>
              <IconButton size="small" sx={{ color: "white" }}>
                <Facebook />
              </IconButton>
              <IconButton size="small" sx={{ color: "white" }}>
                <Twitter />
              </IconButton>
              <IconButton size="small" sx={{ color: "white" }}>
                <Instagram />
              </IconButton>
              <IconButton size="small" sx={{ color: "white" }}>
                <LinkedIn />
              </IconButton>
            </Box>
          </Grid>

          <Grid size={{xs:6,sm:3,md:2}}>
            <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
              Company
            </Typography>
            <Box component="ul" sx={{ p: 0, m: 0, listStyle: "none" }}>
              <Box component="li" sx={{ mb: 1 }}>
                <Link href="#about" color="inherit" underline="hover" sx={{ opacity: 0.8 }}>
                  About Us
                </Link>
              </Box>
              <Box component="li" sx={{ mb: 1 }}>
                <Link href="#services" color="inherit" underline="hover" sx={{ opacity: 0.8 }}>
                  Services
                </Link>
              </Box>
              <Box component="li" sx={{ mb: 1 }}>
                <Link href="#" color="inherit" underline="hover" sx={{ opacity: 0.8 }}>
                  Careers
                </Link>
              </Box>
              <Box component="li" sx={{ mb: 1 }}>
                <Link href="#contact" color="inherit" underline="hover" sx={{ opacity: 0.8 }}>
                  Contact
                </Link>
              </Box>
            </Box>
          </Grid>

          <Grid size={{xs:6,sm:3,md:2}}>
            <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
              Services
            </Typography>
            <Box component="ul" sx={{ p: 0, m: 0, listStyle: "none" }}>
              <Box component="li" sx={{ mb: 1 }}>
                <Link href="#" color="inherit" underline="hover" sx={{ opacity: 0.8 }}>
                  COD Services
                </Link>
              </Box>
              <Box component="li" sx={{ mb: 1 }}>
                <Link href="#" color="inherit" underline="hover" sx={{ opacity: 0.8 }}>
                  Warehousing
                </Link>
              </Box>
              <Box component="li" sx={{ mb: 1 }}>
                <Link href="#" color="inherit" underline="hover" sx={{ opacity: 0.8 }}>
                  Fulfillment
                </Link>
              </Box>
              <Box component="li" sx={{ mb: 1 }}>
                <Link href="#" color="inherit" underline="hover" sx={{ opacity: 0.8 }}>
                  Express Delivery
                </Link>
              </Box>
            </Box>
          </Grid>

          <Grid size={{xs:6,sm:3,md:2}} >
            <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
              Support
            </Typography>
            <Box component="ul" sx={{ p: 0, m: 0, listStyle: "none" }}>
              <Box component="li" sx={{ mb: 1 }}>
                <Link href="#" color="inherit" underline="hover" sx={{ opacity: 0.8 }}>
                  Help Center
                </Link>
              </Box>
              <Box component="li" sx={{ mb: 1 }}>
                <Link href="#" color="inherit" underline="hover" sx={{ opacity: 0.8 }}>
                  FAQs
                </Link>
              </Box>
              <Box component="li" sx={{ mb: 1 }}>
                <Link href="#" color="inherit" underline="hover" sx={{ opacity: 0.8 }}>
                  Shipping Policy
                </Link>
              </Box>
              <Box component="li" sx={{ mb: 1 }}>
                <Link href="#" color="inherit" underline="hover" sx={{ opacity: 0.8 }}>
                  Privacy Policy
                </Link>
              </Box>
            </Box>
          </Grid>

          <Grid size={{xs:6,sm:3,md:2}} >
            <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
              Contact
            </Typography>
            <Box component="ul" sx={{ p: 0, m: 0, listStyle: "none" }}>
              <Box component="li" sx={{ mb: 1, opacity: 0.8 }}>
                +1 (123) 456-7890
              </Box>
              <Box component="li" sx={{ mb: 1, opacity: 0.8 }}>
                info@anjlogistics.com
              </Box>
              <Box component="li" sx={{ mb: 1, opacity: 0.8 }}>
                123 Logistics Way, Business District, City
              </Box>
            </Box>
          </Grid>
        </Grid>

        <Divider sx={{ my: 4, borderColor: "rgba(255, 255, 255, 0.2)" }} />

        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            justifyContent: "space-between",
            alignItems: { xs: "center", sm: "flex-start" },
            textAlign: { xs: "center", sm: "left" },
          }}
        >
          <Typography variant="body2" sx={{ opacity: 0.8 }}>
            © {new Date().getFullYear()} ANJ Logistics. All rights reserved.
          </Typography>
          <Box sx={{ display: "flex", gap: 3, mt: { xs: 2, sm: 0 } }}>
            <Link href="#" color="inherit" underline="hover" sx={{ opacity: 0.8 }}>
              <Typography variant="body2">Terms of Service</Typography>
            </Link>
            <Link href="#" color="inherit" underline="hover" sx={{ opacity: 0.8 }}>
              <Typography variant="body2">Privacy Policy</Typography>
            </Link>
            <Link href="#" color="inherit" underline="hover" sx={{ opacity: 0.8 }}>
              <Typography variant="body2">Cookies</Typography>
            </Link>
          </Box>
        </Box>
      </Container>
    </Box>
  )
}
