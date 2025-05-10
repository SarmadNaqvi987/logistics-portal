import { Box, Container, Grid, Typography, Paper } from "@mui/material"
import { Security, Speed, Support } from "@mui/icons-material"

export default function AboutSection() {
  return (
    <Box id="about" sx={{ py: 8, bgcolor: "white" }}>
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
            About Us
          </Typography>
          <Typography variant="h3" component="h2" fontWeight="bold" sx={{ mt: 1, mb: 2, color: "#2c2c2c" }}>
            Your Trusted Logistics Partner
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 700, mx: "auto" }}>
            ANJ Logistics is a premier logistics company specializing in Cash on Delivery (COD) shipments. With years of
            experience and a commitment to excellence, we provide reliable and efficient logistics solutions to
            businesses of all sizes.
          </Typography>
        </Box>

        <Grid container spacing={4}>
          <Grid size={{xs:12,md:4}}>
            <Paper
              elevation={0}
              sx={{
                p: 4,
                height: "100%",
                borderRadius: 4,
                textAlign: "center",
                transition: "transform 0.3s",
                "&:hover": {
                  transform: "translateY(-8px)",
                  boxShadow: 3,
                },
              }}
            >
              <Box
                sx={{
                  bgcolor: "#e90100",
                  color: "white",
                  width: 70,
                  height: 70,
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  mx: "auto",
                  mb: 3,
                }}
              >
                <Security sx={{ fontSize: 36 }} />
              </Box>
              <Typography variant="h5" component="h3" fontWeight="bold" gutterBottom color="#2c2c2c">
                Our Mission
              </Typography>
              <Typography variant="body1" color="text.secondary">
                To provide secure, reliable, and efficient logistics solutions that empower businesses to grow and
                succeed in the digital economy.
              </Typography>
            </Paper>
          </Grid>

          <Grid size={{xs:12,md:4}}>
            <Paper
              elevation={0}
              sx={{
                p: 4,
                height: "100%",
                borderRadius: 4,
                textAlign: "center",
                transition: "transform 0.3s",
                "&:hover": {
                  transform: "translateY(-8px)",
                  boxShadow: 3,
                },
              }}
            >
              <Box
                sx={{
                  bgcolor: "#e90100",
                  color: "white",
                  width: 70,
                  height: 70,
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  mx: "auto",
                  mb: 3,
                }}
              >
                <Speed sx={{ fontSize: 36 }} />
              </Box>
              <Typography variant="h5" component="h3" fontWeight="bold" gutterBottom color="#2c2c2c">
                Our Vision
              </Typography>
              <Typography variant="body1" color="text.secondary">
                To become the leading logistics provider known for innovation, reliability, and customer-centric
                solutions in the industry.
              </Typography>
            </Paper>
          </Grid>

          <Grid size={{xs:12,md:4}}>
            <Paper
              elevation={0}
              sx={{
                p: 4,
                height: "100%",
                borderRadius: 4,
                textAlign: "center",
                transition: "transform 0.3s",
                "&:hover": {
                  transform: "translateY(-8px)",
                  boxShadow: 3,
                },
              }}
            >
              <Box
                sx={{
                  bgcolor: "#e90100",
                  color: "white",
                  width: 70,
                  height: 70,
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  mx: "auto",
                  mb: 3,
                }}
              >
                <Support sx={{ fontSize: 36 }} />
              </Box>
              <Typography variant="h5" component="h3" fontWeight="bold" gutterBottom color="#2c2c2c">
                Our Values
              </Typography>
              <Typography variant="body1" color="text.secondary">
                Integrity, excellence, innovation, and customer satisfaction are the core values that drive everything
                we do at ANJ Logistics.
              </Typography>
            </Paper>
          </Grid>
        </Grid>
      </Container>
    </Box>
  )
}
