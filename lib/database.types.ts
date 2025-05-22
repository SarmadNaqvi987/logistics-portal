export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export interface Database {
  public: {
    Tables: {
      invoices: {
        Row: {
          id: string
          invoice_number: string
          created_by: string
          created_at: string
          total_shipments: number
          total_amount: number
          total_paid: number
          status: string
          cheque_number: string | null
          cheque_date: string | null
        }
        Insert: {
          id?: string
          invoice_number: string
          created_by: string
          created_at?: string
          total_shipments: number
          total_amount: number
          total_paid?: number
          status?: string
          cheque_number: string | null
          cheque_date: string | null
        }
        Update: {
          id?: string
          invoice_number?: string
          created_by?: string
          created_at?: string
          total_shipments?: number
          total_amount?: number
          total_paid?: number
          status?: string
          cheque_number: string | null
          cheque_date: string | null
        }
      }
      orders: {
        Row: {
          id: string
          order_id: string
          invoice_id: string
          tracking_id: string
          booking_date: string
          consignee_name: string
          consignee_address: string
          consignee_phone: string
          consignee_city: string
          cod_amount: number
          total_weight: number
          status: string
          payment_status: string
          invoice_number: string | null
          payment_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          order_id: string
          invoice_id: string
          tracking_id: string
          booking_date: string
          consignee_name: string
          consignee_address: string
          consignee_phone: string
          consignee_city: string
          cod_amount: number
          total_weight: number
          status: string
          payment_status: string
          invoice_number?: string | null
          payment_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          order_id?: string
          invoice_id?: string
          tracking_id?: string
          booking_date?: string
          consignee_name?: string
          consignee_address?: string
          consignee_phone?: string
          consignee_city?: string
          cod_amount?: number
          total_weight?: number
          status?: string
          payment_status?: string
          invoice_number?: string | null
          payment_id?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      pending_order_changes: {
        Row: {
          id: string
          order_id: string
          original_data: Json
          new_data: Json
          requested_by: string
          requested_at: string
          status: string
          reviewed_by: string | null
          reviewed_at: string | null
          comments: string | null
        }
        Insert: {
          id?: string
          order_id: string
          original_data: Json
          new_data: Json
          requested_by: string
          requested_at?: string
          status?: string
          reviewed_by?: string | null
          reviewed_at?: string | null
          comments?: string | null
        }
        Update: {
          id?: string
          order_id?: string
          original_data?: Json
          new_data?: Json
          requested_by?: string
          requested_at?: string
          status?: string
          reviewed_by?: string | null
          reviewed_at?: string | null
          comments?: string | null
        }
      }
      pending_order_item_changes: {
        Row: {
          id: string
          pending_order_change_id: string
          order_item_id: string | null
          action: string
          original_data: Json | null
          new_data: Json | null
        }
        Insert: {
          id?: string
          pending_order_change_id: string
          order_item_id?: string | null
          action: string
          original_data?: Json | null
          new_data?: Json | null
        }
        Update: {
          id?: string
          pending_order_change_id?: string
          order_item_id?: string | null
          action?: string
          original_data?: Json | null
          new_data?: Json | null
        }
      }
      order_items: {
        Row: {
          id: string
          order_id: string
          product_description: string
          product_detail: string
          quantity: number
          weight: number
          created_at: string
        }
        Insert: {
          id?: string
          order_id: string
          product_detail: string
          product_description: string
          quantity: number
          weight: number
          created_at?: string
        }
        Update: {
          id?: string
          order_id?: string
          product_detail?: string
          product_description?: string
          quantity?: number
          weight?: number
          created_at?: string
        }
      }
      status_history: {
        Row: {
          id: string
          order_id: string
          status: string
          updated_by: string
          created_at: string
        }
        Insert: {
          id?: string
          order_id: string
          status: string
          updated_by: string
          created_at?: string
        }
        Update: {
          id?: string
          order_id?: string
          status?: string
          updated_by?: string
          created_at?: string
        }
      }
      shipper_advice_history: {
        Row: {
          id: string
          order_id: string
          advice: string
          updated_by: string
          created_at: string
        }
        Insert: {
          id?: string
          order_id: string
          advice: string
          updated_by: string
          created_at?: string
        }
        Update: {
          id?: string
          order_id?: string
          advice?: string
          updated_by?: string
          created_at?: string
        }
      }
      users: {
        Row: {
          id: string
          email: string
          name: string
          role: string
          active: boolean
          has_2fa_enabled: boolean
          created_at: string
        }
        Insert: {
          id: string
          email: string
          name: string
          role?: string
          active?: boolean
          has_2fa_enabled?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          email?: string
          name?: string
          role?: string
          active?: boolean
          has_2fa_enabled?: boolean
          created_at?: string
        }
      }
      contact_submissions: {
        Row: {
          id: string
          name: string
          email: string
          phone: string | null
          message: string
          status: string
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          email: string
          phone?: string | null
          message: string
          status?: string
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          email?: string
          phone?: string | null
          message?: string
          status?: string
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      counters: {
        Row: {
          id: string
          name: string
          current_value: number
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          current_value: number
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          current_value?: number
          updated_at?: string
        }
      }
    }
  }
}
