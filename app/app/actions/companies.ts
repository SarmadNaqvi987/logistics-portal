'use server'

import { revalidatePath } from "next/cache"

import { getServerUser } from "@/lib/server-auth"
import { supabaseAdmin } from "@/lib/supabaseAdmin"

type CreateCompanyInput = {
  name: string
  invoicePrefix?: string | null
  orderPrefix?: string | null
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

type UpdateCompanyInput = {
  companyId: string
  name: string
  invoicePrefix?: string | null
  orderPrefix?: string | null
}

export async function updateCompanyAction(input: UpdateCompanyInput) {
  const authData = await getServerUser()
  const user = authData?.user ?? null

  if (!user || user.role !== "super_admin") {
    throw new Error("Only super admins can update company details")
  }

  const { companyId, name, invoicePrefix, orderPrefix } = input

  const { error } = await supabaseAdmin
    .from("companies")
    .update({
      name,
      invoice_prefix: invoicePrefix,
      order_prefix: orderPrefix,
      updated_at: new Date().toISOString(),
    })
    .eq("id", companyId)

  if (error) {
    console.error("Failed to update company", error)
    throw new Error(error.message)
  }

  revalidatePath("/companies")
}

export async function createCompanyAction(input: CreateCompanyInput) {
  const authData = await getServerUser()
  const user = authData?.user ?? null

  if (!user || user.role !== "super_admin") {
    throw new Error("Only super admins can create companies")
  }

  const trimmedCompanyName = input.name.trim()
  let defaultPrefix: string | null = null
  if (trimmedCompanyName) {
    const { data: computedPrefix, error: prefixError } = await supabaseAdmin.rpc("company_code_from_name", {
      company_name: trimmedCompanyName,
    })

    if (prefixError) {
      console.error("Failed to compute company prefix:", prefixError)
    } else if (typeof computedPrefix === "string" && computedPrefix) {
      defaultPrefix = computedPrefix
    }
  }

  const invoicePrefix = input.invoicePrefix?.trim() || defaultPrefix
  const orderPrefix = input.orderPrefix?.trim() || invoicePrefix

  const { data: company, error: companyError } = await supabaseAdmin
    .from("companies")
    .insert({
      name: trimmedCompanyName,
      active: true,
      created_by: user.id,
      invoice_prefix: invoicePrefix,
      order_prefix: orderPrefix,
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

    // Add to user_companies
    const { error: membershipError } = await supabaseAdmin
      .from("user_companies")
      .insert({
        user_id: createdUser.user.id,
        company_id: company.id,
      })

    if (membershipError) {
      console.error("Failed to create admin membership", membershipError)
    }

    const { error: updateError } = await supabaseAdmin
      .from("users")
      .update({
        name,
        role: "admin",
        active: true,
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
  const authData = await getServerUser()
  const user = authData?.user ?? null

  if (!user || user.role !== "super_admin") {
    throw new Error("Only super admins can assign company admins")
  }

  // Update user role
  const { error } = await supabaseAdmin
    .from("users")
    .update({
      role: "admin",
      active: true,
    })
    .eq("id", userId)

  if (error) {
    console.error("Failed to update user role", error)
    throw new Error(error.message)
  }

  // Add to user_companies
  const { error: membershipError } = await supabaseAdmin
    .from("user_companies")
    .upsert(
      { user_id: userId, company_id: companyId },
      { onConflict: 'user_id, company_id', ignoreDuplicates: true }
    )
    .select()

  if (membershipError) {
    console.error("Failed to create admin membership", membershipError)
    throw new Error(membershipError.message)
  }

  revalidatePath("/companies")
  revalidatePath("/users")
}

export async function updateCompanyStatusAction({ companyId, active }: UpdateCompanyStatusInput) {
  const authData = await getServerUser()
  const user = authData?.user ?? null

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
