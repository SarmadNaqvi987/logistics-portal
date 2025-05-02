import { Box, Container, Grid, Typography, Paper, Stepper, Step, StepLabel, StepContent } from "@mui/material"

export default function HowItWorksSection() {
  const steps = [
    {
      label: "Sign Up",
      description: "Create an account with ANJ Logistics and complete your business profile.",
    },
    {
      label: "Integration",
      description: "Connect your e-commerce platform with our system using our API or plugins.",
    },
    {
      label: "Ship Your Products",
      description: "Prepare your packages and schedule pickups through our platform.",
    },
    {
      label: "Track Shipments",
      description: "Monitor your shipments in real-time through our tracking system.",
    },
    {
      label: "Receive Payments",
      description: "Get quick remittance of your COD payments directly to your account.",
    },
  ]

  return (
    <Box id="how-it-works" sx={{ py: 8, bgcolor: "#f8f9fa" }}>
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
            How It Works
          </Typography>
          <Typography variant="h3" component="h2" fontWeight="bold" sx={{ mt: 1, mb: 2 }}>
            Simple Process, Exceptional Results
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 700, mx: "auto" }}>
            Our streamlined process makes it easy for you to start shipping with ANJ Logistics.
          </Typography>
        </Box>

        <Grid container justifyContent="center">
          <Grid size={{xs:12,sm:12,md:8}}>
            <Paper elevation={0} sx={{ p: 4, borderRadius: 4 }}>
              <Stepper orientation="vertical" sx={{ mt: 2 }}>
                {steps.map((step, index) => (
                  <Step key={index} active={true}>
                    <StepLabel>
                      <Typography variant="h6" fontWeight="bold">
                        {step.label}
                      </Typography>
                    </StepLabel>
                    <StepContent>
                      <Typography variant="body1" color="text.secondary">
                        {step.description}
                      </Typography>
                    </StepContent>
                  </Step>
                ))}
              </Stepper>
            </Paper>
          </Grid>
        </Grid>
      </Container>
    </Box>
  )
}
