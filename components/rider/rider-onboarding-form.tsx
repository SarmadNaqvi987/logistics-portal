"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Box, Button, Checkbox, FormControlLabel, Paper, Stack, TextField, Typography } from "@mui/material"
import { Toaster, toast } from "react-hot-toast"

import { submitRiderOnboarding, type RiderOnboardingInput } from "@/app/app/actions/riders"
import type { RiderProfile } from "@/types"

type RiderOnboardingFormProps = {
  profile?: RiderProfile | null
  locked?: boolean
}

type FormState = {
  name: string
  phone: string
  cnic_address: string
  emergency_contact_name: string
  emergency_contact_relation: string
  emergency_contact_phone: string
  cnic_number: string
  driving_license_number: string
  date_of_birth: string
  bike_registration_number: string
  declaration_confirmed: boolean
}

const defaultFormState: FormState = {
  name: "",
  phone: "",
  cnic_address: "",
  emergency_contact_name: "",
  emergency_contact_relation: "",
  emergency_contact_phone: "",
  cnic_number: "",
  driving_license_number: "",
  date_of_birth: "",
  bike_registration_number: "",
  declaration_confirmed: false,
}

const sectionSpacing = { gap: 2, width: "100%" } as const

const CNIC_REGEX = /^\d{5}-\d{7}-\d$/
const PHONE_REGEX = /^\d{11}$/
const BIKE_REG_REGEX = /^[A-Za-z]{3}-\d{4}$/i

export function RiderOnboardingForm({ profile, locked = false }: RiderOnboardingFormProps) {
  const router = useRouter()
  const initialState = useMemo<FormState>(() => {
    if (!profile) {
      return defaultFormState
    }

    return {
      name: profile.name ?? "",
      phone: profile.phone ?? "",
      cnic_address: profile.cnic_address ?? "",
      emergency_contact_name: profile.emergency_contact_name ?? "",
      emergency_contact_relation: profile.emergency_contact_relation ?? "",
      emergency_contact_phone: profile.emergency_contact_phone ?? "",
      cnic_number: profile.cnic_number ?? "",
      driving_license_number: profile.driving_license_number ?? "",
      date_of_birth: profile.date_of_birth ?? "",
      bike_registration_number: profile.bike_registration_number ?? "",
      declaration_confirmed: profile.declaration_confirmed ?? false,
    }
  }, [profile])

  const [formState, setFormState] = useState<FormState>(initialState)
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({})
  const [isSubmitting, startTransition] = useTransition()

  useEffect(() => {
    setFormState(initialState)
    setErrors({})
  }, [initialState])

  const handleChange =
    (field: keyof FormState) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormState((prev) => ({
      ...prev,
      [field]: event.target.value,
    }))

      if (errors[field]) {
        setErrors((prev) => ({ ...prev, [field]: undefined }))
      }
    }

  const handleDeclarationChange = (_event: React.ChangeEvent<HTMLInputElement>, checked: boolean) => {
    setFormState((prev) => ({
      ...prev,
      declaration_confirmed: checked,
    }))

    if (errors.declaration_confirmed) {
      setErrors((prev) => ({ ...prev, declaration_confirmed: undefined }))
    }
  }

  const validate = () => {
    const nextErrors: Partial<Record<keyof FormState, string>> = {}

    if (!formState.name.trim()) nextErrors.name = "Name is required"
    if (!formState.phone.trim()) nextErrors.phone = "Phone number is required"
    else if (!PHONE_REGEX.test(formState.phone.trim()))
      nextErrors.phone = "Phone number must be 11 digits (e.g. 03001234567)"
    if (!formState.cnic_address.trim()) nextErrors.cnic_address = "CNIC address is required"
    if (!formState.emergency_contact_name.trim())
      nextErrors.emergency_contact_name = "Emergency contact name is required"
    if (!formState.emergency_contact_relation.trim())
      nextErrors.emergency_contact_relation = "Relationship is required"
    if (!formState.emergency_contact_phone.trim())
      nextErrors.emergency_contact_phone = "Emergency contact number is required"
    else if (!PHONE_REGEX.test(formState.emergency_contact_phone.trim()))
      nextErrors.emergency_contact_phone = "Emergency contact must be 11 digits"
    if (!formState.cnic_number.trim()) nextErrors.cnic_number = "CNIC is required"
    else if (!CNIC_REGEX.test(formState.cnic_number.trim()))
      nextErrors.cnic_number = "Use CNIC format 12345-1234567-1"
    if (!formState.date_of_birth.trim()) nextErrors.date_of_birth = "Date of birth is required"
    if (!formState.bike_registration_number.trim())
      nextErrors.bike_registration_number = "Bike registration number is required"
    else if (!BIKE_REG_REGEX.test(formState.bike_registration_number.trim()))
      nextErrors.bike_registration_number = "Format must be 3 letters-4 digits (e.g. KHI-1234)"
    if (!formState.declaration_confirmed)
      nextErrors.declaration_confirmed = "You must confirm the declaration to continue"

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = () => {
    if (locked || !validate()) return

    const payload: RiderOnboardingInput = {
      name: formState.name,
      phone: formState.phone,
      cnic_address: formState.cnic_address,
      emergency_contact_name: formState.emergency_contact_name,
      emergency_contact_relation: formState.emergency_contact_relation,
      emergency_contact_phone: formState.emergency_contact_phone,
      cnic_number: formState.cnic_number,
      date_of_birth: formState.date_of_birth,
      driving_license_number: formState.driving_license_number.trim() ? formState.driving_license_number.trim() : null,
      bike_registration_number: formState.bike_registration_number,
      declaration_confirmed: formState.declaration_confirmed,
    }

    startTransition(async () => {
      try {
        await submitRiderOnboarding(payload)
        toast.success("Onboarding submitted. A supervisor will review your profile shortly.")
        router.refresh()
      } catch (error) {
        console.error("Failed to submit onboarding:", error)
        toast.error(error instanceof Error ? error.message : "Failed to submit onboarding form.")
      }
    })
  }

  return (
    <Paper elevation={3} sx={{ maxWidth: 720, width: "100%", p: 4 }}>
      <Toaster position="top-center" />
      <Stack spacing={4}>
        <Box>
          <Typography variant="h5" gutterBottom>
            Rider Onboarding
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Complete the form below. Your supervisor will verify the information before you can start scanning rides.
          </Typography>
        </Box>

        <Stack spacing={3}>
          <Box>
            <SectionHeading title="Personal Details" />
            <Stack sx={sectionSpacing}>
              <TextField
                label="Full Name"
                value={formState.name}
                onChange={handleChange("name")}
                required
                disabled={locked || isSubmitting}
                error={Boolean(errors.name)}
                helperText={errors.name}
              />
              <TextField
                label="Phone Number"
                value={formState.phone}
                onChange={handleChange("phone")}
                required
                disabled={locked || isSubmitting}
                error={Boolean(errors.phone)}
                helperText={errors.phone}
              />
              <TextField
                label="CNIC Address"
                multiline
                minRows={2}
                value={formState.cnic_address}
                onChange={handleChange("cnic_address")}
                required
                disabled={locked || isSubmitting}
                error={Boolean(errors.cnic_address)}
                helperText={errors.cnic_address}
              />
            </Stack>
          </Box>

          <Box>
            <SectionHeading title="Emergency Contact" />
            <Stack sx={sectionSpacing}>
              <TextField
                label="Contact Name"
                value={formState.emergency_contact_name}
                onChange={handleChange("emergency_contact_name")}
                required
                disabled={locked || isSubmitting}
                error={Boolean(errors.emergency_contact_name)}
                helperText={errors.emergency_contact_name}
              />
              <TextField
                label="Relationship"
                value={formState.emergency_contact_relation}
                onChange={handleChange("emergency_contact_relation")}
                required
                disabled={locked || isSubmitting}
                error={Boolean(errors.emergency_contact_relation)}
                helperText={errors.emergency_contact_relation}
              />
              <TextField
                label="Contact Number"
                value={formState.emergency_contact_phone}
                onChange={handleChange("emergency_contact_phone")}
                required
                disabled={locked || isSubmitting}
                error={Boolean(errors.emergency_contact_phone)}
                helperText={errors.emergency_contact_phone}
              />
            </Stack>
          </Box>

          <Box>
            <SectionHeading title="Identification" />
            <Stack sx={sectionSpacing}>
              <TextField
                label="CNIC"
                value={formState.cnic_number}
                onChange={handleChange("cnic_number")}
                required
                disabled={locked || isSubmitting}
                error={Boolean(errors.cnic_number)}
                helperText={errors.cnic_number}
              />
              <TextField
                label="Date of Birth"
                type="date"
                value={formState.date_of_birth}
                onChange={handleChange("date_of_birth")}
                required
                disabled={locked || isSubmitting}
                error={Boolean(errors.date_of_birth)}
                helperText={errors.date_of_birth}
                InputLabelProps={{ shrink: true }}
              />
              <TextField
                label="License Number (optional)"
                value={formState.driving_license_number}
                onChange={handleChange("driving_license_number")}
                disabled={locked || isSubmitting}
                error={Boolean(errors.driving_license_number)}
                helperText={errors.driving_license_number}
              />
              <TextField
                label="Bike Registration Number"
                value={formState.bike_registration_number}
                onChange={handleChange("bike_registration_number")}
                required
                disabled={locked || isSubmitting}
                error={Boolean(errors.bike_registration_number)}
                helperText={errors.bike_registration_number}
              />
            </Stack>
          </Box>
        </Stack>

        <Stack spacing={2}>
          <FormControlLabel
            control={
              <Checkbox
                checked={formState.declaration_confirmed}
                onChange={handleDeclarationChange}
                color="primary"
                disabled={locked || isSubmitting}
              />
            }
            label="I confirm I do not have any FIRs or pending court cases."
          />
          {errors.declaration_confirmed && (
            <Typography variant="caption" color="error">
              {errors.declaration_confirmed}
            </Typography>
          )}
        </Stack>

        <Stack direction="row" justifyContent="flex-end">
          <Button variant="contained" size="large" onClick={handleSubmit} disabled={locked || isSubmitting}>
            {isSubmitting ? "Submitting..." : locked ? "Awaiting Approval" : "Submit for Approval"}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  )
}

function SectionHeading({ title }: { title: string }) {
  return (
    <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>
      {title}
    </Typography>
  )
}
