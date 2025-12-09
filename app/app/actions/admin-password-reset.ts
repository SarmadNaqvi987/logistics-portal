'use server'

import { revalidatePath } from 'next/cache'

import { getServerUser } from '@/lib/server-auth'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function adminResetUserPassword(userId: string, newPassword: string) {
    if (!userId || !newPassword) {
        throw new Error('User ID and password are required.')
    }

    if (newPassword.length < 6) {
        throw new Error('Password must be at least 6 characters long.')
    }

    const authData = await getServerUser()
    const user = authData?.user ?? null

    // Only admins and super_admins can reset passwords
    if (!user || !['admin', 'super_admin'].includes(user.role)) {
        throw new Error('Only administrators can reset user passwords.')
    }

    // Use Supabase Admin to update the user's password
    const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        password: newPassword,
    })

    if (error) {
        console.error('Failed to reset password:', error)
        throw new Error('Failed to reset password. Please try again.')
    }

    revalidatePath('/users')

    return { success: true }
}
