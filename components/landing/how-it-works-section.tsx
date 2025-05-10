import { Box, Container, Grid, Typography, Paper, Stepper, Step, StepLabel, StepContent } from "@mui/material"
import { Check as CheckIcon } from "@mui/icons-material"

export default function HowItWorksSection() {
  const steps = [
    {
      label: "Sign Up",
      description: "Create an account with AJN Logistics and complete your business profile.",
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
    <Box
      id="how-it-works"
      sx={{
        py: 8,
        background: "linear-gradient(rgba(44, 44, 44, 0.03), rgba(44, 44, 44, 0.08))",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Background elements */}
      <Box
        sx={{
          position: "absolute",
          top: -100,
          right: -100,
          width: 300,
          height: 300,
          borderRadius: "50%",
          background: "rgba(233, 1, 0, 0.03)",
          zIndex: 0,
        }}
      />
      <Box
        sx={{
          position: "absolute",
          bottom: -150,
          left: -150,
          width: 400,
          height: 400,
          borderRadius: "50%",
          background: "rgba(233, 1, 0, 0.02)",
          zIndex: 0,
        }}
      />

      <Container maxWidth="lg" sx={{ position: "relative", zIndex: 1 }}>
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
            How It Works
          </Typography>
          <Typography variant="h3" component="h2" fontWeight="bold" sx={{ mt: 1, mb: 2, color: "#2c2c2c" }}>
            Simple Process, Exceptional Results
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 700, mx: "auto" }}>
            Our streamlined process makes it easy for you to start shipping with AJN Logistics.
          </Typography>
        </Box>

        <Grid container justifyContent="center">
          <Grid size={{xs:12,md:8}}>
            <Paper
              elevation={2}
              sx={{
                p: 4,
                borderRadius: 4,
                boxShadow: "0 10px 30px rgba(0,0,0,0.05)",
                border: "1px solid rgba(233, 1, 0, 0.1)",
              }}
            >
              <Stepper orientation="vertical" sx={{ mt: 2 }}>
                {steps.map((step, index) => (
                  <Step key={index} active={true}>
                    <StepLabel
                      StepIconProps={{
                        icon: <CheckIcon />,
                        sx: {
                          "& .MuiStepIcon-root": {
                            color: "#e90100",
                          },
                        },
                      }}
                    >
                      <Typography variant="h6" fontWeight="bold" color="#2c2c2c">
                        {step.label}
                      </Typography>
                    </StepLabel>
                    <StepContent>
                      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
                        {step.description}
                      </Typography>
                      {index < steps.length - 1 && (
                        <Box
                          sx={{
                            height: 24,
                            borderLeft: "1px dashed #e90100",
                            ml: 1.25,
                            opacity: 0.5,
                          }}
                        />
                      )}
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
