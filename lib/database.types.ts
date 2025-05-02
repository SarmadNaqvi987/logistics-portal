export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export interface Database {
  public: {
    Tables: {
      orders: {
        Row: {
          id: string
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
      order_items: {
        Row: {
          id: string
          order_id: string
          product_description: string
          quantity: number
          weight: number
          created_at: string
        }
        Insert: {
          id?: string
          order_id: string
          product_description: string
          quantity: number
          weight: number
          created_at?: string
        }
        Update: {
          id?: string
          order_id?: string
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
          created_at: string
        }
        Insert: {
          id: string
          email: string
          name: string
          role?: string
          active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          email?: string
          name?: string
          role?: string
          active?: boolean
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
    }
  }
}
