import { Box, Container, Grid, Typography, List, ListItem, ListItemIcon, ListItemText } from "@mui/material"
import { CheckCircle } from "@mui/icons-material"

export default function ValuePropositionSection() {
  const benefits = [
    "Real-time shipment tracking for you and your customers",
    "Secure handling of Cash on Delivery payments",
    "Fast remittance of collected payments",
    "Dedicated customer support team",
    "Comprehensive reporting and analytics",
    "API integration with your e-commerce platform",
  ]

  return (
    <Box id="why-choose-us" sx={{ py: 8, bgcolor: "white" }}>
      <Container maxWidth="lg">
        <Grid container spacing={6} alignItems="center">
          <Grid size={{xs:12,sm:6}}>
            <Box
              component="img"
              src="/image.png?height=400&width=600"
              alt="Logistics operations"
              sx={{
                width: "100%",
                height: "auto",
                borderRadius: 4,
                boxShadow: 3,
              }}
            />
          </Grid>
          <Grid size={{xs:12,sm:6}}>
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
              Why Choose Us
            </Typography>
            <Typography variant="h3" component="h2" fontWeight="bold" sx={{ mt: 1, mb: 3 }}>
              Delivering Excellence in Logistics
            </Typography>
            <Typography variant="body1" color="text.secondary" paragraph>
              At Dot Transport, we understand the importance of reliable and efficient logistics services for your
              business. Our commitment to excellence sets us apart from the competition.
            </Typography>

            <List disablePadding>
              {benefits.map((benefit, index) => (
                <ListItem key={index} disableGutters sx={{ py: 1 }}>
                  <ListItemIcon sx={{ minWidth: 40, color: "#e90100" }}>
                    <CheckCircle color='error' />
                  </ListItemIcon>
                  <ListItemText primary={benefit} />
                </ListItem>
              ))}
            </List>
          </Grid>
        </Grid>
      </Container>
    </Box>
  )
}
