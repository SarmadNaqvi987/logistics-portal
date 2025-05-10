import { Box, Container, Grid, Typography, Card, CardContent, Button } from "@mui/material"
import { LocalShipping, Inventory, Storefront, ReceiptLong, Payments, SupportAgent } from "@mui/icons-material"

export default function ServicesSection() {
  const services = [
    {
      title: "Cash on Delivery",
      description: "Secure and reliable COD services with quick remittance to your account.",
      icon: <Payments sx={{ fontSize: 40, color: "#e90100" }} />,
    },
    {
      title: "Warehousing",
      description: "State-of-the-art warehousing facilities with inventory management systems.",
      icon: <Inventory sx={{ fontSize: 40, color: "#e90100" }} />,
    },
    {
      title: "Fulfillment",
      description: "End-to-end order fulfillment services for e-commerce businesses.",
      icon: <Storefront sx={{ fontSize: 40, color: "#e90100" }} />,
    },
    {
      title: "Express Delivery",
      description: "Fast and reliable delivery services to meet your urgent shipping needs.",
      icon: <LocalShipping sx={{ fontSize: 40, color: "#e90100" }} />,
    },
    {
      title: "Shipment Tracking",
      description: "Real-time tracking of your shipments with detailed status updates.",
      icon: <ReceiptLong sx={{ fontSize: 40, color: "#e90100" }} />,
    },
    {
      title: "Customer Support",
      description: "Dedicated customer support team to assist you with all your logistics needs.",
      icon: <SupportAgent sx={{ fontSize: 40, color: "#e90100" }} />,
    },
  ]

  return (
    <Box id="services" sx={{ py: 8, bgcolor: "#f8f9fa" }}>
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
            Our Services
          </Typography>
          <Typography variant="h3" component="h2" fontWeight="bold" sx={{ mt: 1, mb: 2, color: "#2c2c2c" }}>
            Comprehensive Logistics Solutions
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 700, mx: "auto" }}>
            We offer a wide range of logistics services tailored to meet your specific business needs.
          </Typography>
        </Box>

        <Grid container spacing={3}>
          {services.map((service, index) => (
            <Grid size={{xs:12,sm:6,md:4}}  key={index}>
              <Card
                elevation={0}
                sx={{
                  height: "100%",
                  borderRadius: 4,
                  transition: "transform 0.3s, box-shadow 0.3s",
                  "&:hover": {
                    transform: "translateY(-8px)",
                    boxShadow: 3,
                  },
                }}
              >
                <CardContent sx={{ p: 4 }}>
                  <Box sx={{ mb: 2 }}>{service.icon}</Box>
                  <Typography variant="h5" component="h3" fontWeight="bold" gutterBottom color="#2c2c2c">
                    {service.title}
                  </Typography>
                  <Typography variant="body1" color="text.secondary" paragraph>
                    {service.description}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>

        <Box sx={{ textAlign: "center", mt: 6 }}>
          <Button
            variant="contained"
            size="large"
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
            View All Services
          </Button>
        </Box>
      </Container>
    </Box>
  )
}
