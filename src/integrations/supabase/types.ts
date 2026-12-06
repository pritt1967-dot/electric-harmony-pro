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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      ai_check_log: {
        Row: {
          created_at: string
          fingerprint: string
          id: string
          result: Json | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fingerprint: string
          id?: string
          result?: Json | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          fingerprint?: string
          id?: string
          result?: Json | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      client_reviews: {
        Row: {
          admin_note: string
          consent: boolean
          created_at: string
          id: string
          ip_hash: string
          location: string
          name: string
          photo_path: string
          published_at: string | null
          rating: number
          status: string
          text: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string
          consent?: boolean
          created_at?: string
          id?: string
          ip_hash?: string
          location?: string
          name?: string
          photo_path?: string
          published_at?: string | null
          rating?: number
          status?: string
          text?: string
          updated_at?: string
        }
        Update: {
          admin_note?: string
          consent?: boolean
          created_at?: string
          id?: string
          ip_hash?: string
          location?: string
          name?: string
          photo_path?: string
          published_at?: string | null
          rating?: number
          status?: string
          text?: string
          updated_at?: string
        }
        Relationships: []
      }
      commercial_offers: {
        Row: {
          created_at: string
          estimate_id: string | null
          id: string
          number: string
          snapshot: NonNullable<Json>
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estimate_id?: string | null
          id?: string
          number?: string
          snapshot?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          estimate_id?: string | null
          id?: string
          number?: string
          snapshot?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "commercial_offers_estimate_id_fkey"
            columns: ["estimate_id"]
            isOneToOne: false
            referencedRelation: "estimates"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          created_at: string
          email_norm: string
          id: string
          name: string
          phone_norm: string
          public_token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_norm?: string
          id?: string
          name?: string
          phone_norm?: string
          public_token?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email_norm?: string
          id?: string
          name?: string
          phone_norm?: string
          public_token?: string
          updated_at?: string
        }
        Relationships: []
      }
      estimate_versions: {
        Row: {
          created_at: string
          estimate_id: string
          id: string
          is_approved: boolean
          snapshot: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estimate_id: string
          id?: string
          is_approved?: boolean
          snapshot?: NonNullable<Json>
          version?: number
        }
        Update: {
          created_at?: string
          estimate_id?: string
          id?: string
          is_approved?: boolean
          snapshot?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "estimate_versions_estimate_id_fkey"
            columns: ["estimate_id"]
            isOneToOne: false
            referencedRelation: "estimates"
            referencedColumns: ["id"]
          },
        ]
      }
      estimates: {
        Row: {
          address: string
          approved_at: string | null
          approved_by_name: string
          approved_ip: string
          approved_session: string
          approved_snapshot: Json | null
          created_at: string
          customer_id: string | null
          customer_name: string
          discount_type: string
          discount_value: number
          doc_date: string
          email: string
          id: string
          items: NonNullable<Json>
          note: string
          number: string
          object_name: string
          phone: string
          public_token: string
          status: string
          total: number
          updated_at: string
          valid_until: string
          version: number
          work_period: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          approved_at?: string | null
          approved_by_name?: string
          approved_ip?: string
          approved_session?: string
          approved_snapshot?: Json | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          discount_type?: string
          discount_value?: number
          doc_date?: string
          email?: string
          id?: string
          items?: NonNullable<Json>
          note?: string
          number?: string
          object_name?: string
          phone?: string
          public_token?: string
          status?: string
          total?: number
          updated_at?: string
          valid_until?: string
          version?: number
          work_period?: string
        }
        Update: {
          address?: string
          approved_at?: string | null
          approved_by_name?: string
          approved_ip?: string
          approved_session?: string
          approved_snapshot?: Json | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          discount_type?: string
          discount_value?: number
          doc_date?: string
          email?: string
          id?: string
          items?: NonNullable<Json>
          note?: string
          number?: string
          object_name?: string
          phone?: string
          public_token?: string
          status?: string
          total?: number
          updated_at?: string
          valid_until?: string
          version?: number
          work_period?: string
        }
        Relationships: [
          {
            foreignKeyName: "estimates_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      order_events: {
        Row: {
          actor: string
          created_at: string
          estimate_id: string | null
          from_status: string
          id: string
          kind: string
          message: string
          meta: NonNullable<Json>
          order_id: string | null
          to_status: string
        }
        ComputedFields: never
        Insert: {
          actor?: string
          created_at?: string
          estimate_id?: string | null
          from_status?: string
          id?: string
          kind?: string
          message?: string
          meta?: NonNullable<Json>
          order_id?: string | null
          to_status?: string
        }
        Update: {
          actor?: string
          created_at?: string
          estimate_id?: string | null
          from_status?: string
          id?: string
          kind?: string
          message?: string
          meta?: NonNullable<Json>
          order_id?: string | null
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_events_estimate_id_fkey"
            columns: ["estimate_id"]
            isOneToOne: false
            referencedRelation: "estimates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address: string
          approved_at: string | null
          approved_snapshot: Json | null
          created_at: string
          customer_id: string | null
          customer_name: string
          email: string
          estimate_id: string | null
          estimate_number: string
          estimate_version: number
          id: string
          items: NonNullable<Json>
          note: string
          number: string
          object_name: string
          paid_amount: number
          payment_status: string
          phone: string
          prepayment_percent: number
          status: string
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          approved_at?: string | null
          approved_snapshot?: Json | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          email?: string
          estimate_id?: string | null
          estimate_number?: string
          estimate_version?: number
          id?: string
          items?: NonNullable<Json>
          note?: string
          number?: string
          object_name?: string
          paid_amount?: number
          payment_status?: string
          phone?: string
          prepayment_percent?: number
          status?: string
          total?: number
          updated_at?: string
        }
        Update: {
          address?: string
          approved_at?: string | null
          approved_snapshot?: Json | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          email?: string
          estimate_id?: string | null
          estimate_number?: string
          estimate_version?: number
          id?: string
          items?: NonNullable<Json>
          note?: string
          number?: string
          object_name?: string
          paid_amount?: number
          payment_status?: string
          phone?: string
          prepayment_percent?: number
          status?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_estimate_id_fkey"
            columns: ["estimate_id"]
            isOneToOne: false
            referencedRelation: "estimates"
            referencedColumns: ["id"]
          },
        ]
      }
      panel_designs: {
        Row: {
          created_at: string
          design: Json | null
          id: string
          image: string
          input: NonNullable<Json>
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          design?: Json | null
          id?: string
          image?: string
          input?: NonNullable<Json>
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          design?: Json | null
          id?: string
          image?: string
          input?: NonNullable<Json>
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      panel_schematics: {
        Row: {
          created_at: string
          doc: NonNullable<Json>
          id: string
          object_name: string
          panel_design_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doc?: NonNullable<Json>
          id?: string
          object_name?: string
          panel_design_id?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          doc?: NonNullable<Json>
          id?: string
          object_name?: string
          panel_design_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "panel_schematics_panel_design_id_fkey"
            columns: ["panel_design_id"]
            isOneToOne: false
            referencedRelation: "panel_designs"
            referencedColumns: ["id"]
          },
        ]
      }
      price_change_batches: {
        Row: {
          applied_at: string | null
          backup: NonNullable<Json>
          category: string
          created_at: string
          created_by: string
          direction: string
          id: string
          items: NonNullable<Json>
          percent: number
          restored_at: string | null
          scope: string
          status: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          backup: NonNullable<Json>
          category?: string
          created_at?: string
          created_by: string
          direction: string
          id: string
          items: NonNullable<Json>
          percent: number
          restored_at?: string | null
          scope: string
          status?: string
        }
        Update: {
          applied_at?: string | null
          backup?: NonNullable<Json>
          category?: string
          created_at?: string
          created_by?: string
          direction?: string
          id?: string
          items?: NonNullable<Json>
          percent?: number
          restored_at?: string | null
          scope?: string
          status?: string
        }
        Relationships: []
      }
      price_items: {
        Row: {
          category: string
          comment: string
          created_at: string
          description: string
          id: string
          in_calculator: boolean
          is_public: boolean
          name: string
          price: number
          price_from: boolean
          public_category: string
          sort_order: number
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          comment?: string
          created_at?: string
          description?: string
          id?: string
          in_calculator?: boolean
          is_public?: boolean
          name: string
          price?: number
          price_from?: boolean
          public_category?: string
          sort_order?: number
          unit?: string
          updated_at?: string
        }
        Update: {
          category?: string
          comment?: string
          created_at?: string
          description?: string
          id?: string
          in_calculator?: boolean
          is_public?: boolean
          name?: string
          price?: number
          price_from?: boolean
          public_category?: string
          sort_order?: number
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      project_images: {
        Row: {
          alt: string
          caption: string
          created_at: string
          id: string
          image_url: string
          project_id: string
          sort_order: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          alt?: string
          caption?: string
          created_at?: string
          id?: string
          image_url: string
          project_id: string
          sort_order?: number
          storage_path?: string
        }
        Update: {
          alt?: string
          caption?: string
          created_at?: string
          id?: string
          image_url?: string
          project_id?: string
          sort_order?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_images_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_videos: {
        Row: {
          caption: string
          created_at: string
          file_name: string
          id: string
          mime_type: string
          poster_path: string
          poster_url: string
          project_id: string
          size_bytes: number
          sort_order: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          caption?: string
          created_at?: string
          file_name?: string
          id?: string
          mime_type?: string
          poster_path?: string
          poster_url?: string
          project_id: string
          size_bytes?: number
          sort_order?: number
          storage_path: string
        }
        Update: {
          caption?: string
          created_at?: string
          file_name?: string
          id?: string
          mime_type?: string
          poster_path?: string
          poster_url?: string
          project_id?: string
          size_bytes?: number
          sort_order?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_videos_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          category: string
          city: string
          cost_text: string
          cover_image: string
          created_at: string
          customer_name: string
          description: string
          equipment: string
          id: string
          is_published: boolean
          lights_text: string
          location: string
          notes_text: string
          result_text: string
          seo_description: string
          seo_title: string
          service_slug: string
          slug: string | null
          sort_order: number
          task: string
          title: string
          updated_at: string
          warranty_text: string
          work_date: string | null
          works_done: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          city?: string
          cost_text?: string
          cover_image?: string
          created_at?: string
          customer_name?: string
          description?: string
          equipment?: string
          id?: string
          is_published?: boolean
          lights_text?: string
          location?: string
          notes_text?: string
          result_text?: string
          seo_description?: string
          seo_title?: string
          service_slug?: string
          slug?: string | null
          sort_order?: number
          task?: string
          title?: string
          updated_at?: string
          warranty_text?: string
          work_date?: string | null
          works_done?: string
        }
        Update: {
          category?: string
          city?: string
          cost_text?: string
          cover_image?: string
          created_at?: string
          customer_name?: string
          description?: string
          equipment?: string
          id?: string
          is_published?: boolean
          lights_text?: string
          location?: string
          notes_text?: string
          result_text?: string
          seo_description?: string
          seo_title?: string
          service_slug?: string
          slug?: string | null
          sort_order?: number
          task?: string
          title?: string
          updated_at?: string
          warranty_text?: string
          work_date?: string | null
          works_done?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          created_at: string
          id: string
          name: string
          role: string
          sort_order: number
          text: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          role?: string
          sort_order?: number
          text?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          role?: string
          sort_order?: number
          text?: string
          updated_at?: string
        }
        Relationships: []
      }
      services: {
        Row: {
          created_at: string
          icon: string
          id: string
          sort_order: number
          text: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string
          id?: string
          sort_order?: number
          text?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          icon?: string
          id?: string
          sort_order?: number
          text?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      site_content: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      submissions: {
        Row: {
          comment: string
          created_at: string
          id: string
          name: string
          phone: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comment?: string
          created_at?: string
          id?: string
          name: string
          phone: string
          status?: string
          updated_at?: string
        }
        Update: {
          comment?: string
          created_at?: string
          id?: string
          name?: string
          phone?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      works: {
        Row: {
          created_at: string
          id: string
          image_key: string
          sort_order: number
          text: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_key?: string
          sort_order?: number
          text?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          image_key?: string
          sort_order?: number
          text?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_price_change: {
        Args: { p_id: string; p_restore?: boolean }
        Returns: Json
      }
      approve_public_estimate: {
        Args: {
          p_ip?: string
          p_name?: string
          p_session?: string
          p_token: string
        }
        Returns: Json
      }
      claim_first_admin: { Args: Record<PropertyKey, never>; Returns: string }
      client_review_recent_count: {
        Args: { _ip_hash: string }
        Returns: number
      }
      estimate_customer_token: {
        Args: { p_estimate_token: string }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      normalize_phone: { Args: { p: string }; Returns: string }
      preview_price_change: {
        Args: {
          p_category?: string
          p_direction: string
          p_id: string
          p_ids?: string[]
          p_percent: number
          p_scope: string
        }
        Returns: Json
      }
      public_customer_by_token: { Args: { p_token: string }; Returns: Json }
      public_estimate_by_token: { Args: { p_token: string }; Returns: Json }
      published_client_reviews: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          location: string
          name: string
          photo_path: string
          published_at: string
          rating: number
          text: string
        }[]
      }
      request_public_order_payment: {
        Args: { p_kind?: string; p_token: string }
        Returns: Json
      }
      resolve_customer: {
        Args: {
          p_address: string
          p_email: string
          p_name: string
          p_phone: string
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin"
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
      app_role: ["admin"],
    },
  },
} as const
