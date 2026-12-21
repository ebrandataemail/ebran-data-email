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
      account_linked_assets: {
        Row: {
          account_reference: string | null
          category: string
          created_at: string
          display_name: string
          email_account_id: string
          id: string
          login_email: string | null
          login_url: string | null
          metadata: NonNullable<Json>
          note: string | null
          owner_name: string | null
          password_enc: string | null
          phone: string | null
          provider: string
          recovery_contact: string | null
          secret_enc: string | null
          security_method: string | null
          status: string
          updated_at: string
          user_id: string
          username: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          account_reference?: string | null
          category: string
          created_at?: string
          display_name: string
          email_account_id: string
          id?: string
          login_email?: string | null
          login_url?: string | null
          metadata?: NonNullable<Json>
          note?: string | null
          owner_name?: string | null
          password_enc?: string | null
          phone?: string | null
          provider: string
          recovery_contact?: string | null
          secret_enc?: string | null
          security_method?: string | null
          status?: string
          updated_at?: string
          user_id: string
          username?: string | null
          website_url?: string | null
        }
        Update: {
          account_reference?: string | null
          category?: string
          created_at?: string
          display_name?: string
          email_account_id?: string
          id?: string
          login_email?: string | null
          login_url?: string | null
          metadata?: NonNullable<Json>
          note?: string | null
          owner_name?: string | null
          password_enc?: string | null
          phone?: string | null
          provider?: string
          recovery_contact?: string | null
          secret_enc?: string | null
          security_method?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          username?: string | null
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "account_linked_assets_email_account_id_fkey"
            columns: ["email_account_id"]
            isOneToOne: false
            referencedRelation: "email_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      ads_assets: {
        Row: {
          account_identifier: string | null
          created_at: string
          description: string | null
          environment: string
          expires_at: string | null
          id: string
          metadata: NonNullable<Json>
          name: string
          platform: string
          project_id: string | null
          status: string
          updated_at: string
          user_id: string
          value_enc: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          account_identifier?: string | null
          created_at?: string
          description?: string | null
          environment?: string
          expires_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          name: string
          platform: string
          project_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          value_enc: string
          website_url?: string | null
        }
        Update: {
          account_identifier?: string | null
          created_at?: string
          description?: string | null
          environment?: string
          expires_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          name?: string
          platform?: string
          project_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          value_enc?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ads_assets_project_owner_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      ai_chat_messages: {
        Row: {
          asset_id: string
          created_at: string
          id: string
          message_id: string
          parts: NonNullable<Json>
          role: string
          seq: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          created_at?: string
          id?: string
          message_id: string
          parts: NonNullable<Json>
          role: string
          seq?: never
          user_id?: string
        }
        Update: {
          asset_id?: string
          created_at?: string
          id?: string
          message_id?: string
          parts?: NonNullable<Json>
          role?: string
          seq?: never
          user_id?: string
        }
        Relationships: []
      }
      client_brand_assets: {
        Row: {
          asset_type: string
          client_id: string
          created_at: string
          file_path: string | null
          id: string
          import_error: string | null
          import_status: string
          imported_at: string | null
          imported_content: NonNullable<Json>
          name: string
          notes: string | null
          user_id: string
          value: string | null
        }
        ComputedFields: never
        Insert: {
          asset_type: string
          client_id: string
          created_at?: string
          file_path?: string | null
          id?: string
          import_error?: string | null
          import_status?: string
          imported_at?: string | null
          imported_content?: NonNullable<Json>
          name: string
          notes?: string | null
          user_id?: string
          value?: string | null
        }
        Update: {
          asset_type?: string
          client_id?: string
          created_at?: string
          file_path?: string | null
          id?: string
          import_error?: string | null
          import_status?: string
          imported_at?: string | null
          imported_content?: NonNullable<Json>
          name?: string
          notes?: string | null
          user_id?: string
          value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_brand_assets_client_owner_fkey"
            columns: ["client_id", "user_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      client_brand_profiles: {
        Row: {
          agency_goals: string | null
          client_id: string
          company_overview: string | null
          created_at: string
          do_rules: string | null
          dont_rules: string | null
          id: string
          important_notes: string | null
          pain_points: string | null
          primary_color: string
          secondary_color: string
          service_priority: string
          tags: string[]
          tone_of_voice: string | null
          updated_at: string
          user_id: string
          vault_notes: string | null
        }
        ComputedFields: never
        Insert: {
          agency_goals?: string | null
          client_id: string
          company_overview?: string | null
          created_at?: string
          do_rules?: string | null
          dont_rules?: string | null
          id?: string
          important_notes?: string | null
          pain_points?: string | null
          primary_color?: string
          secondary_color?: string
          service_priority?: string
          tags?: string[]
          tone_of_voice?: string | null
          updated_at?: string
          user_id?: string
          vault_notes?: string | null
        }
        Update: {
          agency_goals?: string | null
          client_id?: string
          company_overview?: string | null
          created_at?: string
          do_rules?: string | null
          dont_rules?: string | null
          id?: string
          important_notes?: string | null
          pain_points?: string | null
          primary_color?: string
          secondary_color?: string
          service_priority?: string
          tags?: string[]
          tone_of_voice?: string | null
          updated_at?: string
          user_id?: string
          vault_notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_brand_profiles_client_owner_fkey"
            columns: ["client_id", "user_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      client_design_comments: {
        Row: {
          client_id: string
          comment: string
          created_at: string
          id: string
          user_id: string
          version_id: string
          x: number | null
          y: number | null
        }
        ComputedFields: never
        Insert: {
          client_id: string
          comment: string
          created_at?: string
          id?: string
          user_id?: string
          version_id: string
          x?: number | null
          y?: number | null
        }
        Update: {
          client_id?: string
          comment?: string
          created_at?: string
          id?: string
          user_id?: string
          version_id?: string
          x?: number | null
          y?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "client_design_comments_client_owner_fkey"
            columns: ["client_id", "user_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "client_design_comments_version_owner_fkey"
            columns: ["version_id", "user_id"]
            isOneToOne: false
            referencedRelation: "client_design_versions"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      client_design_reviews: {
        Row: {
          client_id: string
          created_at: string
          decision: string
          id: string
          note: string | null
          user_id: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          decision: string
          id?: string
          note?: string | null
          user_id?: string
          version_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          decision?: string
          id?: string
          note?: string | null
          user_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_design_reviews_client_owner_fkey"
            columns: ["client_id", "user_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "client_design_reviews_version_owner_fkey"
            columns: ["version_id", "user_id"]
            isOneToOne: false
            referencedRelation: "client_design_versions"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      client_design_versions: {
        Row: {
          client_id: string
          created_at: string
          file_name: string
          file_path: string
          id: string
          mime_type: string | null
          reviewed_at: string | null
          status: string
          task_id: string | null
          title: string
          user_id: string
          version_label: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          file_name: string
          file_path: string
          id?: string
          mime_type?: string | null
          reviewed_at?: string | null
          status?: string
          task_id?: string | null
          title: string
          user_id?: string
          version_label?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          file_name?: string
          file_path?: string
          id?: string
          mime_type?: string | null
          reviewed_at?: string | null
          status?: string
          task_id?: string | null
          title?: string
          user_id?: string
          version_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_design_versions_client_owner_fkey"
            columns: ["client_id", "user_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "client_design_versions_task_owner_fkey"
            columns: ["task_id", "user_id"]
            isOneToOne: false
            referencedRelation: "client_tasks"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      client_digital_assets: {
        Row: {
          asset_name: string
          asset_type: string
          asset_url: string | null
          client_id: string
          created_at: string
          id: string
          notes: string | null
          owner_email: string | null
          platform: string | null
          user_id: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          asset_name: string
          asset_type?: string
          asset_url?: string | null
          client_id: string
          created_at?: string
          id?: string
          notes?: string | null
          owner_email?: string | null
          platform?: string | null
          user_id?: string
          username?: string | null
        }
        Update: {
          asset_name?: string
          asset_type?: string
          asset_url?: string | null
          client_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          owner_email?: string | null
          platform?: string | null
          user_id?: string
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_digital_assets_client_owner_fkey"
            columns: ["client_id", "user_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      client_documents: {
        Row: {
          client_id: string
          created_at: string
          document_date: string | null
          document_type: string
          expiry_date: string | null
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          mime_type: string | null
          notes: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          document_date?: string | null
          document_type?: string
          expiry_date?: string | null
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          notes?: string | null
          title: string
          user_id?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          document_date?: string | null
          document_type?: string
          expiry_date?: string | null
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          notes?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_documents_client_owner_fkey"
            columns: ["client_id", "user_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      client_source_extractions: {
        Row: {
          asset_id: string
          client_id: string
          created_at: string
          error_message: string | null
          extracted_text: string | null
          file_name: string | null
          id: string
          mime_type: string | null
          normalized_data: NonNullable<Json>
          ocr_engine: string
          ocr_provider: string
          page_count: number | null
          processed_at: string | null
          processing_started_at: string | null
          quality_report: NonNullable<Json>
          reviewed_at: string | null
          status: string
          updated_at: string
          user_id: string
          verified_groups: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          client_id: string
          created_at?: string
          error_message?: string | null
          extracted_text?: string | null
          file_name?: string | null
          id?: string
          mime_type?: string | null
          normalized_data?: NonNullable<Json>
          ocr_engine?: string
          ocr_provider?: string
          page_count?: number | null
          processed_at?: string | null
          processing_started_at?: string | null
          quality_report?: NonNullable<Json>
          reviewed_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          verified_groups?: NonNullable<Json>
        }
        Update: {
          asset_id?: string
          client_id?: string
          created_at?: string
          error_message?: string | null
          extracted_text?: string | null
          file_name?: string | null
          id?: string
          mime_type?: string | null
          normalized_data?: NonNullable<Json>
          ocr_engine?: string
          ocr_provider?: string
          page_count?: number | null
          processed_at?: string | null
          processing_started_at?: string | null
          quality_report?: NonNullable<Json>
          reviewed_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          verified_groups?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "client_source_extractions_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "client_brand_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_source_extractions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_source_extractions_owner_client_fk"
            columns: ["user_id", "client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      client_task_notes: {
        Row: {
          client_id: string
          color: string
          created_at: string
          id: string
          note: string
          task_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          color?: string
          created_at?: string
          id?: string
          note: string
          task_id?: string | null
          user_id?: string
        }
        Update: {
          client_id?: string
          color?: string
          created_at?: string
          id?: string
          note?: string
          task_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_task_notes_client_owner_fkey"
            columns: ["client_id", "user_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "client_task_notes_task_owner_fkey"
            columns: ["task_id", "user_id"]
            isOneToOne: false
            referencedRelation: "client_tasks"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      client_tasks: {
        Row: {
          assignee: string | null
          client_id: string
          created_at: string
          description: string | null
          due_at: string | null
          due_date: string | null
          id: string
          parent_task_id: string | null
          priority: string
          project_id: string | null
          sort_order: number
          source_kind: string | null
          source_reference: string | null
          status: string
          task_type: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assignee?: string | null
          client_id: string
          created_at?: string
          description?: string | null
          due_at?: string | null
          due_date?: string | null
          id?: string
          parent_task_id?: string | null
          priority?: string
          project_id?: string | null
          sort_order?: number
          source_kind?: string | null
          source_reference?: string | null
          status?: string
          task_type?: string
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          assignee?: string | null
          client_id?: string
          created_at?: string
          description?: string | null
          due_at?: string | null
          due_date?: string | null
          id?: string
          parent_task_id?: string | null
          priority?: string
          project_id?: string | null
          sort_order?: number
          source_kind?: string | null
          source_reference?: string | null
          status?: string
          task_type?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_tasks_client_owner_fkey"
            columns: ["client_id", "user_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "client_tasks_parent_task_id_fkey"
            columns: ["parent_task_id"]
            isOneToOne: false
            referencedRelation: "client_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      client_timeline_events: {
        Row: {
          client_id: string
          created_at: string
          description: string | null
          event_type: string
          id: string
          metadata: NonNullable<Json>
          occurred_at: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          description?: string | null
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          title: string
          user_id?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          description?: string | null
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_timeline_events_client_owner_fkey"
            columns: ["client_id", "user_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      clients: {
        Row: {
          address: string | null
          city: string | null
          client_status: string
          company_profile: string | null
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          description: string | null
          id: string
          industry: string | null
          internal_notes: string | null
          legal_name: string | null
          logo_path: string | null
          name: string
          scope_of_work: string | null
          updated_at: string
          user_id: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          client_status?: string
          company_profile?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          description?: string | null
          id?: string
          industry?: string | null
          internal_notes?: string | null
          legal_name?: string | null
          logo_path?: string | null
          name: string
          scope_of_work?: string | null
          updated_at?: string
          user_id?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          client_status?: string
          company_profile?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          description?: string | null
          id?: string
          industry?: string | null
          internal_notes?: string | null
          legal_name?: string | null
          logo_path?: string | null
          name?: string
          scope_of_work?: string | null
          updated_at?: string
          user_id?: string
          website?: string | null
        }
        Relationships: []
      }
      developer_assets: {
        Row: {
          created_at: string
          description: string | null
          environment: string
          expires_at: string | null
          id: string
          metadata: NonNullable<Json>
          name: string
          project_id: string | null
          provider: string | null
          status: string
          type: string
          updated_at: string
          user_id: string
          username: string | null
          value_enc: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          environment?: string
          expires_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          name: string
          project_id?: string | null
          provider?: string | null
          status?: string
          type: string
          updated_at?: string
          user_id?: string
          username?: string | null
          value_enc: string
          website_url?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          environment?: string
          expires_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          name?: string
          project_id?: string | null
          provider?: string | null
          status?: string
          type?: string
          updated_at?: string
          user_id?: string
          username?: string | null
          value_enc?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "developer_assets_project_owner_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      email_accounts: {
        Row: {
          alt_password_enc: string | null
          created_at: string
          email: string
          id: string
          lovable_status: string
          note: string | null
          password_enc: string | null
          project_id: string | null
          provider: string
          pw_classes: number | null
          pw_common_pattern: boolean
          pw_fingerprint: string | null
          pw_length: number | null
          pw_matches_email: boolean
          updated_at: string
          usage_tag: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alt_password_enc?: string | null
          created_at?: string
          email: string
          id?: string
          lovable_status?: string
          note?: string | null
          password_enc?: string | null
          project_id?: string | null
          provider: string
          pw_classes?: number | null
          pw_common_pattern?: boolean
          pw_fingerprint?: string | null
          pw_length?: number | null
          pw_matches_email?: boolean
          updated_at?: string
          usage_tag?: string | null
          user_id?: string
        }
        Update: {
          alt_password_enc?: string | null
          created_at?: string
          email?: string
          id?: string
          lovable_status?: string
          note?: string | null
          password_enc?: string | null
          project_id?: string | null
          provider?: string
          pw_classes?: number | null
          pw_common_pattern?: boolean
          pw_fingerprint?: string | null
          pw_length?: number | null
          pw_matches_email?: boolean
          updated_at?: string
          usage_tag?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_accounts_project_owner_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      gmail_mailbox_connections: {
        Row: {
          connected_at: string
          email_account_id: string
          google_email: string
          google_subject: string | null
          id: string
          last_checked_at: string | null
          refresh_token_ciphertext: string
          scopes: string[]
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connected_at?: string
          email_account_id: string
          google_email: string
          google_subject?: string | null
          id?: string
          last_checked_at?: string | null
          refresh_token_ciphertext: string
          scopes?: string[]
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          connected_at?: string
          email_account_id?: string
          google_email?: string
          google_subject?: string | null
          id?: string
          last_checked_at?: string | null
          refresh_token_ciphertext?: string
          scopes?: string[]
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gmail_mailbox_connections_email_account_id_fkey"
            columns: ["email_account_id"]
            isOneToOne: true
            referencedRelation: "email_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      gmail_oauth_states: {
        Row: {
          code_verifier: string | null
          created_at: string
          email_account_id: string
          expires_at: string
          redirect_after: string
          state_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_verifier?: string | null
          created_at?: string
          email_account_id: string
          expires_at: string
          redirect_after: string
          state_hash: string
          user_id: string
        }
        Update: {
          code_verifier?: string | null
          created_at?: string
          email_account_id?: string
          expires_at?: string
          redirect_after?: string
          state_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gmail_oauth_states_email_account_id_fkey"
            columns: ["email_account_id"]
            isOneToOne: false
            referencedRelation: "email_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      lovable_projects: {
        Row: {
          account_id: string
          created_at: string
          id: string
          name: string
          note: string | null
          updated_at: string
          url: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          created_at?: string
          id?: string
          name: string
          note?: string | null
          updated_at?: string
          url?: string | null
          user_id?: string
        }
        Update: {
          account_id?: string
          created_at?: string
          id?: string
          name?: string
          note?: string | null
          updated_at?: string
          url?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lovable_projects_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "email_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          client_id: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_client_owner_fkey"
            columns: ["client_id", "user_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      social_account_snapshots: {
        Row: {
          captured_at: string
          followers_count: number | null
          following_count: number | null
          id: string
          impressions_count: number | null
          metadata: NonNullable<Json>
          posts_count: number | null
          profile_visits: number | null
          reach_count: number | null
          social_account_id: string
          source: string
          total_likes: number | null
          total_views: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          followers_count?: number | null
          following_count?: number | null
          id?: string
          impressions_count?: number | null
          metadata?: NonNullable<Json>
          posts_count?: number | null
          profile_visits?: number | null
          reach_count?: number | null
          social_account_id: string
          source?: string
          total_likes?: number | null
          total_views?: number | null
          user_id?: string
        }
        Update: {
          captured_at?: string
          followers_count?: number | null
          following_count?: number | null
          id?: string
          impressions_count?: number | null
          metadata?: NonNullable<Json>
          posts_count?: number | null
          profile_visits?: number | null
          reach_count?: number | null
          social_account_id?: string
          source?: string
          total_likes?: number | null
          total_views?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_snapshots_account_owner_fkey"
            columns: ["social_account_id", "user_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      social_accounts: {
        Row: {
          account_type: string
          avatar_url: string | null
          bio: string | null
          connected_at: string | null
          connection_mode: string
          connection_status: string
          created_at: string
          display_name: string
          followers_count: number | null
          following_count: number | null
          id: string
          last_synced_at: string | null
          metadata: NonNullable<Json>
          notes: string | null
          platform: string
          posts_count: number | null
          profile_url: string | null
          project_id: string | null
          provider_account_id: string | null
          sync_error: string | null
          total_likes: number | null
          total_views: number | null
          updated_at: string
          user_id: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          account_type?: string
          avatar_url?: string | null
          bio?: string | null
          connected_at?: string | null
          connection_mode?: string
          connection_status?: string
          created_at?: string
          display_name: string
          followers_count?: number | null
          following_count?: number | null
          id?: string
          last_synced_at?: string | null
          metadata?: NonNullable<Json>
          notes?: string | null
          platform: string
          posts_count?: number | null
          profile_url?: string | null
          project_id?: string | null
          provider_account_id?: string | null
          sync_error?: string | null
          total_likes?: number | null
          total_views?: number | null
          updated_at?: string
          user_id?: string
          username?: string | null
        }
        Update: {
          account_type?: string
          avatar_url?: string | null
          bio?: string | null
          connected_at?: string | null
          connection_mode?: string
          connection_status?: string
          created_at?: string
          display_name?: string
          followers_count?: number | null
          following_count?: number | null
          id?: string
          last_synced_at?: string | null
          metadata?: NonNullable<Json>
          notes?: string | null
          platform?: string
          posts_count?: number | null
          profile_url?: string | null
          project_id?: string | null
          provider_account_id?: string | null
          sync_error?: string | null
          total_likes?: number | null
          total_views?: number | null
          updated_at?: string
          user_id?: string
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "social_accounts_project_owner_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      social_posts: {
        Row: {
          caption: string | null
          comments_count: number | null
          created_at: string
          engagement_rate: number | null
          id: string
          likes_count: number | null
          media_type: string
          metadata: NonNullable<Json>
          permalink: string | null
          platform_post_id: string | null
          published_at: string | null
          reach_count: number | null
          saves_count: number | null
          shares_count: number | null
          social_account_id: string
          source: string
          thumbnail_url: string | null
          updated_at: string
          user_id: string
          views_count: number | null
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          comments_count?: number | null
          created_at?: string
          engagement_rate?: number | null
          id?: string
          likes_count?: number | null
          media_type?: string
          metadata?: NonNullable<Json>
          permalink?: string | null
          platform_post_id?: string | null
          published_at?: string | null
          reach_count?: number | null
          saves_count?: number | null
          shares_count?: number | null
          social_account_id: string
          source?: string
          thumbnail_url?: string | null
          updated_at?: string
          user_id?: string
          views_count?: number | null
        }
        Update: {
          caption?: string | null
          comments_count?: number | null
          created_at?: string
          engagement_rate?: number | null
          id?: string
          likes_count?: number | null
          media_type?: string
          metadata?: NonNullable<Json>
          permalink?: string | null
          platform_post_id?: string | null
          published_at?: string | null
          reach_count?: number | null
          saves_count?: number | null
          shares_count?: number | null
          social_account_id?: string
          source?: string
          thumbnail_url?: string | null
          updated_at?: string
          user_id?: string
          views_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "social_posts_account_owner_fkey"
            columns: ["social_account_id", "user_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      social_sync_logs: {
        Row: {
          finished_at: string | null
          id: string
          message: string | null
          metadata: NonNullable<Json>
          platform: string
          records_synced: number
          social_account_id: string | null
          started_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          finished_at?: string | null
          id?: string
          message?: string | null
          metadata?: NonNullable<Json>
          platform: string
          records_synced?: number
          social_account_id?: string | null
          started_at?: string
          status: string
          user_id?: string
        }
        Update: {
          finished_at?: string | null
          id?: string
          message?: string | null
          metadata?: NonNullable<Json>
          platform?: string
          records_synced?: number
          social_account_id?: string | null
          started_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_sync_logs_account_owner_fkey"
            columns: ["social_account_id", "user_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      task_activities: {
        Row: {
          created_at: string
          description: string | null
          event_type: string
          id: string
          metadata: NonNullable<Json>
          task_id: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          task_id: string
          title: string
          user_id?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          task_id?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_activities_task_owner_fkey"
            columns: ["task_id", "user_id"]
            isOneToOne: false
            referencedRelation: "client_tasks"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      task_ai_suggestions: {
        Row: {
          client_id: string | null
          created_at: string
          description: string
          evidence: NonNullable<Json>
          id: string
          resolved_at: string | null
          status: string
          suggestion_type: string
          task_id: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          description?: string
          evidence?: NonNullable<Json>
          id?: string
          resolved_at?: string | null
          status?: string
          suggestion_type: string
          task_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          description?: string
          evidence?: NonNullable<Json>
          id?: string
          resolved_at?: string | null
          status?: string
          suggestion_type?: string
          task_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_ai_suggestions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_ai_suggestions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "client_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_automation_rules: {
        Row: {
          action_config: NonNullable<Json>
          created_at: string
          enabled: boolean
          id: string
          last_checked_at: string | null
          last_triggered_at: string | null
          name: string
          source_type: string
          trigger_config: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_config?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          id?: string
          last_checked_at?: string | null
          last_triggered_at?: string | null
          name: string
          source_type: string
          trigger_config?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          action_config?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          id?: string
          last_checked_at?: string | null
          last_triggered_at?: string | null
          name?: string
          source_type?: string
          trigger_config?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      task_brief_acceptance_criteria: {
        Row: {
          created_at: string
          criterion: string
          deliverable_id: string
          id: string
          is_completed: boolean
          is_required: boolean
          sort_order: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criterion: string
          deliverable_id: string
          id?: string
          is_completed?: boolean
          is_required?: boolean
          sort_order?: number
          user_id?: string
        }
        Update: {
          created_at?: string
          criterion?: string
          deliverable_id?: string
          id?: string
          is_completed?: boolean
          is_required?: boolean
          sort_order?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_brief_acceptance_deliverable_owner_fkey"
            columns: ["deliverable_id", "user_id"]
            isOneToOne: false
            referencedRelation: "task_brief_deliverables"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      task_brief_approvals: {
        Row: {
          brief_id: string
          created_at: string
          decision: string
          id: string
          note: string | null
          reviewer_id: string
          user_id: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          brief_id: string
          created_at?: string
          decision: string
          id?: string
          note?: string | null
          reviewer_id?: string
          user_id?: string
          version_number: number
        }
        Update: {
          brief_id?: string
          created_at?: string
          decision?: string
          id?: string
          note?: string | null
          reviewer_id?: string
          user_id?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "task_brief_approvals_brief_owner_fkey"
            columns: ["brief_id", "user_id"]
            isOneToOne: false
            referencedRelation: "task_briefs"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      task_brief_comments: {
        Row: {
          brief_id: string
          comment: string
          created_at: string
          id: string
          section_key: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brief_id: string
          comment: string
          created_at?: string
          id?: string
          section_key?: string | null
          user_id?: string
        }
        Update: {
          brief_id?: string
          comment?: string
          created_at?: string
          id?: string
          section_key?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_brief_comments_brief_owner_fkey"
            columns: ["brief_id", "user_id"]
            isOneToOne: false
            referencedRelation: "task_briefs"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      task_brief_deliverables: {
        Row: {
          brief_id: string
          created_at: string
          description: string | null
          format: string | null
          id: string
          quantity: number
          revision_quota: number
          scope_type: string
          sort_order: number
          specifications: NonNullable<Json>
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brief_id: string
          created_at?: string
          description?: string | null
          format?: string | null
          id?: string
          quantity?: number
          revision_quota?: number
          scope_type?: string
          sort_order?: number
          specifications?: NonNullable<Json>
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          brief_id?: string
          created_at?: string
          description?: string | null
          format?: string | null
          id?: string
          quantity?: number
          revision_quota?: number
          scope_type?: string
          sort_order?: number
          specifications?: NonNullable<Json>
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_brief_deliverables_brief_owner_fkey"
            columns: ["brief_id", "user_id"]
            isOneToOne: false
            referencedRelation: "task_briefs"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      task_brief_revision_requests: {
        Row: {
          brief_id: string
          created_at: string
          deliverable_id: string | null
          description: string
          estimated_extra_cost: number | null
          estimated_extra_hours: number | null
          id: string
          quota_consumed: boolean
          request_type: string
          resolved_at: string | null
          round_number: number | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brief_id: string
          created_at?: string
          deliverable_id?: string | null
          description: string
          estimated_extra_cost?: number | null
          estimated_extra_hours?: number | null
          id?: string
          quota_consumed?: boolean
          request_type: string
          resolved_at?: string | null
          round_number?: number | null
          status?: string
          user_id?: string
        }
        Update: {
          brief_id?: string
          created_at?: string
          deliverable_id?: string | null
          description?: string
          estimated_extra_cost?: number | null
          estimated_extra_hours?: number | null
          id?: string
          quota_consumed?: boolean
          request_type?: string
          resolved_at?: string | null
          round_number?: number | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_brief_revisions_brief_owner_fkey"
            columns: ["brief_id", "user_id"]
            isOneToOne: false
            referencedRelation: "task_briefs"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "task_brief_revisions_deliverable_owner_fkey"
            columns: ["deliverable_id", "user_id"]
            isOneToOne: false
            referencedRelation: "task_brief_deliverables"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      task_brief_share_feedback: {
        Row: {
          client_name: string
          comment: string | null
          created_at: string
          decision: string | null
          id: string
          share_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_name: string
          comment?: string | null
          created_at?: string
          decision?: string | null
          id?: string
          share_id: string
          user_id: string
        }
        Update: {
          client_name?: string
          comment?: string | null
          created_at?: string
          decision?: string | null
          id?: string
          share_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_brief_share_feedback_share_id_fkey"
            columns: ["share_id"]
            isOneToOne: false
            referencedRelation: "task_brief_shares"
            referencedColumns: ["id"]
          },
        ]
      }
      task_brief_shares: {
        Row: {
          allow_comments: boolean
          allow_confirmation: boolean
          brief_id: string
          created_at: string
          expires_at: string | null
          id: string
          revoked_at: string | null
          token_hash: string
          user_id: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          allow_comments?: boolean
          allow_confirmation?: boolean
          brief_id: string
          created_at?: string
          expires_at?: string | null
          id?: string
          revoked_at?: string | null
          token_hash: string
          user_id?: string
          version_number?: number
        }
        Update: {
          allow_comments?: boolean
          allow_confirmation?: boolean
          brief_id?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          revoked_at?: string | null
          token_hash?: string
          user_id?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "task_brief_shares_brief_owner_fkey"
            columns: ["brief_id", "user_id"]
            isOneToOne: false
            referencedRelation: "task_briefs"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "task_brief_shares_version_fkey"
            columns: ["brief_id", "version_number"]
            isOneToOne: false
            referencedRelation: "task_brief_versions"
            referencedColumns: ["brief_id", "version_number"]
          },
        ]
      }
      task_brief_sources: {
        Row: {
          brief_id: string
          created_at: string
          extracted_text: string | null
          id: string
          metadata: NonNullable<Json>
          source_status: string
          source_type: string
          source_url: string | null
          storage_path: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brief_id: string
          created_at?: string
          extracted_text?: string | null
          id?: string
          metadata?: NonNullable<Json>
          source_status?: string
          source_type: string
          source_url?: string | null
          storage_path?: string | null
          title: string
          user_id?: string
        }
        Update: {
          brief_id?: string
          created_at?: string
          extracted_text?: string | null
          id?: string
          metadata?: NonNullable<Json>
          source_status?: string
          source_type?: string
          source_url?: string | null
          storage_path?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_brief_sources_brief_owner_fkey"
            columns: ["brief_id", "user_id"]
            isOneToOne: false
            referencedRelation: "task_briefs"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      task_brief_versions: {
        Row: {
          brief_id: string
          change_note: string | null
          created_at: string
          created_by: string | null
          id: string
          snapshot: NonNullable<Json>
          status: string
          user_id: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          brief_id: string
          change_note?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          snapshot: NonNullable<Json>
          status: string
          user_id?: string
          version_number: number
        }
        Update: {
          brief_id?: string
          change_note?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          snapshot?: NonNullable<Json>
          status?: string
          user_id?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "task_brief_versions_brief_owner_fkey"
            columns: ["brief_id", "user_id"]
            isOneToOne: false
            referencedRelation: "task_briefs"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      task_briefs: {
        Row: {
          ai_summary: string | null
          approved_at: string | null
          approved_by: string | null
          assumptions: NonNullable<Json>
          budget_max: number | null
          budget_min: number | null
          client_id: string
          created_at: string
          currency: string
          current_version: number
          estimated_days: number | null
          estimated_hours: number | null
          id: string
          open_questions: NonNullable<Json>
          priority_suggestion: string | null
          project_id: string | null
          sections: NonNullable<Json>
          status: string
          suggested_tools: NonNullable<Json>
          task_id: string
          title: string
          updated_at: string
          user_id: string
          work_steps: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          ai_summary?: string | null
          approved_at?: string | null
          approved_by?: string | null
          assumptions?: NonNullable<Json>
          budget_max?: number | null
          budget_min?: number | null
          client_id: string
          created_at?: string
          currency?: string
          current_version?: number
          estimated_days?: number | null
          estimated_hours?: number | null
          id?: string
          open_questions?: NonNullable<Json>
          priority_suggestion?: string | null
          project_id?: string | null
          sections?: NonNullable<Json>
          status?: string
          suggested_tools?: NonNullable<Json>
          task_id: string
          title: string
          updated_at?: string
          user_id?: string
          work_steps?: NonNullable<Json>
        }
        Update: {
          ai_summary?: string | null
          approved_at?: string | null
          approved_by?: string | null
          assumptions?: NonNullable<Json>
          budget_max?: number | null
          budget_min?: number | null
          client_id?: string
          created_at?: string
          currency?: string
          current_version?: number
          estimated_days?: number | null
          estimated_hours?: number | null
          id?: string
          open_questions?: NonNullable<Json>
          priority_suggestion?: string | null
          project_id?: string | null
          sections?: NonNullable<Json>
          status?: string
          suggested_tools?: NonNullable<Json>
          task_id?: string
          title?: string
          updated_at?: string
          user_id?: string
          work_steps?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "task_briefs_client_owner_fkey"
            columns: ["client_id", "user_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "task_briefs_project_owner_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "task_briefs_task_owner_fkey"
            columns: ["task_id", "user_id"]
            isOneToOne: false
            referencedRelation: "client_tasks"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      task_comments: {
        Row: {
          comment: string
          created_at: string
          deliverable_id: string | null
          id: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment: string
          created_at?: string
          deliverable_id?: string | null
          id?: string
          task_id: string
          user_id?: string
        }
        Update: {
          comment?: string
          created_at?: string
          deliverable_id?: string | null
          id?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_comments_deliverable_owner_fkey"
            columns: ["deliverable_id", "user_id"]
            isOneToOne: false
            referencedRelation: "task_deliverables"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "task_comments_task_owner_fkey"
            columns: ["task_id", "user_id"]
            isOneToOne: false
            referencedRelation: "client_tasks"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      task_deliverable_versions: {
        Row: {
          change_note: string | null
          created_at: string
          deliverable_id: string
          id: string
          snapshot: NonNullable<Json>
          task_id: string
          title: string
          user_id: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          change_note?: string | null
          created_at?: string
          deliverable_id: string
          id?: string
          snapshot?: NonNullable<Json>
          task_id: string
          title: string
          user_id?: string
          version_number: number
        }
        Update: {
          change_note?: string | null
          created_at?: string
          deliverable_id?: string
          id?: string
          snapshot?: NonNullable<Json>
          task_id?: string
          title?: string
          user_id?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "task_deliverable_versions_deliverable_owner_fkey"
            columns: ["deliverable_id", "user_id"]
            isOneToOne: false
            referencedRelation: "task_deliverables"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "task_deliverable_versions_task_owner_fkey"
            columns: ["task_id", "user_id"]
            isOneToOne: false
            referencedRelation: "client_tasks"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      task_deliverables: {
        Row: {
          content: string | null
          created_at: string
          deliverable_type: string
          description: string | null
          file_name: string | null
          file_path: string | null
          id: string
          metadata: NonNullable<Json>
          mime_type: string | null
          sort_order: number
          status: string
          task_id: string
          title: string
          updated_at: string
          url: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string
          deliverable_type?: string
          description?: string | null
          file_name?: string | null
          file_path?: string | null
          id?: string
          metadata?: NonNullable<Json>
          mime_type?: string | null
          sort_order?: number
          status?: string
          task_id: string
          title: string
          updated_at?: string
          url?: string | null
          user_id?: string
        }
        Update: {
          content?: string | null
          created_at?: string
          deliverable_type?: string
          description?: string | null
          file_name?: string | null
          file_path?: string | null
          id?: string
          metadata?: NonNullable<Json>
          mime_type?: string | null
          sort_order?: number
          status?: string
          task_id?: string
          title?: string
          updated_at?: string
          url?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_deliverables_task_owner_fkey"
            columns: ["task_id", "user_id"]
            isOneToOne: false
            referencedRelation: "client_tasks"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      task_draft_items: {
        Row: {
          assignee: string | null
          confidence: number | null
          created_at: string
          created_task_id: string | null
          description: string
          draft_id: string
          due_date: string | null
          duplicate_hint: string | null
          id: string
          missing_information: string[]
          parent_draft_item_id: string | null
          priority: string
          sort_order: number
          status: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assignee?: string | null
          confidence?: number | null
          created_at?: string
          created_task_id?: string | null
          description?: string
          draft_id: string
          due_date?: string | null
          duplicate_hint?: string | null
          id?: string
          missing_information?: string[]
          parent_draft_item_id?: string | null
          priority?: string
          sort_order?: number
          status?: string
          title: string
          user_id: string
        }
        Update: {
          assignee?: string | null
          confidence?: number | null
          created_at?: string
          created_task_id?: string | null
          description?: string
          draft_id?: string
          due_date?: string | null
          duplicate_hint?: string | null
          id?: string
          missing_information?: string[]
          parent_draft_item_id?: string | null
          priority?: string
          sort_order?: number
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_draft_items_created_task_id_fkey"
            columns: ["created_task_id"]
            isOneToOne: false
            referencedRelation: "client_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_draft_items_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "task_drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_draft_items_parent_draft_item_id_fkey"
            columns: ["parent_draft_item_id"]
            isOneToOne: false
            referencedRelation: "task_draft_items"
            referencedColumns: ["id"]
          },
        ]
      }
      task_drafts: {
        Row: {
          approved_at: string | null
          client_id: string
          confidence: number | null
          created_at: string
          id: string
          project_id: string | null
          rejected_at: string | null
          review_notes: string | null
          run_id: string
          source_id: string
          status: string
          summary: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          client_id: string
          confidence?: number | null
          created_at?: string
          id?: string
          project_id?: string | null
          rejected_at?: string | null
          review_notes?: string | null
          run_id: string
          source_id: string
          status?: string
          summary?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          approved_at?: string | null
          client_id?: string
          confidence?: number | null
          created_at?: string
          id?: string
          project_id?: string | null
          rejected_at?: string | null
          review_notes?: string | null
          run_id?: string
          source_id?: string
          status?: string
          summary?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_drafts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_drafts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_drafts_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "task_generation_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_drafts_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "task_intake_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      task_generation_runs: {
        Row: {
          analysis_result: NonNullable<Json>
          completed_at: string | null
          created_at: string
          error_code: string | null
          error_message: string | null
          id: string
          input_tokens: number | null
          model: string | null
          output_tokens: number | null
          prompt_version: string
          source_id: string
          started_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          analysis_result?: NonNullable<Json>
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          input_tokens?: number | null
          model?: string | null
          output_tokens?: number | null
          prompt_version?: string
          source_id: string
          started_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          analysis_result?: NonNullable<Json>
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          input_tokens?: number | null
          model?: string | null
          output_tokens?: number | null
          prompt_version?: string
          source_id?: string
          started_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_generation_runs_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "task_intake_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      task_intake_sources: {
        Row: {
          client_id: string | null
          created_at: string
          extracted_text: string | null
          file_name: string | null
          id: string
          metadata: NonNullable<Json>
          mime_type: string | null
          project_id: string | null
          source_label: string
          source_type: string
          source_uri: string | null
          status: string
          storage_path: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          extracted_text?: string | null
          file_name?: string | null
          id?: string
          metadata?: NonNullable<Json>
          mime_type?: string | null
          project_id?: string | null
          source_label?: string
          source_type: string
          source_uri?: string | null
          status?: string
          storage_path?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          extracted_text?: string | null
          file_name?: string | null
          id?: string
          metadata?: NonNullable<Json>
          mime_type?: string | null
          project_id?: string | null
          source_label?: string
          source_type?: string
          source_uri?: string | null
          status?: string
          storage_path?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_intake_sources_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_intake_sources_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      task_integration_endpoints: {
        Row: {
          client_id: string
          created_at: string
          enabled: boolean
          endpoint_name: string
          id: string
          last_received_at: string | null
          project_id: string | null
          source_type: string
          token_hash: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          enabled?: boolean
          endpoint_name: string
          id?: string
          last_received_at?: string | null
          project_id?: string | null
          source_type: string
          token_hash: string
          updated_at?: string
          user_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          enabled?: boolean
          endpoint_name?: string
          id?: string
          last_received_at?: string | null
          project_id?: string | null
          source_type?: string
          token_hash?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_integration_endpoints_client_owner_fkey"
            columns: ["client_id", "user_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "task_integration_endpoints_project_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      task_reminders: {
        Row: {
          channel: string
          created_at: string
          fired_at: string | null
          id: string
          ntfy_attempts: number
          ntfy_last_error: string | null
          ntfy_request_id: number | null
          ntfy_requested_at: string | null
          offset_minutes: number
          remind_at: string
          snoozed_until: string | null
          status: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          created_at?: string
          fired_at?: string | null
          id?: string
          ntfy_attempts?: number
          ntfy_last_error?: string | null
          ntfy_request_id?: number | null
          ntfy_requested_at?: string | null
          offset_minutes?: number
          remind_at: string
          snoozed_until?: string | null
          status?: string
          task_id: string
          user_id?: string
        }
        Update: {
          channel?: string
          created_at?: string
          fired_at?: string | null
          id?: string
          ntfy_attempts?: number
          ntfy_last_error?: string | null
          ntfy_request_id?: number | null
          ntfy_requested_at?: string | null
          offset_minutes?: number
          remind_at?: string
          snoozed_until?: string | null
          status?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_reminders_task_owner_fkey"
            columns: ["task_id", "user_id"]
            isOneToOne: false
            referencedRelation: "client_tasks"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      task_reviews: {
        Row: {
          created_at: string
          decision: string
          deliverable_id: string | null
          id: string
          note: string | null
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision: string
          deliverable_id?: string | null
          id?: string
          note?: string | null
          task_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          decision?: string
          deliverable_id?: string | null
          id?: string
          note?: string | null
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_reviews_deliverable_owner_fkey"
            columns: ["deliverable_id", "user_id"]
            isOneToOne: false
            referencedRelation: "task_deliverables"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "task_reviews_task_owner_fkey"
            columns: ["task_id", "user_id"]
            isOneToOne: false
            referencedRelation: "client_tasks"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      task_source_links: {
        Row: {
          created_at: string
          draft_item_id: string | null
          excerpt: string | null
          id: string
          source_id: string | null
          source_label: string
          source_uri: string | null
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          draft_item_id?: string | null
          excerpt?: string | null
          id?: string
          source_id?: string | null
          source_label?: string
          source_uri?: string | null
          task_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          draft_item_id?: string | null
          excerpt?: string | null
          id?: string
          source_id?: string | null
          source_label?: string
          source_uri?: string | null
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_source_links_draft_item_id_fkey"
            columns: ["draft_item_id"]
            isOneToOne: false
            referencedRelation: "task_draft_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_source_links_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "task_intake_sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_source_links_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "client_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_webhook_events: {
        Row: {
          endpoint_id: string
          external_event_id: string
          id: string
          received_at: string
          source_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          endpoint_id: string
          external_event_id: string
          id?: string
          received_at?: string
          source_id?: string | null
          user_id: string
        }
        Update: {
          endpoint_id?: string
          external_event_id?: string
          id?: string
          received_at?: string
          source_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_webhook_events_endpoint_id_fkey"
            columns: ["endpoint_id"]
            isOneToOne: false
            referencedRelation: "task_integration_endpoints"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_webhook_events_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "task_intake_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      user_ntfy_channels: {
        Row: {
          created_at: string
          enabled: boolean
          topic: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          topic: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          topic?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      approve_task_draft_items: {
        Args: { p_draft_id: string; p_item_ids: string[] }
        Returns: string[]
      }
      complete_task_intake_analysis: {
        Args: { p_analysis: Json; p_run_id: string }
        Returns: Json
      }
      consume_ai_gateway_rate_limit: {
        Args: { p_limit?: number; p_user_id: string }
        Returns: {
          allowed: boolean
          remaining: number
          reset_at: string
        }[]
      }
      dispatch_due_task_reminders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_or_create_my_ntfy_topic: {
        Args: Record<PropertyKey, never>
        Returns: {
          enabled: boolean
          topic: string
        }[]
      }
      get_shared_task_brief: { Args: { p_token_hash: string }; Returns: Json }
      set_my_ntfy_enabled: { Args: { p_enabled: boolean }; Returns: boolean }
      submit_shared_task_brief_feedback: {
        Args: {
          p_client_name: string
          p_comment: string
          p_decision?: string
          p_token_hash: string
        }
        Returns: boolean
      }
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
    Enums: {},
  },
} as const
