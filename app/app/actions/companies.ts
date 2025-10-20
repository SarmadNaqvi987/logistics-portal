'use server'

import { revalidatePath } from "next/cache"

import { getServerUser } from "@/lib/server-auth"
import { supabaseAdmin } from "@/lib/supabaseAdmin"

type CreateCompanyInput = {
  name: string
  createAdmin?: {
    name: string
    email: string
    password: string
  } | null
}

type AssignCompanyAdminInput = {
  companyId: string
  userId: string
}

type UpdateCompanyStatusInput = {
  companyId: string
  active: boolean
}

export async function createCompanyAction(input: CreateCompanyInput) {
  const { user } = await getServerUser()

  if (!user || user.role !== "super_admin") {
    throw new Error("Only super admins can create companies")
  }

  const { data: company, error: companyError } = await supabaseAdmin
    .from("companies")
    .insert({
      name: input.name.trim(),
      active: true,
      created_by: user.id,
    })
    .select("*")
    .single()

  if (companyError) {
    console.error("Failed to create company", companyError)
    throw new Error(companyError.message)
  }

  let adminUserId: string | null = null

  if (input.createAdmin) {
    const { name, email, password } = input.createAdmin

    const { data: createdUser, error: createUserError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })

    if (createUserError) {
      console.error("Failed to create admin user", createUserError)
      throw new Error(createUserError.message)
    }

    if (!createdUser.user) {
      throw new Error("Admin user was not created")
    }

    adminUserId = createdUser.user.id

    const { error: updateError } = await supabaseAdmin
      .from("users")
      .update({
        name,
        role: "admin",
        active: true,
        company_id: company.id,
      })
      .eq("id", createdUser.user.id)

    if (updateError) {
      console.error("Failed to update admin record", updateError)
      throw new Error(updateError.message)
    }
  }

  revalidatePath("/companies")
  revalidatePath("/users")

  return {
    company,
    adminUserId,
  }
}

export async function assignCompanyAdminAction({ companyId, userId }: AssignCompanyAdminInput) {
  const { user } = await getServerUser()

  if (!user || user.role !== "super_admin") {
    throw new Error("Only super admins can assign company admins")
  }

  const { error } = await supabaseAdmin
    .from("users")
    .update({
      role: "admin",
      company_id: companyId,
      active: true,
    })
    .eq("id", userId)

  if (error) {
    console.error("Failed to assign admin to company", error)
    throw new Error(error.message)
  }

  revalidatePath("/companies")
  revalidatePath("/users")
}

export async function updateCompanyStatusAction({ companyId, active }: UpdateCompanyStatusInput) {
  const { user } = await getServerUser()

  if (!user || user.role !== "super_admin") {
    throw new Error("Only super admins can update company status")
  }

  const { error } = await supabaseAdmin.from("companies").update({ active }).eq("id", companyId)

  if (error) {
    console.error("Failed to update company status", error)
    throw new Error(error.message)
  }

  revalidatePath("/companies")
}
