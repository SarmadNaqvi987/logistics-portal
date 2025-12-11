export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "12.2.3 (519615d)"
  }
  public: {
    Tables: {
      admin_company_assignments: {
        Row: {
          assigned_at: string
          company_id: string
          user_id: string
        }
        Insert: {
          assigned_at?: string
          company_id: string
          user_id: string
        }
        Update: {
          assigned_at?: string
          company_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_company_assignments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_company_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      archive_invoices: {
        Row: {
          archived_at: string
          cheque_date: string | null
          cheque_number: string | null
          company_id: string | null
          created_at: string | null
          created_by: string
          id: string
          invoice_number: string
          status: string | null
          total_amount: number | null
          total_paid: number | null
          total_shipments: number | null
        }
        Insert: {
          archived_at?: string
          cheque_date?: string | null
          cheque_number?: string | null
          company_id?: string | null
          created_at?: string | null
          created_by: string
          id: string
          invoice_number: string
          status?: string | null
          total_amount?: number | null
          total_paid?: number | null
          total_shipments?: number | null
        }
        Update: {
          archived_at?: string
          cheque_date?: string | null
          cheque_number?: string | null
          company_id?: string | null
          created_at?: string | null
          created_by?: string
          id?: string
          invoice_number?: string
          status?: string | null
          total_amount?: number | null
          total_paid?: number | null
          total_shipments?: number | null
        }
        Relationships: []
      }
      archive_orders: {
        Row: {
          archived_at: string
          booking_date: string | null
          cod_amount: number | null
          company_id: string | null
          consignee_address: string | null
          consignee_city: string | null
          consignee_name: string | null
          consignee_phone: string | null
          deleted_at: string | null
          id: string
          invoice_id: string | null
          invoice_number: string | null
          order_id: string | null
          payment_id: string | null
          payment_status: string | null
          status: string | null
          total_weight: number | null
          tracking_id: string | null
        }
        Insert: {
          archived_at?: string
          booking_date?: string | null
          cod_amount?: number | null
          company_id?: string | null
          consignee_address?: string | null
          consignee_city?: string | null
          consignee_name?: string | null
          consignee_phone?: string | null
          deleted_at?: string | null
          id: string
          invoice_id?: string | null
          invoice_number?: string | null
          order_id?: string | null
          payment_id?: string | null
          payment_status?: string | null
          status?: string | null
          total_weight?: number | null
          tracking_id?: string | null
        }
        Update: {
          archived_at?: string
          booking_date?: string | null
          cod_amount?: number | null
          company_id?: string | null
          consignee_address?: string | null
          consignee_city?: string | null
          consignee_name?: string | null
          consignee_phone?: string | null
          deleted_at?: string | null
          id?: string
          invoice_id?: string | null
          invoice_number?: string | null
          order_id?: string | null
          payment_id?: string | null
          payment_status?: string | null
          status?: string | null
          total_weight?: number | null
          tracking_id?: string | null
        }
        Relationships: []
      }
      companies: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          invoice_prefix: string | null
          name: string
          order_prefix: string | null
        }
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_prefix?: string | null
          name: string
          order_prefix?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_prefix?: string | null
          name?: string
          order_prefix?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "companies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_submissions: {
        Row: {
          created_at: string | null
          email: string
          id: string
          message: string
          name: string
          notes: string | null
          phone: string | null
          status: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          email: string
          id?: string
          message: string
          name: string
          notes?: string | null
          phone?: string | null
          status?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          id?: string
          message?: string
          name?: string
          notes?: string | null
          phone?: string | null
          status?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      counters: {
        Row: {
          company_id: string | null
          current_value: number
          id: string
          name: string
          updated_at: string | null
        }
        Insert: {
          company_id?: string | null
          current_value?: number
          id?: string
          name: string
          updated_at?: string | null
        }
        Update: {
          company_id?: string | null
          current_value?: number
          id?: string
          name?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      invoices: {
        Row: {
          cheque_date: string | null
          cheque_number: string | null
          company_id: string | null
          created_at: string | null
          created_by: string
          id: string
          invoice_number: string
          status: string
          total_amount: number
          total_paid: number
          total_shipments: number
        }
        Insert: {
          cheque_date?: string | null
          cheque_number?: string | null
          company_id?: string | null
          created_at?: string | null
          created_by: string
          id?: string
          invoice_number: string
          status?: string
          total_amount?: number
          total_paid?: number
          total_shipments?: number
        }
        Update: {
          cheque_date?: string | null
          cheque_number?: string | null
          company_id?: string | null
          created_at?: string | null
          created_by?: string
          id?: string
          invoice_number?: string
          status?: string
          total_amount?: number
          total_paid?: number
          total_shipments?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          company_id: string | null
          created_at: string
          id: string
          order_id: string
          product_description: string
          product_detail: string | null
          quantity: number
          weight: number
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          id: string
          order_id: string
          product_description: string
          product_detail?: string | null
          quantity: number
          weight: number
        }
        Update: {
          company_id?: string | null
          created_at?: string
          id?: string
          order_id?: string
          product_description?: string
          product_detail?: string | null
          quantity?: number
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          booking_date: string
          cod_amount: number
          company_id: string | null
          consignee_address: string
          consignee_city: string
          consignee_name: string
          consignee_phone: string
          created_at: string
          id: string
          invoice_id: string | null
          invoice_number: string | null
          order_id: string | null
          payment_id: string | null
          payment_status: string
          reason: string | null
          status: string
          total_weight: number
          tracking_id: string | null
          tracking_number: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          booking_date: string
          cod_amount: number
          company_id?: string | null
          consignee_address: string
          consignee_city: string
          consignee_name: string
          consignee_phone: string
          created_at?: string
          id: string
          invoice_id?: string | null
          invoice_number?: string | null
          order_id?: string | null
          payment_id?: string | null
          payment_status: string
          reason?: string | null
          status: string
          total_weight: number
          tracking_id?: string | null
          tracking_number?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          booking_date?: string
          cod_amount?: number
          company_id?: string | null
          consignee_address?: string
          consignee_city?: string
          consignee_name?: string
          consignee_phone?: string
          created_at?: string
          id?: string
          invoice_id?: string | null
          invoice_number?: string | null
          order_id?: string | null
          payment_id?: string | null
          payment_status?: string
          reason?: string | null
          status?: string
          total_weight?: number
          tracking_id?: string | null
          tracking_number?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_history: {
        Row: {
          cheque_date: string | null
          cheque_number: string | null
          company_id: string | null
          created_at: string | null
          created_by: string
          id: string
          invoice_id: string
          payment_amount: number
          payment_date: string
          updated_at: string | null
        }
        Insert: {
          cheque_date?: string | null
          cheque_number?: string | null
          company_id?: string | null
          created_at?: string | null
          created_by: string
          id?: string
          invoice_id: string
          payment_amount: number
          payment_date?: string
          updated_at?: string | null
        }
        Update: {
          cheque_date?: string | null
          cheque_number?: string | null
          company_id?: string | null
          created_at?: string | null
          created_by?: string
          id?: string
          invoice_id?: string
          payment_amount?: number
          payment_date?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_history_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_history_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_history_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      pending_order_changes: {
        Row: {
          comments: string | null
          company_id: string | null
          id: string
          new_data: Json
          order_id: string
          original_data: Json
          requested_at: string | null
          requested_by: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        Insert: {
          comments?: string | null
          company_id?: string | null
          id?: string
          new_data: Json
          order_id: string
          original_data: Json
          requested_at?: string | null
          requested_by: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          comments?: string | null
          company_id?: string | null
          id?: string
          new_data?: Json
          order_id?: string
          original_data?: Json
          requested_at?: string | null
          requested_by?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pending_order_changes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pending_order_changes_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pending_order_changes_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pending_order_changes_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      pending_order_item_changes: {
        Row: {
          action: string
          company_id: string | null
          id: string
          new_data: Json | null
          order_item_id: string | null
          original_data: Json | null
          pending_order_change_id: string
        }
        Insert: {
          action: string
          company_id?: string | null
          id?: string
          new_data?: Json | null
          order_item_id?: string | null
          original_data?: Json | null
          pending_order_change_id: string
        }
        Update: {
          action?: string
          company_id?: string | null
          id?: string
          new_data?: Json | null
          order_item_id?: string | null
          original_data?: Json | null
          pending_order_change_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pending_order_item_changes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pending_order_item_changes_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pending_order_item_changes_pending_order_change_id_fkey"
            columns: ["pending_order_change_id"]
            isOneToOne: false
            referencedRelation: "pending_order_changes"
            referencedColumns: ["id"]
          },
        ]
      }
      rider_assignments: {
        Row: {
          completed_by: string | null
          completed_by_role: string | null
          created_at: string
          id: string
          last_scan_event_id: string | null
          order_id: string
          rider_id: string
          scheduled_date: string
          sequence: number
          status: string
          status_locked_at: string | null
          status_locked_reason: string | null
          updated_at: string
        }
        Insert: {
          completed_by?: string | null
          completed_by_role?: string | null
          created_at?: string
          id?: string
          last_scan_event_id?: string | null
          order_id: string
          rider_id: string
          scheduled_date: string
          sequence: number
          status?: string
          status_locked_at?: string | null
          status_locked_reason?: string | null
          updated_at?: string
        }
        Update: {
          completed_by?: string | null
          completed_by_role?: string | null
          created_at?: string
          id?: string
          last_scan_event_id?: string | null
          order_id?: string
          rider_id?: string
          scheduled_date?: string
          sequence?: number
          status?: string
          status_locked_at?: string | null
          status_locked_reason?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rider_assignments_completed_by_fkey"
            columns: ["completed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rider_assignments_last_scan_event_id_fkey"
            columns: ["last_scan_event_id"]
            isOneToOne: false
            referencedRelation: "rider_scan_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rider_assignments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rider_assignments_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      rider_cash_collection_items: {
        Row: {
          assignment_id: string
          cod_amount: number
          collection_id: string
          created_at: string | null
          id: string
          order_id: string
        }
        Insert: {
          assignment_id: string
          cod_amount?: number
          collection_id: string
          created_at?: string | null
          id?: string
          order_id: string
        }
        Update: {
          assignment_id?: string
          cod_amount?: number
          collection_id?: string
          created_at?: string | null
          id?: string
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rider_cash_collection_items_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: true
            referencedRelation: "rider_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rider_cash_collection_items_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "rider_cash_collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rider_cash_collection_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      rider_cash_collections: {
        Row: {
          amount_collected: number
          collected_at: string | null
          collected_by: string | null
          collection_date: string
          collection_notes: string | null
          company_id: string | null
          created_at: string | null
          delivered_orders: number
          id: string
          rider_id: string
          status: string
          total_cod_amount: number
          total_orders: number
          updated_at: string | null
        }
        Insert: {
          amount_collected?: number
          collected_at?: string | null
          collected_by?: string | null
          collection_date: string
          collection_notes?: string | null
          company_id?: string | null
          created_at?: string | null
          delivered_orders?: number
          id?: string
          rider_id: string
          status?: string
          total_cod_amount?: number
          total_orders?: number
          updated_at?: string | null
        }
        Update: {
          amount_collected?: number
          collected_at?: string | null
          collected_by?: string | null
          collection_date?: string
          collection_notes?: string | null
          company_id?: string | null
          created_at?: string | null
          delivered_orders?: number
          id?: string
          rider_id?: string
          status?: string
          total_cod_amount?: number
          total_orders?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rider_cash_collections_collected_by_fkey"
            columns: ["collected_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rider_cash_collections_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rider_cash_collections_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      rider_profiles: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          bike_registration_number: string
          cnic_address: string
          cnic_number: string
          date_of_birth: string
          declaration_confirmed: boolean
          driving_license_number: string | null
          emergency_contact_name: string
          emergency_contact_phone: string
          emergency_contact_relation: string
          id: string
          name: string
          phone: string
          rejection_reason: string | null
          status: string
          submitted_at: string
          user_id: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          bike_registration_number: string
          cnic_address: string
          cnic_number: string
          date_of_birth: string
          declaration_confirmed?: boolean
          driving_license_number?: string | null
          emergency_contact_name: string
          emergency_contact_phone: string
          emergency_contact_relation: string
          id?: string
          name: string
          phone: string
          rejection_reason?: string | null
          status?: string
          submitted_at?: string
          user_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          bike_registration_number?: string
          cnic_address?: string
          cnic_number?: string
          date_of_birth?: string
          declaration_confirmed?: boolean
          driving_license_number?: string | null
          emergency_contact_name?: string
          emergency_contact_phone?: string
          emergency_contact_relation?: string
          id?: string
          name?: string
          phone?: string
          rejection_reason?: string | null
          status?: string
          submitted_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rider_profiles_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rider_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      rider_scan_events: {
        Row: {
          assignment_id: string
          created_at: string
          id: string
          metadata: Json | null
          order_id: string
          rider_id: string
          scan_type: string
          scanned_at: string
          status_after_scan: string
        }
        Insert: {
          assignment_id: string
          created_at?: string
          id?: string
          metadata?: Json | null
          order_id: string
          rider_id: string
          scan_type: string
          scanned_at: string
          status_after_scan: string
        }
        Update: {
          assignment_id?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          order_id?: string
          rider_id?: string
          scan_type?: string
          scanned_at?: string
          status_after_scan?: string
        }
        Relationships: [
          {
            foreignKeyName: "rider_scan_events_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "rider_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rider_scan_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rider_scan_events_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      shipper_advice_history: {
        Row: {
          advice: string
          company_id: string | null
          created_at: string
          id: string
          order_id: string
          updated_by: string
        }
        Insert: {
          advice: string
          company_id?: string | null
          created_at?: string
          id: string
          order_id: string
          updated_by: string
        }
        Update: {
          advice?: string
          company_id?: string | null
          created_at?: string
          id?: string
          order_id?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "shipper_advice_history_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipper_advice_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipper_advice_history_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      status_history: {
        Row: {
          company_id: string | null
          created_at: string
          id: string
          order_id: string
          status: string
          updated_by: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          id: string
          order_id: string
          status: string
          updated_by: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          id?: string
          order_id?: string
          status?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "status_history_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "status_history_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_companies: {
        Row: {
          company_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_companies_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_companies_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          active: boolean
          company_id: string | null
          created_at: string
          email: string
          id: string
          name: string
          role: string
        }
        Insert: {
          active?: boolean
          company_id?: string | null
          created_at?: string
          email: string
          id: string
          name: string
          role?: string
        }
        Update: {
          active?: boolean
          company_id?: string | null
          created_at?: string
          email?: string
          id?: string
          name?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "users_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      archive_invoice_data: {
        Args: { target_invoice_id: string }
        Returns: undefined
      }
      cleanup_archives: { Args: never; Returns: undefined }
      company_code_from_name: {
        Args: { company_name: string }
        Returns: string
      }
      export_data_by_date_range: {
        Args: { end_date: string; start_date: string }
        Returns: Json
      }
      export_nested_invoices_with_users:
        | {
            Args: { company_id: string; end_date: string; start_date: string }
            Returns: Json
          }
        | { Args: { end_date: string; start_date: string }; Returns: Json }
      find_orders_by_phone_and_date: {
        Args: { from_date: string; phone: string; to_date: string }
        Returns: {
          booking_date: string
          cod_amount: number
          company_id: string | null
          consignee_address: string
          consignee_city: string
          consignee_name: string
          consignee_phone: string
          created_at: string
          id: string
          invoice_id: string | null
          invoice_number: string | null
          order_id: string | null
          payment_id: string | null
          payment_status: string
          reason: string | null
          status: string
          total_weight: number
          tracking_id: string | null
          tracking_number: string | null
          updated_at: string
          updated_by: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      generate_company_invoice_number:
        | { Args: { company_id: string }; Returns: string }
        | {
            Args: { company_id: string; invoice_prefix?: string }
            Returns: string
          }
      generate_company_order_number:
        | { Args: { company_id: string }; Returns: string }
        | {
            Args: { company_id: string; order_prefix?: string }
            Returns: string
          }
      generate_invoice_number: { Args: never; Returns: string }
      generate_tracking_id: { Args: never; Returns: string }
      get_next_counter_value: {
        Args: { counter_company_id?: string; counter_name: string }
        Returns: number
      }
      get_summary_data:
        | { Args: { company_id: string; timeframe: string }; Returns: Json }
        | { Args: { timeframe: string }; Returns: Json }
      get_summary_data_by_date_range:
        | {
            Args: { company_id: string; end_date: string; start_date: string }
            Returns: Json
          }
        | { Args: { end_date: string; start_date: string }; Returns: Json }
        | { Args: { end_date: string; start_date: string }; Returns: Json }
      is_admin: { Args: never; Returns: boolean }
      lock_overdue_rider_assignments: {
        Args: { target_date?: string }
        Returns: undefined
      }
      nested_invoice_export: {
        Args: { end_date: string; start_date: string }
        Returns: Json
      }
      preview_invoice_amount_changes: {
        Args: never
        Returns: {
          active_orders_count: number
          cancelled_orders_count: number
          current_status: string
          current_total_amount: number
          current_total_paid: number
          invoice_id: string
          invoice_number: string
          new_status: string
          new_total_amount: number
          new_total_paid: number
        }[]
      }
      recalculate_all_invoice_totals: {
        Args: never
        Returns: {
          invoice_id: string
          new_status: string
          new_total_amount: number
          old_status: string
          old_total_amount: number
        }[]
      }
      recalculate_invoice_amounts: {
        Args: never
        Returns: {
          invoice_id: string
          new_total_amount: number
          new_total_paid: number
          old_total_amount: number
          old_total_paid: number
          updated: boolean
        }[]
      }
      restore_archived_invoice: {
        Args: { archive_invoice_id: string }
        Returns: undefined
      }
      update_invoice_amounts_for_cancelled_orders: {
        Args: never
        Returns: number
      }
      user_company_id: { Args: never; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
