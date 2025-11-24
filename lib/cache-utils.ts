import { invalidateUserCache } from '@/lib/server-auth'

/**
 * Call this function after updating user data to ensure fresh data is fetched
 * Examples: after editing user profile, changing roles, updating company assignments
 */
export async function clearUserCache() {
    await invalidateUserCache()
}
