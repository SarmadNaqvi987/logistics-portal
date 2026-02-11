'use server'

import { revalidatePath } from 'next/cache'

import { getServerUser } from '@/lib/server-auth'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

type CashCollection = {
    id: string
    rider_id: string
    collection_date: string
    total_orders: number
    delivered_orders: number
    total_cod_amount: number
    amount_collected: number
    status: 'pending' | 'collected'
    collected_by: string | null
    collected_at: string | null
    collection_notes: string | null
    company_id: string | null
    rider_name: string
    rider_email: string
    cancelled_orders: number
    reattempted_orders: number
    pending_orders: number
}

type CollectionItem = {
    id: string
    assignment_id: string
    order_id: string
    cod_amount: number
    tracking_id: string
    tracking_number: string
    consignee_name: string
    consignee_phone: string
    status: string
}

export async function fetchPendingCollections(options?: {
    dateFrom?: string
    dateTo?: string
    riderId?: string
    companyId?: string
}) {
    const authData = await getServerUser()
    const user = authData?.user ?? null

    if (!user || !['supervisor', 'admin', 'super_admin'].includes(user.role)) {
        throw new Error('Only supervisors and admins can view cash collections.')
    }

    const { dateFrom, dateTo, riderId, companyId } = options || {}

    // 1. Fetch Assignments for real-time coverage and stats
    let assignmentsQuery = supabaseAdmin
        .from('rider_assignments')
        .select(`
            rider_id,
            scheduled_date,
            status,
            status_locked_reason,
            order:orders(cod_amount),
            rider:users!rider_assignments_rider_id_fkey(name, email, company_id)
        `)

    if (dateFrom) assignmentsQuery = assignmentsQuery.gte('scheduled_date', dateFrom)
    if (dateTo) assignmentsQuery = assignmentsQuery.lte('scheduled_date', dateTo)
    if (riderId) assignmentsQuery = assignmentsQuery.eq('rider_id', riderId)

    const { data: assignments, error: assignmentsError } = await assignmentsQuery

    if (assignmentsError) {
        console.error('Failed to fetch assignments:', assignmentsError)
        throw new Error('Unable to load assignments.')
    }

    // Filter by companyId in memory (since cross-table filtering can be complex)
    const filteredAssignments = companyId
        ? assignments.filter((a: any) => a.rider?.company_id === companyId)
        : assignments

    // 2. Group and Calculate Stats
    const statsMap = new Map<string, any>()
    const getKey = (rid: string, date: string) => `${rid}|${date}`

    filteredAssignments.forEach((a: any) => {
        const key = getKey(a.rider_id, a.scheduled_date)
        if (!statsMap.has(key)) {
            statsMap.set(key, {
                rider_id: a.rider_id,
                collection_date: a.scheduled_date,
                rider_name: a.rider?.name || 'Unknown',
                rider_email: a.rider?.email || '',
                company_id: a.rider?.company_id,
                total_orders: 0,
                delivered_orders: 0,
                cancelled_orders: 0,
                reattempted_orders: 0,
                total_cod_amount: 0
            })
        }

        const stats = statsMap.get(key)
        stats.total_orders++

        if (a.status === 'completed') {
            stats.delivered_orders++
            stats.total_cod_amount += a.order?.cod_amount || 0
        } else if (a.status === 'locked') {
            const r = (a.status_locked_reason || '').toLowerCase()
            if (r.includes('cancel') || r.includes('refused') || r.includes('wrong') || r.includes('fake') || r.includes('return') || r.includes('damage') || r.includes('duplicate')) {
                stats.cancelled_orders++
            } else {
                stats.reattempted_orders++
            }
        }
    })

    // 3. Fetch Existing Collections
    let collectionsQuery = supabaseAdmin
        .from('rider_cash_collections')
        .select(`
             *,
             rider:users!rider_cash_collections_rider_id_fkey(name, email)
        `)
        .order('collection_date', { ascending: false })

    if (dateFrom) collectionsQuery = collectionsQuery.gte('collection_date', dateFrom)
    if (dateTo) collectionsQuery = collectionsQuery.lte('collection_date', dateTo)
    if (riderId) collectionsQuery = collectionsQuery.eq('rider_id', riderId)
    if (companyId) collectionsQuery = collectionsQuery.eq('company_id', companyId)

    const { data: collections, error: collectionsError } = await collectionsQuery

    if (collectionsError) {
        console.error('Failed to fetch pending collections:', collectionsError)
        throw new Error('Unable to load pending collections.')
    }

    // 4. Merge Data
    const result: CashCollection[] = []
    const processedKeys = new Set<string>()

    // Use existing collections first (preserving IDs and notes)
    collections.forEach((item: any) => {
        const key = getKey(item.rider_id, item.collection_date)

        // Prevent duplicate rows for the same rider/date
        if (processedKeys.has(key)) return

        processedKeys.add(key)

        // Only include in the results if it is still pending
        if (item.status === 'pending') {
            const stats = statsMap.get(key)
            if (stats) {
                const pending = stats.total_orders - stats.delivered_orders - stats.cancelled_orders - stats.reattempted_orders
                result.push({
                    ...item,
                    rider_name: item.rider?.name || 'Unknown',
                    rider_email: item.rider?.email || '',
                    total_orders: stats.total_orders,
                    delivered_orders: stats.delivered_orders,
                    cancelled_orders: stats.cancelled_orders,
                    reattempted_orders: stats.reattempted_orders,
                    pending_orders: pending,
                    total_cod_amount: stats.total_cod_amount,
                })
            } else {
                // Collection exists without assignments (unlikely but possible)
                // If no assignments and no money collected, it's a ghost record - likely stale. Filter it out.
                if ((item.amount_collected || 0) > 0) {
                    result.push({
                        id: item.id,
                        rider_id: item.rider_id,
                        collection_date: item.collection_date,
                        total_orders: 0,
                        delivered_orders: 0,
                        total_cod_amount: 0,
                        amount_collected: item.amount_collected || 0,
                        status: item.status,
                        collected_by: item.collected_by,
                        collected_at: item.collected_at,
                        collection_notes: item.collection_notes,
                        company_id: item.company_id,
                        rider_name: item.rider?.name || 'Unknown',
                        rider_email: item.rider?.email || '',
                        cancelled_orders: 0,
                        reattempted_orders: 0,
                        pending_orders: 0
                    })
                }
            }
        }
    })

    // Add virtual collections for assignments without DB record
    statsMap.forEach((stats, key) => {
        if (!processedKeys.has(key)) {
            const pending = stats.total_orders - stats.delivered_orders - stats.cancelled_orders - stats.reattempted_orders
            // We use a virtual ID format: "virtual|<rider_id>|<date>"
            const virtualId = `virtual|${stats.rider_id}|${stats.collection_date}`

            result.push({
                id: virtualId,
                rider_id: stats.rider_id,
                collection_date: stats.collection_date,
                total_orders: stats.total_orders,
                delivered_orders: stats.delivered_orders,
                total_cod_amount: stats.total_cod_amount,
                amount_collected: 0,
                status: 'pending',
                collected_by: null,
                collected_at: null,
                collection_notes: null,
                company_id: stats.company_id || null,
                rider_name: stats.rider_name,
                rider_email: stats.rider_email,
                cancelled_orders: stats.cancelled_orders,
                reattempted_orders: stats.reattempted_orders,
                pending_orders: pending
            })
        }
    })

    return result.sort((a, b) => b.collection_date.localeCompare(a.collection_date))
}

export async function fetchCollectionHistory(options?: {
    dateFrom?: string
    dateTo?: string
    riderId?: string
    companyId?: string
}) {
    const authData = await getServerUser()
    const user = authData?.user ?? null

    if (!user || !['supervisor', 'admin', 'super_admin'].includes(user.role)) {
        throw new Error('Only supervisors and admins can view collection history.')
    }

    const { dateFrom, dateTo, riderId, companyId } = options || {}

    let query = supabaseAdmin
        .from('rider_cash_collections')
        .select(`
      *,
      rider:users!rider_cash_collections_rider_id_fkey(name, email),
      collector:users!rider_cash_collections_collected_by_fkey(name, email)
    `)
        .in('status', ['collected'])
        .order('collected_at', { ascending: false })

    if (dateFrom) {
        query = query.gte('collection_date', dateFrom)
    }

    if (dateTo) {
        query = query.lte('collection_date', dateTo)
    }

    if (riderId) {
        query = query.eq('rider_id', riderId)
    }

    if (companyId) {
        query = query.eq('company_id', companyId)
    }

    const { data, error } = await query

    if (error) {
        console.error('Failed to fetch collection history:', error)
        throw new Error('Unable to load collection history.')
    }

    return (data || []).map((item: any) => ({
        ...item,
        rider_name: item.rider?.name || 'Unknown',
        rider_email: item.rider?.email || '',
        collector_name: item.collector?.name || 'Unknown',
        collector_email: item.collector?.email || '',
    }))
}

export async function fetchCollectionDetails(collectionId: string) {
    const authData = await getServerUser()
    const user = authData?.user ?? null

    if (!user || !['supervisor', 'admin', 'super_admin'].includes(user.role)) {
        throw new Error('Only supervisors and admins can view collection details.')
    }

    let riderId = ''
    let collectionDate = ''

    if (collectionId.startsWith('virtual|')) {
        const parts = collectionId.split('|')
        if (parts.length === 3) {
            riderId = parts[1]
            collectionDate = parts[2]
        } else {
            throw new Error('Invalid virtual collection ID')
        }
    } else {
        // 1. Get collection metadata
        const { data: collection, error: collectionError } = await supabaseAdmin
            .from('rider_cash_collections')
            .select('rider_id, collection_date')
            .eq('id', collectionId)
            .single()

        if (collectionError || !collection) {
            console.error('Failed to fetch collection metadata:', collectionError)
            throw new Error('Collection not found.')
        }
        riderId = collection.rider_id
        collectionDate = collection.collection_date
    }

    // 2. Fetch all assignments for this rider on this date
    const { data, error } = await supabaseAdmin
        .from('rider_assignments')
        .select(`
            id,
            status,
            status_locked_reason,
            sequence,
            order:orders(id, tracking_id, tracking_number, consignee_name, consignee_phone, status, cod_amount)
        `)
        .eq('rider_id', riderId)
        .eq('scheduled_date', collectionDate)
        .order('sequence', { ascending: true })

    if (error) {
        console.error('Failed to fetch assignments for collection:', error)
        throw new Error('Unable to load assignments.')
    }

    // 3. Map to CollectionItem
    return (data || []).map((assignment: any) => {
        let status = 'Unknown'
        // Logic to determine display status
        if (assignment.status === 'completed') {
            status = 'Delivered'
        } else if (assignment.status === 'locked') {
            const reason = (assignment.status_locked_reason || '').toLowerCase()
            if (reason.includes("cancel") || reason.includes("refused") || reason.includes("wrong") || reason.includes("fake") || reason.includes("return") || reason.includes("damage") || reason.includes("duplicate")) {
                status = 'Cancelled'
            } else {
                status = 'Re Attempt'
            }
        } else if (assignment.status === 'queued') {
            status = 'Queued'
        } else if (assignment.status === 'in_progress') {
            status = 'In Progress'
        } else {
            status = assignment.status
        }

        return {
            id: assignment.id, // Using assignment ID as unique key
            assignment_id: assignment.id,
            order_id: assignment.order?.id,
            cod_amount: assignment.order?.cod_amount || 0,
            tracking_id: assignment.order?.tracking_id || '',
            tracking_number: assignment.order?.tracking_number || '',
            consignee_name: assignment.order?.consignee_name || '',
            consignee_phone: assignment.order?.consignee_phone || '',
            status: status,
        }
    }) as CollectionItem[]
}

export async function recordCashCollection(options: {
    collectionId: string
    amountCollected: number
    notes?: string
}) {
    const { collectionId, amountCollected, notes } = options

    if (!collectionId) {
        throw new Error('Collection ID is required.')
    }

    if (amountCollected < 0) {
        throw new Error('Amount collected cannot be negative.')
    }

    const authData = await getServerUser()
    const user = authData?.user ?? null

    if (!user || !['supervisor', 'admin', 'super_admin'].includes(user.role)) {
        throw new Error('Only supervisors and admins can record cash collections.')
    }

    let targetCollectionId = collectionId
    let currentTotalCod = 0
    // Variables to hold riderId and collectionDate for post-update logic
    let riderId = ''
    let collectionDate = ''

    if (collectionId.startsWith('virtual|')) {
        const parts = collectionId.split('|')
        if (parts.length !== 3) throw new Error('Invalid virtual ID')

        riderId = parts[1]
        collectionDate = parts[2]

        // 1. Check if a collection ALREADY exists (Pre-check) to prevent duplicates
        const { data: existingCheck } = await supabaseAdmin
            .from('rider_cash_collections')
            .select('id, total_cod_amount, status')
            .eq('rider_id', riderId)
            .eq('collection_date', collectionDate)
            .maybeSingle()

        if (existingCheck) {
            if (existingCheck.status !== 'pending') throw new Error('Collection already processed.')
            targetCollectionId = existingCheck.id
            currentTotalCod = existingCheck.total_cod_amount
        } else {
            // Fetch rider details (company)
            const { data: riderData } = await supabaseAdmin
                .from('users')
                .select('company_id')
                .eq('id', riderId)
                .single()

            // Calculate Total COD from completed assignments
            const { data: assignments } = await supabaseAdmin
                .from('rider_assignments')
                .select(`status, order:orders(cod_amount)`)
                .eq('rider_id', riderId)
                .eq('scheduled_date', collectionDate)
                .eq('status', 'completed')

            const calculatedTotal = (assignments || []).reduce((sum, a: any) => sum + (a.order?.cod_amount || 0), 0)
            currentTotalCod = calculatedTotal

            // Try to insert new collection
            const { data: newCollection, error: createError } = await supabaseAdmin
                .from('rider_cash_collections')
                .insert({
                    rider_id: riderId,
                    collection_date: collectionDate,
                    total_cod_amount: calculatedTotal,
                    amount_collected: 0,
                    status: 'pending',
                    company_id: riderData?.company_id,
                    total_orders: 0, // Triggers might update this, or we set defaults
                    delivered_orders: 0,
                    cancelled_orders: 0,
                    reattempted_orders: 0
                })
                .select()
                .single()

            if (createError) {
                // Handle race condition: check if it exists
                const { data: existing } = await supabaseAdmin
                    .from('rider_cash_collections')
                    .select('id, total_cod_amount, status')
                    .eq('rider_id', riderId)
                    .eq('collection_date', collectionDate)
                    .single()

                if (existing) {
                    if (existing.status !== 'pending') throw new Error('Collection already processed.')
                    targetCollectionId = existing.id
                    currentTotalCod = existing.total_cod_amount
                } else {
                    console.error('Create collection failed:', createError)
                    throw new Error('Unable to create collection record.')
                }
            } else {
                targetCollectionId = newCollection.id
            }
        }

    } else {
        // Normal flow for existing collection
        const { data: collection, error: fetchError } = await supabaseAdmin
            .from('rider_cash_collections')
            .select('id, total_cod_amount, status, rider_id, collection_date')
            .eq('id', collectionId)
            .single()

        if (fetchError || !collection) {
            console.error('Failed to fetch collection:', fetchError)
            throw new Error('Collection not found.')
        }

        if (collection.status !== 'pending') {
            throw new Error('This collection has already been processed.')
        }

        targetCollectionId = collection.id
        riderId = collection.rider_id
        collectionDate = collection.collection_date

        // Recalculate Total COD from completed assignments to ensure freshness
        const { data: assignments } = await supabaseAdmin
            .from('rider_assignments')
            .select(`status, order:orders(cod_amount)`)
            .eq('rider_id', riderId)
            .eq('scheduled_date', collectionDate)
            .eq('status', 'completed')

        const calculatedTotal = (assignments || []).reduce((sum, a: any) => sum + (a.order?.cod_amount || 0), 0)
        currentTotalCod = calculatedTotal

        // Update the stored total if it differs (to keep DB in sync)
        if (collection.total_cod_amount !== calculatedTotal) {
            await supabaseAdmin
                .from('rider_cash_collections')
                .update({ total_cod_amount: calculatedTotal })
                .eq('id', targetCollectionId)
        }
    }
    console.log('Current total COD:', currentTotalCod)
    console.log('Amount collected:', amountCollected)
    if (amountCollected > currentTotalCod) {
        throw new Error('Amount collected cannot exceed total COD amount.')
    }

    // NEW CHECK: Ensure all assignments for this rider and date are finalized
    const { data: allAssignments, error: allAssignmentsError } = await supabaseAdmin
        .from('rider_assignments')
        .select('status')
        .eq('rider_id', riderId)
        .eq('scheduled_date', collectionDate)

    if (allAssignmentsError) {
        console.error('Failed to check assignments for finalization:', allAssignmentsError)
        throw new Error('Unable to verify if all rides are closed.')
    }

    const unfinished = (allAssignments || []).some(a => !['completed', 'locked'].includes(a.status))
    if (unfinished) {
        throw new Error('All rides must be closed (Delivered, Cancelled, or Re-attempted) before cash can be collected.')
    }

    // Determine status (Removing 'partial')
    const status: 'collected' = 'collected'

    // Update ALL pending collections for this rider/date to prevent duplicates
    const { data: pendingCollections } = await supabaseAdmin
        .from('rider_cash_collections')
        .select('id')
        .eq('rider_id', riderId)
        .eq('collection_date', collectionDate)
        .eq('status', 'pending')

    const idsToUpdate = new Set<string>()
    idsToUpdate.add(targetCollectionId)
    if (pendingCollections) {
        pendingCollections.forEach(c => idsToUpdate.add(c.id))
    }

    const { error: updateError } = await supabaseAdmin
        .from('rider_cash_collections')
        .update({
            amount_collected: amountCollected,
            status,
            collected_by: user.id,
            collected_at: new Date().toISOString(),
            collection_notes: notes || null,
            updated_at: new Date().toISOString(),
        })
        .in('id', Array.from(idsToUpdate))

    if (updateError) {
        console.error('Failed to record cash collection:', updateError)
        throw new Error('Unable to record cash collection.')
    }

    // Auto-update orders to 'payment_received' if fully collected
    if (status === 'collected') {
        const { data: assignments } = await supabaseAdmin
            .from('rider_assignments')
            .select('order_id')
            .eq('rider_id', riderId) // We need to ensure we have riderId. For virtual it's extracted, for existing we fetched it.
            .eq('scheduled_date', collectionDate)
            .eq('status', 'completed')

        const orderIds = (assignments || []).map((a: any) => a.order_id).filter(Boolean)

        if (orderIds.length > 0) {
            const { error: orderUpdateError } = await supabaseAdmin
                .from('orders')
                .update({ payment_status: 'Cash' })
                .in('id', orderIds)
                .eq('status', 'Delivered') // Only update if currently delivered

            if (orderUpdateError) {
                console.error('Failed to auto-update orders to payment_received:', orderUpdateError)
                // We don't throw here to avoid rolling back the collection record, but it should be noted.
            }
        }
    }

    revalidatePath('/supervisor/collections')

    return { success: true, status }
}

export async function fetchRidersForFilter() {
    const authData = await getServerUser()
    const user = authData?.user ?? null

    if (!user || !['supervisor', 'admin', 'super_admin'].includes(user.role)) {
        throw new Error('Unauthorized.')
    }

    const { data, error } = await supabaseAdmin
        .from('users')
        .select('id, name, email')
        .eq('role', 'rider')
        .eq('active', true)
        .order('name')

    if (error) {
        console.error('Failed to fetch riders:', error)
        return []
    }

    return data || []
}

