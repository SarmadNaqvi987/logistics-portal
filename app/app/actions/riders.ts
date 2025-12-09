'use server'

import { revalidatePath } from 'next/cache'

import type { RiderProfile, RiderProfileStatus } from '@/types'
import {
  ensureRiderUserRecord,
  upsertRiderProfile,
  type RiderProfilePayload,
} from '@/lib/riders-server'
import { getServerUser } from '@/lib/server-auth'

export type RiderOnboardingInput = RiderProfilePayload

const PENDING_STATUS: RiderProfileStatus = 'Pending'

const CNIC_REGEX = /^\d{5}-\d{7}-\d$/
const PHONE_REGEX = /^\d{11}$/
const BIKE_REG_REGEX = /^[A-Za-z]{3}-\d{4}$/i

function validatePhone(value: string, label: string) {
  if (!PHONE_REGEX.test(value)) {
    throw new Error(`${label} must be 11 digits (e.g. 03001234567).`)
  }
}

export async function submitRiderOnboarding(form: RiderOnboardingInput) {
  if (!form.declaration_confirmed) {
    throw new Error('You must confirm the legal declaration to proceed.')
  }

  const { supabase, user, sessionUserId, sessionEmail } = await ensureRiderUserRecord()

  if (!sessionUserId) {
    throw new Error('You must be signed in to submit onboarding information.')
  }

  if (!user || user.role !== 'rider') {
    const displayName = form.name.trim() || 'Rider'
    const { error: userUpsertError } = await supabase
      .from('users')
      .upsert(
        {
          id: sessionUserId,
          email: sessionEmail ?? '',
          name: displayName,
          role: 'rider',
          active: true,
          company_id: null,
        },
        { onConflict: 'id' },
      )

    if (userUpsertError) {
      console.error('Failed to upsert rider record during onboarding:', userUpsertError)
      throw new Error('Unable to persist rider profile. Please try again.')
    }
  } else if (user.name !== form.name) {
    await supabase.from('users').update({ name: form.name }).eq('id', user.id)
  }

  const phone = form.phone.trim()
  const emergencyContactPhone = form.emergency_contact_phone.trim()
  validatePhone(phone, 'Phone number')
  validatePhone(emergencyContactPhone, 'Emergency contact number')

  const cnicNumber = form.cnic_number.trim()
  if (!CNIC_REGEX.test(cnicNumber)) {
    throw new Error('CNIC must match 12345-1234567-1 format.')
  }

  const drivingLicenseNumber =
    typeof form.driving_license_number === 'string'
      ? form.driving_license_number.trim() || null
      : form.driving_license_number ?? null
  const bikeRegistrationNumber = form.bike_registration_number.trim().toUpperCase()
  if (!BIKE_REG_REGEX.test(bikeRegistrationNumber)) {
    throw new Error('Bike registration number must match ABC-1234 format.')
  }
  const cnicAddress = form.cnic_address.trim()

  const riderProfilePayload: RiderProfilePayload = {
    name: form.name,
    phone,
    cnic_address: cnicAddress,
    emergency_contact_name: form.emergency_contact_name,
    emergency_contact_relation: form.emergency_contact_relation,
    emergency_contact_phone: emergencyContactPhone,
    cnic_number: cnicNumber,
    date_of_birth: form.date_of_birth,
    driving_license_number: drivingLicenseNumber,
    bike_registration_number: bikeRegistrationNumber,
    declaration_confirmed: form.declaration_confirmed,
  }

  const profile = await upsertRiderProfile(supabase, sessionUserId, riderProfilePayload)

  if (profile.status !== PENDING_STATUS) {
    await supabase
      .from('rider_profiles')
      .update({ status: PENDING_STATUS, approved_at: null, approved_by: null, rejection_reason: null })
      .eq('id', profile.id)
  }

  revalidatePath('/rider/onboarding')
  return profile as RiderProfile
}

const APPROVER_ROLES = new Set(['supervisor', 'admin', 'super_admin'])

export async function approveRiderProfile(profileId: string) {
  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user || !APPROVER_ROLES.has(user.role)) {
    throw new Error('You are not authorized to approve rider profiles.')
  }

  const now = new Date().toISOString()

  const { error } = await supabase
    .from('rider_profiles')
    .update({
      status: 'Approved',
      approved_at: now,
      approved_by: user.id,
      rejection_reason: null,
    })
    .eq('id', profileId)

  if (error) {
    console.error('Failed to approve rider profile:', error)
    throw new Error('Unable to approve rider profile.')
  }

  revalidatePath('/rider-approvals')
  revalidatePath('/rider/onboarding')
}

export async function rejectRiderProfile(profileId: string, reason: string) {
  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user || !APPROVER_ROLES.has(user.role)) {
    throw new Error('You are not authorized to reject rider profiles.')
  }

  if (!reason.trim()) {
    throw new Error('Provide a reason before rejecting.')
  }

  const { error } = await supabase
    .from('rider_profiles')
    .update({
      status: 'Rejected',
      approved_at: null,
      approved_by: user.id,
      rejection_reason: reason.trim(),
    })
    .eq('id', profileId)

  if (error) {
    console.error('Failed to reject rider profile:', error)
    throw new Error('Unable to reject rider profile.')
  }

  revalidatePath('/rider-approvals')
  revalidatePath('/rider/onboarding')
}
