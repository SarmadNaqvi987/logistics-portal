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
    status: 'pending' | 'collected' | 'partial'
    collected_by: string | null
    collected_at: string | null
    collection_notes: string | null
    company_id: string | null
    rider_name: string
    rider_email: string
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

    let query = supabaseAdmin
        .from('rider_cash_collections')
        .select(`
      *,
      rider:users!rider_cash_collections_rider_id_fkey(name, email)
    `)
        .eq('status', 'pending')
        .order('collection_date', { ascending: false })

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
        console.error('Failed to fetch pending collections:', error)
        throw new Error('Unable to load pending collections.')
    }

    return (data || []).map((item: any) => ({
        id: item.id,
        rider_id: item.rider_id,
        collection_date: item.collection_date,
        total_orders: item.total_orders,
        delivered_orders: item.delivered_orders,
        total_cod_amount: item.total_cod_amount,
        amount_collected: item.amount_collected,
        status: item.status,
        collected_by: item.collected_by,
        collected_at: item.collected_at,
        collection_notes: item.collection_notes,
        company_id: item.company_id,
        rider_name: item.rider?.name || 'Unknown',
        rider_email: item.rider?.email || '',
    })) as CashCollection[]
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
        .in('status', ['collected', 'partial'])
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

    const { data, error } = await supabaseAdmin
        .from('rider_cash_collection_items')
        .select(`
      *,
      order:orders(tracking_id, tracking_number, consignee_name, consignee_phone)
    `)
        .eq('collection_id', collectionId)

    if (error) {
        console.error('Failed to fetch collection details:', error)
        throw new Error('Unable to load collection details.')
    }

    return (data || []).map((item: any) => ({
        id: item.id,
        assignment_id: item.assignment_id,
        order_id: item.order_id,
        cod_amount: item.cod_amount,
        tracking_id: item.order?.tracking_id || '',
        tracking_number: item.order?.tracking_number || '',
        consignee_name: item.order?.consignee_name || '',
        consignee_phone: item.order?.consignee_phone || '',
    })) as CollectionItem[]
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

    // Fetch the collection to verify total amount
    const { data: collection, error: fetchError } = await supabaseAdmin
        .from('rider_cash_collections')
        .select('total_cod_amount, status')
        .eq('id', collectionId)
        .single()

    if (fetchError || !collection) {
        console.error('Failed to fetch collection:', fetchError)
        throw new Error('Collection not found.')
    }

    if (collection.status !== 'pending') {
        throw new Error('This collection has already been processed.')
    }

    if (amountCollected > collection.total_cod_amount) {
        throw new Error('Amount collected cannot exceed total COD amount.')
    }

    // Determine status based on amount
    let status: 'collected' | 'partial' = 'collected'
    if (amountCollected < collection.total_cod_amount) {
        status = 'partial'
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
        .eq('id', collectionId)

    if (updateError) {
        console.error('Failed to record cash collection:', updateError)
        throw new Error('Unable to record cash collection.')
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
