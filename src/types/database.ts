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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      addresses: {
        Row: {
          address_line: string
          city: string
          created_at: string
          district: string | null
          id: string
          is_default: boolean
          label: string
          location: unknown
          phone: string
          province: string | null
          recipient_name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address_line: string
          city: string
          created_at?: string
          district?: string | null
          id?: string
          is_default?: boolean
          label?: string
          location: unknown
          phone: string
          province?: string | null
          recipient_name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          address_line?: string
          city?: string
          created_at?: string
          district?: string | null
          id?: string
          is_default?: boolean
          label?: string
          location?: unknown
          phone?: string
          province?: string | null
          recipient_name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "addresses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_roles: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          permissions: NonNullable<Json>
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id: string
          name: string
          permissions?: NonNullable<Json>
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          permissions?: NonNullable<Json>
          sort_order?: number
        }
        Relationships: []
      }
      admin_settings: {
        Row: {
          category: string
          created_at: string
          description: string | null
          is_public: boolean
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          description?: string | null
          is_public?: boolean
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          is_public?: boolean
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          actor_role: string | null
          created_at: string
          id: string
          ip_address: unknown
          metadata: NonNullable<Json>
          new_values: Json | null
          old_values: Json | null
          resource_id: string | null
          resource_type: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_role?: string | null
          created_at?: string
          id?: string
          ip_address?: unknown
          metadata?: NonNullable<Json>
          new_values?: Json | null
          old_values?: Json | null
          resource_id?: string | null
          resource_type: string
          user_agent?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_role?: string | null
          created_at?: string
          id?: string
          ip_address?: unknown
          metadata?: NonNullable<Json>
          new_values?: Json | null
          old_values?: Json | null
          resource_id?: string | null
          resource_type?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cart_items: {
        Row: {
          cart_id: string
          created_at: string
          id: string
          product_id: string
          quantity: number
          unit_price: number
          updated_at: string
          vendor_product_id: string
        }
        ComputedFields: never
        Insert: {
          cart_id: string
          created_at?: string
          id?: string
          product_id: string
          quantity: number
          unit_price: number
          updated_at?: string
          vendor_product_id: string
        }
        Update: {
          cart_id?: string
          created_at?: string
          id?: string
          product_id?: string
          quantity?: number
          unit_price?: number
          updated_at?: string
          vendor_product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_cart_id_fkey"
            columns: ["cart_id"]
            isOneToOne: false
            referencedRelation: "carts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_vendor_product_id_fkey"
            columns: ["vendor_product_id"]
            isOneToOne: false
            referencedRelation: "vendor_products"
            referencedColumns: ["id"]
          },
        ]
      }
      carts: {
        Row: {
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "carts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          parent_id: string | null
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          parent_id?: string | null
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      commissions: {
        Row: {
          commission_amount: number
          created_at: string
          id: string
          order_id: string
          paid_at: string | null
          payout_reference: string | null
          rate_snapshot: number
          status: Database["public"]["Enums"]["commission_status"]
          subtotal_snapshot: number
          vendor_id: string
          vendor_payout: number
        }
        ComputedFields: never
        Insert: {
          commission_amount: number
          created_at?: string
          id?: string
          order_id: string
          paid_at?: string | null
          payout_reference?: string | null
          rate_snapshot: number
          status?: Database["public"]["Enums"]["commission_status"]
          subtotal_snapshot: number
          vendor_id: string
          vendor_payout: number
        }
        Update: {
          commission_amount?: number
          created_at?: string
          id?: string
          order_id?: string
          paid_at?: string | null
          payout_reference?: string | null
          rate_snapshot?: number
          status?: Database["public"]["Enums"]["commission_status"]
          subtotal_snapshot?: number
          vendor_id?: string
          vendor_payout?: number
        }
        Relationships: [
          {
            foreignKeyName: "commissions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          customer_id: string
          delivery_assignment_id: string | null
          id: string
          last_message_at: string | null
          order_id: string
          rider_id: string | null
          status: string
          updated_at: string
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          delivery_assignment_id?: string | null
          id?: string
          last_message_at?: string | null
          order_id: string
          rider_id?: string | null
          status?: string
          updated_at?: string
          vendor_id: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          delivery_assignment_id?: string | null
          id?: string
          last_message_at?: string | null
          order_id?: string
          rider_id?: string | null
          status?: string
          updated_at?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_delivery_assignment_id_fkey"
            columns: ["delivery_assignment_id"]
            isOneToOne: false
            referencedRelation: "delivery_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "riders"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "conversations_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_assignments: {
        Row: {
          accepted_at: string | null
          delivered_at: string | null
          distance_to_vendor_meters: number | null
          id: string
          offered_at: string
          order_id: string
          picked_up_at: string | null
          rider_id: string | null
          status: Database["public"]["Enums"]["assignment_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          delivered_at?: string | null
          distance_to_vendor_meters?: number | null
          id?: string
          offered_at?: string
          order_id: string
          picked_up_at?: string | null
          rider_id?: string | null
          status?: Database["public"]["Enums"]["assignment_status"]
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          delivered_at?: string | null
          distance_to_vendor_meters?: number | null
          id?: string
          offered_at?: string
          order_id?: string
          picked_up_at?: string | null
          rider_id?: string | null
          status?: Database["public"]["Enums"]["assignment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_assignments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_assignments_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "riders"
            referencedColumns: ["user_id"]
          },
        ]
      }
      delivery_proofs: {
        Row: {
          assignment_id: string
          created_at: string
          created_by: string
          id: string
          notes: string | null
          order_id: string
          photos: NonNullable<Json>
          proof_type: string
          signature: string | null
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          created_at?: string
          created_by: string
          id?: string
          notes?: string | null
          order_id: string
          photos?: NonNullable<Json>
          proof_type: string
          signature?: string | null
        }
        Update: {
          assignment_id?: string
          created_at?: string
          created_by?: string
          id?: string
          notes?: string | null
          order_id?: string
          photos?: NonNullable<Json>
          proof_type?: string
          signature?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_proofs_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "delivery_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_proofs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_proofs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      error_logs: {
        Row: {
          context: Json | null
          created_at: string
          error_type: string
          fingerprint: string | null
          id: number
          ip_address: unknown
          message: string
          resolved: boolean
          resolved_at: string | null
          resolved_by: string | null
          session_id: string | null
          severity: string
          stack_trace: string | null
          tags: Json | null
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          context?: Json | null
          created_at?: string
          error_type: string
          fingerprint?: string | null
          id?: never
          ip_address?: unknown
          message: string
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          session_id?: string | null
          severity: string
          stack_trace?: string | null
          tags?: Json | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          context?: Json | null
          created_at?: string
          error_type?: string
          fingerprint?: string | null
          id?: never
          ip_address?: unknown
          message?: string
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          session_id?: string | null
          severity?: string
          stack_trace?: string | null
          tags?: Json | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "error_logs_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "error_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          created_at: string
          id: string
          product_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_flags: {
        Row: {
          created_at: string
          description: string | null
          enabled: boolean
          key: string
          rollout_percentage: number
          target_roles: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          enabled?: boolean
          key: string
          rollout_percentage?: number
          target_roles?: string[]
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          enabled?: boolean
          key?: string
          rollout_percentage?: number
          target_roles?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      loyalty_points: {
        Row: {
          balance_after: number
          created_at: string
          description: string | null
          id: number
          metadata: Json | null
          order_id: string | null
          points: number
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance_after: number
          created_at?: string
          description?: string | null
          id?: never
          metadata?: Json | null
          order_id?: string | null
          points: number
          type: string
          user_id: string
        }
        Update: {
          balance_after?: number
          created_at?: string
          description?: string | null
          id?: never
          metadata?: Json | null
          order_id?: string | null
          points?: number
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_points_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_points_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_profiles: {
        Row: {
          created_at: string
          orders_count: number
          points: number
          referral_code: string
          referred_by: string | null
          total_spent: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          orders_count?: number
          points?: number
          referral_code?: string
          referred_by?: string | null
          total_spent?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          orders_count?: number
          points?: number
          referral_code?: string
          referred_by?: string | null
          total_spent?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_tiers: {
        Row: {
          benefits: NonNullable<Json>
          created_at: string
          id: string
          min_points: number
          name: string
          points_per_100_npr: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          benefits?: NonNullable<Json>
          created_at?: string
          id: string
          min_points: number
          name: string
          points_per_100_npr?: number
          sort_order?: number
        }
        Update: {
          benefits?: NonNullable<Json>
          created_at?: string
          id?: string
          min_points?: number
          name?: string
          points_per_100_npr?: number
          sort_order?: number
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          is_read: boolean
          message_type: string
          metadata: NonNullable<Json>
          read_at: string | null
          sender_id: string
          sender_role: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          is_read?: boolean
          message_type?: string
          metadata?: NonNullable<Json>
          read_at?: string | null
          sender_id: string
          sender_role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          is_read?: boolean
          message_type?: string
          metadata?: NonNullable<Json>
          read_at?: string | null
          sender_id?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          line_total: number
          order_id: string
          product_name_snapshot: string
          quantity: number
          unit_price_snapshot: number
          unit_snapshot: string
          vendor_product_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          line_total: number
          order_id: string
          product_name_snapshot: string
          quantity: number
          unit_price_snapshot: number
          unit_snapshot: string
          vendor_product_id: string
        }
        Update: {
          created_at?: string
          id?: string
          line_total?: number
          order_id?: string
          product_name_snapshot?: string
          quantity?: number
          unit_price_snapshot?: number
          unit_snapshot?: string
          vendor_product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_vendor_product_id_fkey"
            columns: ["vendor_product_id"]
            isOneToOne: false
            referencedRelation: "vendor_products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          changed_by: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["order_status"] | null
          id: number
          note: string | null
          order_id: string
          to_status: Database["public"]["Enums"]["order_status"]
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: never
          note?: string | null
          order_id: string
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: never
          note?: string | null
          order_id?: string
          to_status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address_id: string | null
          commission_rate_snapshot: number
          created_at: string
          customer_id: string
          delivery_address_snapshot: NonNullable<Json>
          delivery_fee: number
          discount: number
          id: string
          notes: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          address_id?: string | null
          commission_rate_snapshot: number
          created_at?: string
          customer_id: string
          delivery_address_snapshot: NonNullable<Json>
          delivery_fee: number
          discount?: number
          id?: string
          notes?: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status?: Database["public"]["Enums"]["payment_status"]
          status?: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at?: string
          vendor_id: string
        }
        Update: {
          address_id?: string | null
          commission_rate_snapshot?: number
          created_at?: string
          customer_id?: string
          delivery_address_snapshot?: NonNullable<Json>
          delivery_fee?: number
          discount?: number
          id?: string
          notes?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          payment_status?: Database["public"]["Enums"]["payment_status"]
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          total?: number
          updated_at?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_address_id_fkey"
            columns: ["address_id"]
            isOneToOne: false
            referencedRelation: "addresses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          cash_collected_at: string | null
          cash_collected_by: string | null
          created_at: string
          currency: string
          id: string
          idempotency_key: string | null
          method: Database["public"]["Enums"]["payment_method"]
          order_id: string
          provider_payload: Json | null
          provider_reference: string | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          cash_collected_at?: string | null
          cash_collected_by?: string | null
          created_at?: string
          currency?: string
          id?: string
          idempotency_key?: string | null
          method: Database["public"]["Enums"]["payment_method"]
          order_id: string
          provider_payload?: Json | null
          provider_reference?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Update: {
          amount?: number
          cash_collected_at?: string | null
          cash_collected_by?: string | null
          created_at?: string
          currency?: string
          id?: string
          idempotency_key?: string | null
          method?: Database["public"]["Enums"]["payment_method"]
          order_id?: string
          provider_payload?: Json | null
          provider_reference?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_cash_collected_by_fkey"
            columns: ["cash_collected_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      performance_metrics: {
        Row: {
          created_at: string
          id: number
          metadata: Json | null
          method: string | null
          metric_type: string
          name: string
          session_id: string | null
          status_code: number | null
          unit: string
          url: string | null
          user_id: string | null
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          metadata?: Json | null
          method?: string | null
          metric_type: string
          name: string
          session_id?: string | null
          status_code?: number | null
          unit?: string
          url?: string | null
          user_id?: string | null
          value: number
        }
        Update: {
          created_at?: string
          id?: never
          metadata?: Json | null
          method?: string | null
          metric_type?: string
          name?: string
          session_id?: string | null
          status_code?: number | null
          unit?: string
          url?: string | null
          user_id?: string | null
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "performance_metrics_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      product_images: {
        Row: {
          alt_text: string | null
          created_at: string
          id: string
          image_url: string
          product_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          created_at?: string
          id?: string
          image_url: string
          product_id: string
          sort_order?: number
        }
        Update: {
          alt_text?: string | null
          created_at?: string
          id?: string
          image_url?: string
          product_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          brand: string | null
          category_id: string | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          model: string | null
          name: string
          slug: string
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          category_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          model?: string | null
          name: string
          slug: string
          unit?: string
          updated_at?: string
        }
        Update: {
          brand?: string | null
          category_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          model?: string | null
          name?: string
          slug?: string
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          admin_role: string | null
          created_at: string
          full_name: string
          id: string
          phone: string | null
          preferred_language: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_role?: string | null
          created_at?: string
          full_name?: string
          id: string
          phone?: string | null
          preferred_language?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: {
          admin_role?: string | null
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          preferred_language?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_admin_role_fkey"
            columns: ["admin_role"]
            isOneToOne: false
            referencedRelation: "admin_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      push_tokens: {
        Row: {
          app_version: string
          created_at: string
          device_id: string | null
          device_type: string
          id: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_version?: string
          created_at?: string
          device_id?: string | null
          device_type: string
          id?: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          app_version?: string
          created_at?: string
          device_id?: string | null
          device_type?: string
          id?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          completed_at: string | null
          created_at: string
          id: number
          referred_bonus_points: number
          referred_id: string
          referrer_bonus_points: number
          referrer_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: never
          referred_bonus_points?: number
          referred_id: string
          referrer_bonus_points?: number
          referrer_id: string
          status?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: never
          referred_bonus_points?: number
          referred_id?: string
          referrer_bonus_points?: number
          referrer_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          customer_id: string
          id: string
          order_id: string
          product_id: string
          rating: number
          updated_at: string
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          customer_id: string
          id?: string
          order_id: string
          product_id: string
          rating: number
          updated_at?: string
          vendor_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          customer_id?: string
          id?: string
          order_id?: string
          product_id?: string
          rating?: number
          updated_at?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      rider_incentives: {
        Row: {
          created_at: string
          delivery_assignment_id: string
          id: string
          incentive_amount: number
          incentive_rate: number
          margin_amount: number
          order_id: string
          paid_out_at: string | null
          paid_out_by: string | null
          payout_reference: string | null
          rider_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_assignment_id: string
          id?: string
          incentive_amount: number
          incentive_rate?: number
          margin_amount: number
          order_id: string
          paid_out_at?: string | null
          paid_out_by?: string | null
          payout_reference?: string | null
          rider_id: string
          status?: string
        }
        Update: {
          created_at?: string
          delivery_assignment_id?: string
          id?: string
          incentive_amount?: number
          incentive_rate?: number
          margin_amount?: number
          order_id?: string
          paid_out_at?: string | null
          paid_out_by?: string | null
          payout_reference?: string | null
          rider_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "rider_incentives_delivery_assignment_id_fkey"
            columns: ["delivery_assignment_id"]
            isOneToOne: true
            referencedRelation: "delivery_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rider_incentives_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rider_incentives_paid_out_by_fkey"
            columns: ["paid_out_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rider_incentives_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "riders"
            referencedColumns: ["user_id"]
          },
        ]
      }
      rider_location_history: {
        Row: {
          accuracy_meters: number | null
          id: number
          location: unknown
          recorded_at: string
          rider_id: string
        }
        ComputedFields: never
        Insert: {
          accuracy_meters?: number | null
          id?: never
          location: unknown
          recorded_at?: string
          rider_id: string
        }
        Update: {
          accuracy_meters?: number | null
          id?: never
          location?: unknown
          recorded_at?: string
          rider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rider_location_history_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "riders"
            referencedColumns: ["user_id"]
          },
        ]
      }
      riders: {
        Row: {
          application_status: string
          created_at: string
          current_location: unknown
          location_updated_at: string | null
          status: Database["public"]["Enums"]["rider_status"]
          updated_at: string
          user_id: string
          vehicle_type: string | null
        }
        ComputedFields: never
        Insert: {
          application_status?: string
          created_at?: string
          current_location?: unknown
          location_updated_at?: string | null
          status?: Database["public"]["Enums"]["rider_status"]
          updated_at?: string
          user_id: string
          vehicle_type?: string | null
        }
        Update: {
          application_status?: string
          created_at?: string
          current_location?: unknown
          location_updated_at?: string | null
          status?: Database["public"]["Enums"]["rider_status"]
          updated_at?: string
          user_id?: string
          vehicle_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "riders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sentry_config: {
        Row: {
          dsn: string | null
          enable_tracking: boolean
          environment: string
          id: number
          ignored_errors: Json | null
          profiles_sample_rate: number
          release: string | null
          traces_sample_rate: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          dsn?: string | null
          enable_tracking?: boolean
          environment?: string
          id?: number
          ignored_errors?: Json | null
          profiles_sample_rate?: number
          release?: string | null
          traces_sample_rate?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          dsn?: string | null
          enable_tracking?: boolean
          environment?: string
          id?: number
          ignored_errors?: Json | null
          profiles_sample_rate?: number
          release?: string | null
          traces_sample_rate?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sentry_config_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_feedback: {
        Row: {
          created_at: string
          email: string | null
          error_log_id: number | null
          id: number
          message: string
          name: string | null
          screenshot_url: string | null
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          error_log_id?: number | null
          id?: never
          message: string
          name?: string | null
          screenshot_url?: string | null
          status?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          error_log_id?: number | null
          id?: never
          message?: string
          name?: string | null
          screenshot_url?: string | null
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_feedback_error_log_id_fkey"
            columns: ["error_log_id"]
            isOneToOne: false
            referencedRelation: "error_logs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_feedback_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_categories: {
        Row: {
          category_id: string
          created_at: string
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          vendor_id: string
        }
        Update: {
          category_id?: string
          created_at?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_categories_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_notifications: {
        Row: {
          body: string
          data: NonNullable<Json>
          id: string
          order_id: string | null
          push_response: Json | null
          push_sent: boolean
          push_token: string | null
          read_at: string | null
          sent_at: string
          title: string
          type: string
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          data?: NonNullable<Json>
          id?: string
          order_id?: string | null
          push_response?: Json | null
          push_sent?: boolean
          push_token?: string | null
          read_at?: string | null
          sent_at?: string
          title: string
          type: string
          vendor_id: string
        }
        Update: {
          body?: string
          data?: NonNullable<Json>
          id?: string
          order_id?: string | null
          push_response?: Json | null
          push_sent?: boolean
          push_token?: string | null
          read_at?: string | null
          sent_at?: string
          title?: string
          type?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_notifications_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_notifications_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_payout_accounts: {
        Row: {
          account_name: string
          account_number: string
          bank_branch: string | null
          bank_name: string
          created_at: string
          id: string
          pan_number: string | null
          updated_at: string
          vat_number: string | null
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          account_name: string
          account_number: string
          bank_branch?: string | null
          bank_name: string
          created_at?: string
          id?: string
          pan_number?: string | null
          updated_at?: string
          vat_number?: string | null
          vendor_id: string
        }
        Update: {
          account_name?: string
          account_number?: string
          bank_branch?: string | null
          bank_name?: string
          created_at?: string
          id?: string
          pan_number?: string | null
          updated_at?: string
          vat_number?: string | null
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_payout_accounts_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: true
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_product_submissions: {
        Row: {
          admin_note: string | null
          brand: string | null
          category_id: string | null
          created_at: string
          id: string
          model: string | null
          price: number
          product_id: string | null
          product_name: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          stock_quantity: number
          submitted_by: string
          unit: string
          vendor_id: string
          vendor_sku: string | null
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          brand?: string | null
          category_id?: string | null
          created_at?: string
          id?: string
          model?: string | null
          price: number
          product_id?: string | null
          product_name: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          stock_quantity: number
          submitted_by: string
          unit?: string
          vendor_id: string
          vendor_sku?: string | null
        }
        Update: {
          admin_note?: string | null
          brand?: string | null
          category_id?: string | null
          created_at?: string
          id?: string
          model?: string | null
          price?: number
          product_id?: string | null
          product_name?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          stock_quantity?: number
          submitted_by?: string
          unit?: string
          vendor_id?: string
          vendor_sku?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vendor_product_submissions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_product_submissions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_product_submissions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_product_submissions_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_product_submissions_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_products: {
        Row: {
          approval_status: string
          cost_price: number | null
          created_at: string
          currency: string
          id: string
          is_active: boolean
          price: number
          product_id: string
          reserved_quantity: number
          stock_quantity: number
          updated_at: string
          vendor_id: string
          vendor_sku: string | null
        }
        ComputedFields: never
        Insert: {
          approval_status?: string
          cost_price?: number | null
          created_at?: string
          currency?: string
          id?: string
          is_active?: boolean
          price: number
          product_id: string
          reserved_quantity?: number
          stock_quantity?: number
          updated_at?: string
          vendor_id: string
          vendor_sku?: string | null
        }
        Update: {
          approval_status?: string
          cost_price?: number | null
          created_at?: string
          currency?: string
          id?: string
          is_active?: boolean
          price?: number
          product_id?: string
          reserved_quantity?: number
          stock_quantity?: number
          updated_at?: string
          vendor_id?: string
          vendor_sku?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vendor_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_products_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_staff: {
        Row: {
          created_at: string
          id: string
          invited_by: string | null
          is_active: boolean
          staff_role: string
          user_id: string
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invited_by?: string | null
          is_active?: boolean
          staff_role?: string
          user_id: string
          vendor_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invited_by?: string | null
          is_active?: boolean
          staff_role?: string
          user_id?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_staff_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_staff_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_staff_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendors: {
        Row: {
          address_line: string
          base_delivery_fee: number
          city: string
          commission_rate: number | null
          created_at: string
          delivery_radius_meters: number
          description: string | null
          district: string | null
          email: string | null
          estimated_delivery_minutes: number
          id: string
          is_demo: boolean
          location: unknown
          name: string
          opening_hours: NonNullable<Json>
          owner_id: string | null
          phone: string | null
          province: string | null
          slug: string
          status: Database["public"]["Enums"]["vendor_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_line: string
          base_delivery_fee?: number
          city: string
          commission_rate?: number | null
          created_at?: string
          delivery_radius_meters?: number
          description?: string | null
          district?: string | null
          email?: string | null
          estimated_delivery_minutes?: number
          id?: string
          is_demo?: boolean
          location?: unknown
          name: string
          opening_hours?: NonNullable<Json>
          owner_id?: string | null
          phone?: string | null
          province?: string | null
          slug: string
          status?: Database["public"]["Enums"]["vendor_status"]
          updated_at?: string
        }
        Update: {
          address_line?: string
          base_delivery_fee?: number
          city?: string
          commission_rate?: number | null
          created_at?: string
          delivery_radius_meters?: number
          description?: string | null
          district?: string | null
          email?: string | null
          estimated_delivery_minutes?: number
          id?: string
          is_demo?: boolean
          location?: unknown
          name?: string
          opening_hours?: NonNullable<Json>
          owner_id?: string | null
          phone?: string | null
          province?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["vendor_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendors_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      web_push_subscriptions: {
        Row: {
          auth_key: string
          created_at: string
          endpoint: string
          id: string
          p256dh_key: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth_key: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh_key: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth_key?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh_key?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "web_push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_dashboard_charts: {
        Args: Record<PropertyKey, never>
        Returns: {
          order_status: Json
          orders_trend: Json
          revenue: Json
          top_shops: Json
          weekly_comparison: Json
        }[]
      }
      admin_dashboard_metrics: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_process_rider_payout: {
        Args: { p_incentive_id: string; p_reference: string }
        Returns: undefined
      }
      admin_record_vendor_payout: {
        Args: { p_commission_id: string; p_reference: string }
        Returns: undefined
      }
      admin_review_vendor_product: {
        Args: {
          p_admin_note?: string
          p_approve: boolean
          p_submission_id: string
        }
        Returns: string
      }
      admin_set_rider_status: {
        Args: {
          p_rider_id: string
          p_status: Database["public"]["Enums"]["rider_status"]
        }
        Returns: undefined
      }
      admin_set_vendor_product_status: {
        Args: { p_is_active: boolean; p_vendor_product_id: string }
        Returns: undefined
      }
      admin_set_vendor_status: {
        Args: {
          p_status: Database["public"]["Enums"]["vendor_status"]
          p_vendor_id: string
        }
        Returns: undefined
      }
      admin_verify_payment: {
        Args: { p_payment_id: string }
        Returns: undefined
      }
      apply_for_rider: { Args: { p_vehicle_type: string }; Returns: undefined }
      apply_for_vendor_shop: {
        Args: {
          p_address_line: string
          p_city: string
          p_description: string
          p_district: string
          p_email: string
          p_latitude: number
          p_longitude: number
          p_name: string
          p_phone: string
          p_province: string
        }
        Returns: string
      }
      apply_referral_code: {
        Args: { p_referral_code: string; p_referred_id: string }
        Returns: {
          bonus_points: number
          message: string
          referrer_name: string
          success: boolean
        }[]
      }
      assign_admin_role: {
        Args: {
          p_actor_user_id: string
          p_admin_role: string
          p_target_user_id: string
        }
        Returns: undefined
      }
      calculate_commission: {
        Args: { p_order_id: string }
        Returns: {
          commission_amount: number
          commission_rate: number
          vendor_payout: number
        }[]
      }
      calculate_rider_incentive: {
        Args: { p_delivery_assignment_id: string; p_order_id: string }
        Returns: {
          incentive_amount: number
          incentive_rate: number
          margin_amount: number
        }[]
      }
      can_access_financial_order: {
        Args: { p_order_id: string }
        Returns: boolean
      }
      can_access_order: { Args: { p_order_id: string }; Returns: boolean }
      can_manage_vendor_inventory: {
        Args: { p_vendor_id: string }
        Returns: boolean
      }
      can_review_product: {
        Args: { p_product_id: string }
        Returns: {
          can_review: boolean
          reason: string
        }[]
      }
      cancel_pending_order: {
        Args: { p_note?: string; p_order_id: string }
        Returns: undefined
      }
      create_customer_address: {
        Args: {
          p_address_line: string
          p_city: string
          p_district: string
          p_is_default?: boolean
          p_label: string
          p_latitude: number
          p_longitude: number
          p_phone: string
          p_province: string
          p_recipient_name: string
        }
        Returns: string
      }
      create_multi_vendor_orders: {
        Args: {
          p_address_id: string
          p_items: Json
          p_payment_method?: Database["public"]["Enums"]["payment_method"]
        }
        Returns: string[]
      }
      create_order: {
        Args: {
          p_address_id: string
          p_items: Json
          p_payment_method?: Database["public"]["Enums"]["payment_method"]
          p_vendor_id: string
        }
        Returns: string
      }
      create_review: {
        Args: { p_comment?: string; p_product_id: string; p_rating: number }
        Returns: string
      }
      customer_get_order_rider_location: {
        Args: { p_order_id: string }
        Returns: {
          latitude: number
          location_updated_at: string
          longitude: number
        }[]
      }
      dispatch_confirmed_order: {
        Args: { p_order_id: string }
        Returns: string
      }
      dispatch_order_to_nearest_rider: {
        Args: { p_order_id: string }
        Returns: string
      }
      earn_loyalty_points: {
        Args: { p_order_id: string; p_user_id: string }
        Returns: undefined
      }
      get_admin_permissions: { Args: { p_user_id: string }; Returns: Json }
      get_dashboard_charts: {
        Args: { p_user_id: string }
        Returns: {
          order_status: Json
          orders_trend: Json
          revenue: Json
          top_shops: Json
          weekly_comparison: Json
        }[]
      }
      get_dashboard_metrics: {
        Args: { p_user_id: string }
        Returns: {
          pending_orders: number
          today_commission: number
          today_order_value: number
          today_orders: number
        }[]
      }
      get_error_stats: {
        Args: { p_hours?: number; p_severity?: string }
        Returns: {
          count: number
          error_type: string
          latest_occurrence: string
          severity: string
          unique_errors: number
        }[]
      }
      get_loyalty_profile: {
        Args: { p_user_id: string }
        Returns: {
          next_tier_name: string
          next_tier_threshold: number
          orders_count: number
          points: number
          tier_benefits: Json
          tier_id: string
          tier_name: string
          total_spent: number
          user_id: string
        }[]
      }
      get_next_tier: {
        Args: { p_user_id: string }
        Returns: {
          next_tier_id: string
          next_tier_name: string
          next_tier_threshold: number
        }[]
      }
      get_or_create_conversation: {
        Args: {
          p_initiator_id: string
          p_initiator_role: string
          p_order_id: string
        }
        Returns: string
      }
      get_performance_stats: {
        Args: { p_hours?: number; p_metric_type?: string }
        Returns: {
          avg_value: number
          count: number
          max_value: number
          metric_type: string
          min_value: number
          name: string
          p50_value: number
          p95_value: number
          p99_value: number
        }[]
      }
      get_product_review_summary: {
        Args: { p_product_id: string }
        Returns: {
          avg_rating: number
          rating_1: number
          rating_2: number
          rating_3: number
          rating_4: number
          rating_5: number
          total_reviews: number
        }[]
      }
      get_product_reviews: {
        Args: { p_limit?: number; p_offset?: number; p_product_id: string }
        Returns: {
          buyer_avatar: string
          buyer_name: string
          comment: string
          created_at: string
          id: string
          is_verified: boolean
          rating: number
        }[]
      }
      get_unread_message_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_user_tier: {
        Args: { p_user_id: string }
        Returns: {
          benefits: Json
          min_points: number
          points_per_100: number
          tier_id: string
          tier_name: string
        }[]
      }
      has_admin_permission: {
        Args: { p_permission: string; p_user_id: string }
        Returns: boolean
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_admin_user: { Args: { p_user_id: string }; Returns: boolean }
      is_staff_user: { Args: { p_user_id: string }; Returns: boolean }
      is_super_admin: { Args: { p_user_id: string }; Returns: boolean }
      is_vendor_member: { Args: { p_vendor_id: string }; Returns: boolean }
      is_vendor_owner: { Args: { p_vendor_id: string }; Returns: boolean }
      list_admin_users: {
        Args: { p_actor_user_id: string }
        Returns: {
          admin_role: string
          created_at: string
          email: string
          full_name: string
          role_name: string
          user_id: string
        }[]
      }
      log_frontend_error: {
        Args: {
          p_context?: Json
          p_error_type: string
          p_message: string
          p_severity: string
          p_stack_trace?: string
          p_tags?: Json
          p_url?: string
          p_user_agent?: string
        }
        Returns: number
      }
      log_performance_metric: {
        Args: {
          p_metadata?: Json
          p_method?: string
          p_metric_type: string
          p_name: string
          p_status_code?: number
          p_unit?: string
          p_url?: string
          p_value: number
        }
        Returns: number
      }
      mark_messages_read: {
        Args: { p_conversation_id: string }
        Returns: undefined
      }
      redeem_loyalty_points: {
        Args: { p_description?: string; p_points: number; p_user_id: string }
        Returns: {
          message: string
          new_balance: number
          success: boolean
        }[]
      }
      remove_admin_role: {
        Args: { p_actor_user_id: string; p_target_user_id: string }
        Returns: undefined
      }
      resolve_error: {
        Args: { p_error_log_id: number; p_user_id: string }
        Returns: undefined
      }
      review_rider_application: {
        Args: { p_decision: string; p_rider_id: string }
        Returns: undefined
      }
      review_vendor_application: {
        Args: {
          p_commission_rate?: number
          p_decision: Database["public"]["Enums"]["vendor_status"]
          p_vendor_id: string
        }
        Returns: undefined
      }
      rider_accept_assignment: {
        Args: { p_assignment_id: string }
        Returns: undefined
      }
      rider_complete_delivery: {
        Args: {
          p_assignment_id: string
          p_cash_collected: boolean
          p_cod_amount?: number
          p_notes?: string
          p_photos?: Json
          p_signature?: string
        }
        Returns: undefined
      }
      rider_decline_assignment: {
        Args: { p_assignment_id: string }
        Returns: undefined
      }
      rider_get_my_deliveries: {
        Args: Record<PropertyKey, never>
        Returns: {
          assignment_id: string
          assignment_status: Database["public"]["Enums"]["assignment_status"]
          created_at: string
          customer_snapshot: Json
          distance_to_vendor_meters: number
          items_snapshot: Json
          order_id: string
          order_status: Database["public"]["Enums"]["order_status"]
          shop_snapshot: Json
          total: number
        }[]
      }
      rider_set_availability: {
        Args: { p_available: boolean }
        Returns: Database["public"]["Enums"]["rider_status"]
      }
      rider_update_delivery: {
        Args: {
          p_action: string
          p_assignment_id: string
          p_cash_collected?: boolean
        }
        Returns: undefined
      }
      rider_update_location: {
        Args: {
          p_accuracy_meters?: number
          p_latitude: number
          p_longitude: number
        }
        Returns: undefined
      }
      search_nearby_products: {
        Args: {
          p_latitude: number
          p_limit?: number
          p_longitude: number
          p_query: string
          p_radius_meters?: number
        }
        Returns: {
          available_stock: number
          category_slug: string
          distance_meters: number
          estimated_delivery_minutes: number
          in_stock: boolean
          price: number
          product_id: string
          product_name: string
          vendor_id: string
          vendor_name: string
          vendor_product_id: string
        }[]
      }
      search_nearby_vendors: {
        Args: {
          p_latitude: number
          p_limit?: number
          p_longitude: number
          p_radius_meters?: number
        }
        Returns: {
          delivery_fee: number
          distance_meters: number
          estimated_delivery_minutes: number
          vendor_id: string
          vendor_name: string
        }[]
      }
      search_product_suggestions: {
        Args: { p_limit?: number; p_query: string }
        Returns: {
          brand: string
          category_slug: string
          model: string
          product_id: string
          product_name: string
        }[]
      }
      search_products_fulltext: {
        Args: {
          p_category_id?: string
          p_in_stock_only?: boolean
          p_latitude?: number
          p_limit?: number
          p_longitude?: number
          p_max_price?: number
          p_min_price?: number
          p_offset?: number
          p_query: string
          p_radius_meters?: number
        }
        Returns: {
          available_stock: number
          category_slug: string
          distance_meters: number
          estimated_delivery_minutes: number
          in_stock: boolean
          price: number
          product_id: string
          product_name: string
          rank: number
          vendor_id: string
          vendor_name: string
          vendor_product_id: string
        }[]
      }
      send_message: {
        Args: {
          p_content: string
          p_conversation_id: string
          p_message_type?: string
          p_metadata?: Json
        }
        Returns: string
      }
      submit_vendor_product: {
        Args: {
          p_brand?: string
          p_category_id?: string
          p_model?: string
          p_price?: number
          p_product_id?: string
          p_product_name?: string
          p_stock_quantity?: number
          p_unit?: string
          p_vendor_id: string
          p_vendor_sku?: string
        }
        Returns: string
      }
      vendor_customer_retention: {
        Args: { p_months?: number; p_vendor_id: string }
        Returns: {
          cohort_month: string
          new_customers: number
          repeat_customers: number
          repeat_rate: number
        }[]
      }
      vendor_update_order_status: {
        Args: {
          p_next_status: Database["public"]["Enums"]["order_status"]
          p_note?: string
          p_order_id: string
        }
        Returns: undefined
      }
      vendor_upsert_inventory: {
        Args: {
          p_is_active?: boolean
          p_price: number
          p_product_id: string
          p_stock_quantity: number
          p_vendor_id: string
          p_vendor_sku?: string
        }
        Returns: string
      }
    }
    Enums: {
      app_role:
        | "customer"
        | "vendor_owner"
        | "vendor_staff"
        | "rider"
        | "admin"
        | "super_admin"
      assignment_status:
        | "offered"
        | "accepted"
        | "declined"
        | "picked_up"
        | "delivered"
        | "cancelled"
      commission_status: "pending" | "earned" | "paid" | "void"
      order_status:
        | "pending"
        | "confirmed"
        | "preparing"
        | "ready_for_pickup"
        | "picked_up"
        | "out_for_delivery"
        | "delivered"
        | "cancelled"
        | "rejected"
      payment_method: "cash_on_delivery" | "esewa" | "khalti"
      payment_status:
        | "pending"
        | "authorized"
        | "paid"
        | "failed"
        | "refunded"
        | "voided"
      rider_status: "offline" | "available" | "busy" | "suspended"
      vendor_status: "pending" | "active" | "suspended" | "rejected"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "customer",
        "vendor_owner",
        "vendor_staff",
        "rider",
        "admin",
        "super_admin",
      ],
      assignment_status: [
        "offered",
        "accepted",
        "declined",
        "picked_up",
        "delivered",
        "cancelled",
      ],
      commission_status: ["pending", "earned", "paid", "void"],
      order_status: [
        "pending",
        "confirmed",
        "preparing",
        "ready_for_pickup",
        "picked_up",
        "out_for_delivery",
        "delivered",
        "cancelled",
        "rejected",
      ],
      payment_method: ["cash_on_delivery", "esewa", "khalti"],
      payment_status: [
        "pending",
        "authorized",
        "paid",
        "failed",
        "refunded",
        "voided",
      ],
      rider_status: ["offline", "available", "busy", "suspended"],
      vendor_status: ["pending", "active", "suspended", "rejected"],
    },
  },
} as const
