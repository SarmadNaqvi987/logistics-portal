"use client"

import { Fragment } from "react"
import { Box, Divider, Typography } from "@mui/material"

import type { RiderProfileWithUser } from "@/types"

type RiderProfileDetailsProps = {
  profile: RiderProfileWithUser
}

const detailSections: {
  title: string
  fields: Array<{ label: string; value: (profile: RiderProfileWithUser) => string | null }>
}[] = [
  {
    title: "Contact Information",
    fields: [
      { label: "Full Name", value: (profile) => profile.name },
      { label: "Email", value: (profile) => profile.user?.email ?? "—" },
      { label: "Phone", value: (profile) => profile.phone },
      { label: "CNIC Address", value: (profile) => profile.cnic_address },
    ],
  },
  {
    title: "Emergency Contact",
    fields: [
      { label: "Contact Name", value: (profile) => profile.emergency_contact_name },
      { label: "Relation", value: (profile) => profile.emergency_contact_relation },
      { label: "Contact Number", value: (profile) => profile.emergency_contact_phone },
    ],
  },
  {
    title: "Verification Details",
    fields: [
      { label: "CNIC", value: (profile) => profile.cnic_number },
      { label: "Date of Birth", value: (profile) => profile.date_of_birth },
      { label: "Driving License", value: (profile) => profile.driving_license_number },
      { label: "Bike Reg Number", value: (profile) => profile.bike_registration_number },
      {
        label: "Declaration",
        value: (profile) => (profile.declaration_confirmed ? "Confirmed" : "Not Confirmed"),
      },
    ],
  },
]

export function RiderProfileDetails({ profile }: RiderProfileDetailsProps) {
  return (
    <Box>
      {detailSections.map((section, sectionIndex) => (
        <Fragment key={section.title}>
          <Typography variant="subtitle1" fontWeight={600} sx={{ mt: sectionIndex > 0 ? 2 : 0 }}>
            {section.title}
          </Typography>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
              gap: 2,
              mt: 1,
            }}
          >
            {section.fields.map((field) => (
              <Box key={field.label}>
                <Typography variant="caption" textTransform="uppercase" color="text.secondary">
                  {field.label}
                </Typography>
                <Typography variant="body1">{field.value(profile) ?? "—"}</Typography>
              </Box>
            ))}
          </Box>
          <Divider sx={{ my: 2 }} />
        </Fragment>
      ))}

      <Box sx={{ mt: 2 }}>
        <Typography variant="caption" color="text.secondary">
          Submitted on
        </Typography>
        <Typography variant="body2">
          {new Date(profile.submitted_at).toLocaleString("en-PK", {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </Typography>
      </Box>
    </Box>
  )
}
