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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      crm_account_plans: {
        Row: {
          billing_subscription_id: string | null
          plan: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          billing_subscription_id?: string | null
          plan?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          billing_subscription_id?: string | null
          plan?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      crm_activities: {
        Row: {
          activity_type: string
          broker_id: string | null
          completed_at: string | null
          created_at: string
          ends_at: string | null
          google_event_id: string | null
          id: string
          lead_id: string | null
          notes: string
          property_id: string | null
          starts_at: string
          status: string
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          activity_type?: string
          broker_id?: string | null
          completed_at?: string | null
          created_at?: string
          ends_at?: string | null
          google_event_id?: string | null
          id?: string
          lead_id?: string | null
          notes?: string
          property_id?: string | null
          starts_at: string
          status?: string
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          activity_type?: string
          broker_id?: string | null
          completed_at?: string | null
          created_at?: string
          ends_at?: string | null
          google_event_id?: string | null
          id?: string
          lead_id?: string | null
          notes?: string
          property_id?: string | null
          starts_at?: string
          status?: string
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_activities_broker_id_fkey"
            columns: ["broker_id"]
            isOneToOne: false
            referencedRelation: "crm_brokers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_activities_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "crm_properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_activities_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "crm_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_agent_conversations: {
        Row: {
          agent_name: string
          channel: string
          conversation: string
          created_at: string
          external_id: string | null
          final_sentiment: string
          id: string
          improvement_tips: string
          initial_sentiment: string
          lead_id: string
          occurred_at: string
          resolution: string
          status: string
          summary: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          agent_name: string
          channel?: string
          conversation: string
          created_at?: string
          external_id?: string | null
          final_sentiment?: string
          id?: string
          improvement_tips?: string
          initial_sentiment?: string
          lead_id: string
          occurred_at?: string
          resolution?: string
          status?: string
          summary?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          agent_name?: string
          channel?: string
          conversation?: string
          created_at?: string
          external_id?: string | null
          final_sentiment?: string
          id?: string
          improvement_tips?: string
          initial_sentiment?: string
          lead_id?: string
          occurred_at?: string
          resolution?: string
          status?: string
          summary?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_agent_conversations_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_agent_conversations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "crm_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_api_keys: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          owner_id: string
          request_count: number
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name: string
          owner_id: string
          request_count?: number
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          owner_id?: string
          request_count?: number
          workspace_id?: string | null
        }
        Relationships: []
      }
      crm_audit_events: {
        Row: {
          actor_label: string | null
          actor_user_id: string | null
          after_data: Json | null
          api_key_id: string | null
          api_key_name: string | null
          before_data: Json | null
          created_at: string
          entity: string
          id: string
          operation: string
          record_id: string
          source: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actor_label?: string | null
          actor_user_id?: string | null
          after_data?: Json | null
          api_key_id?: string | null
          api_key_name?: string | null
          before_data?: Json | null
          created_at?: string
          entity: string
          id?: string
          operation: string
          record_id: string
          source?: string
          workspace_id: string
        }
        Update: {
          actor_label?: string | null
          actor_user_id?: string | null
          after_data?: Json | null
          api_key_id?: string | null
          api_key_name?: string | null
          before_data?: Json | null
          created_at?: string
          entity?: string
          id?: string
          operation?: string
          record_id?: string
          source?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_audit_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "crm_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_brokers: {
        Row: {
          active: boolean
          auto_assign: boolean
          created_at: string
          creci: string
          email: string
          id: string
          job_title: string
          name: string
          phone: string
          updated_at: string
          user_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          auto_assign?: boolean
          created_at?: string
          creci?: string
          email?: string
          id?: string
          job_title?: string
          name: string
          phone?: string
          updated_at?: string
          user_id?: string | null
          workspace_id: string
        }
        Update: {
          active?: boolean
          auto_assign?: boolean
          created_at?: string
          creci?: string
          email?: string
          id?: string
          job_title?: string
          name?: string
          phone?: string
          updated_at?: string
          user_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_brokers_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "crm_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_consents: {
        Row: {
          created_at: string
          evidence: string
          id: string
          lead_id: string
          legal_basis: string
          purpose: string
          recorded_at: string
          status: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          evidence: string
          id?: string
          lead_id: string
          legal_basis?: string
          purpose: string
          recorded_at?: string
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          evidence?: string
          id?: string
          lead_id?: string
          legal_basis?: string
          purpose?: string
          recorded_at?: string
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_consents_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_consents_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "crm_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_context_items: {
        Row: {
          field_key: string
          id: string
          label: string
          owner_id: string
          sort_order: number
          updated_at: string
          value: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          field_key: string
          id?: string
          label: string
          owner_id: string
          sort_order?: number
          updated_at?: string
          value?: string
          workspace_id?: string | null
        }
        Update: {
          field_key?: string
          id?: string
          label?: string
          owner_id?: string
          sort_order?: number
          updated_at?: string
          value?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      crm_goals: {
        Row: {
          broker_id: string | null
          created_at: string
          ends_on: string
          id: string
          metric: string
          starts_on: string
          target: number
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          broker_id?: string | null
          created_at?: string
          ends_on: string
          id?: string
          metric?: string
          starts_on: string
          target: number
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          broker_id?: string | null
          created_at?: string
          ends_on?: string
          id?: string
          metric?: string
          starts_on?: string
          target?: number
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_goals_broker_id_fkey"
            columns: ["broker_id"]
            isOneToOne: false
            referencedRelation: "crm_brokers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_goals_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "crm_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_lead_columns: {
        Row: {
          column_key: string
          created_at: string
          data_type: string
          id: string
          label: string
          owner_id: string
          selection_options: NonNullable<Json>
          sort_order: number
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          column_key: string
          created_at?: string
          data_type?: string
          id?: string
          label: string
          owner_id: string
          selection_options?: NonNullable<Json>
          sort_order?: number
          workspace_id?: string | null
        }
        Update: {
          column_key?: string
          created_at?: string
          data_type?: string
          id?: string
          label?: string
          owner_id?: string
          selection_options?: NonNullable<Json>
          sort_order?: number
          workspace_id?: string | null
        }
        Relationships: []
      }
      crm_leads: {
        Row: {
          broker_id: string | null
          campanha_anuncio: string
          closed_at: string | null
          code: string | null
          created_at: string
          custom_fields: NonNullable<Json>
          data_entrada: string
          data_proxima_acao: string | null
          data_visita: string | null
          email: string
          etapa_funil: string
          faixa_renda: string
          finalidade: string
          first_contact_at: string | null
          forma_pagamento: string
          historico: string
          id: string
          interesse_principal: string
          motivo_perda_pausa: string
          necessidades_criterios: string
          nome: string
          objecoes_duvidas: string
          origem_lead: string
          owner_id: string
          phone_normalized: string | null
          pipeline_id: string | null
          possui_fgts: string
          prazo_compra: string
          property_id: string | null
          proposta_enviada: string
          proxima_acao: string
          responsavel: string
          seq_num: number
          temperatura: string
          tipo_unidade: string
          ultimo_contato: string | null
          updated_at: string
          valor_proposta: number | null
          visita_agendada: string
          whatsapp: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          broker_id?: string | null
          campanha_anuncio?: string
          closed_at?: string | null
          code?: string | null
          created_at?: string
          custom_fields?: NonNullable<Json>
          data_entrada?: string
          data_proxima_acao?: string | null
          data_visita?: string | null
          email?: string
          etapa_funil?: string
          faixa_renda?: string
          finalidade?: string
          first_contact_at?: string | null
          forma_pagamento?: string
          historico?: string
          id?: string
          interesse_principal?: string
          motivo_perda_pausa?: string
          necessidades_criterios?: string
          nome: string
          objecoes_duvidas?: string
          origem_lead?: string
          owner_id: string
          phone_normalized?: never
          pipeline_id?: string | null
          possui_fgts?: string
          prazo_compra?: string
          property_id?: string | null
          proposta_enviada?: string
          proxima_acao?: string
          responsavel?: string
          seq_num: number
          temperatura?: string
          tipo_unidade?: string
          ultimo_contato?: string | null
          updated_at?: string
          valor_proposta?: number | null
          visita_agendada?: string
          whatsapp?: string
          workspace_id?: string | null
        }
        Update: {
          broker_id?: string | null
          campanha_anuncio?: string
          closed_at?: string | null
          code?: string | null
          created_at?: string
          custom_fields?: NonNullable<Json>
          data_entrada?: string
          data_proxima_acao?: string | null
          data_visita?: string | null
          email?: string
          etapa_funil?: string
          faixa_renda?: string
          finalidade?: string
          first_contact_at?: string | null
          forma_pagamento?: string
          historico?: string
          id?: string
          interesse_principal?: string
          motivo_perda_pausa?: string
          necessidades_criterios?: string
          nome?: string
          objecoes_duvidas?: string
          origem_lead?: string
          owner_id?: string
          phone_normalized?: never
          pipeline_id?: string | null
          possui_fgts?: string
          prazo_compra?: string
          property_id?: string | null
          proposta_enviada?: string
          proxima_acao?: string
          responsavel?: string
          seq_num?: number
          temperatura?: string
          tipo_unidade?: string
          ultimo_contato?: string | null
          updated_at?: string
          valor_proposta?: number | null
          visita_agendada?: string
          whatsapp?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_leads_broker_id_fkey"
            columns: ["broker_id"]
            isOneToOne: false
            referencedRelation: "crm_brokers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_leads_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "crm_pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_leads_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "crm_properties"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_list_options: {
        Row: {
          category: string
          created_at: string
          id: string
          label: string
          owner_id: string
          sort_order: number
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          id?: string
          label: string
          owner_id: string
          sort_order?: number
          workspace_id?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          label?: string
          owner_id?: string
          sort_order?: number
          workspace_id?: string | null
        }
        Relationships: []
      }
      crm_pipelines: {
        Row: {
          created_at: string
          id: string
          lost_stage: string
          name: string
          purpose: string
          stages: NonNullable<Json>
          updated_at: string
          won_stage: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lost_stage?: string
          name: string
          purpose: string
          stages?: NonNullable<Json>
          updated_at?: string
          won_stage?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lost_stage?: string
          name?: string
          purpose?: string
          stages?: NonNullable<Json>
          updated_at?: string
          won_stage?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_pipelines_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "crm_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_plan_subscriptions: {
        Row: {
          attempt: number
          checkout_url: string | null
          created_at: string
          id: string
          last_error: string | null
          mp_preapproval_id: string | null
          paid_until: string | null
          plan: string
          plan_change_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt?: number
          checkout_url?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          mp_preapproval_id?: string | null
          paid_until?: string | null
          plan: string
          plan_change_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          attempt?: number
          checkout_url?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          mp_preapproval_id?: string | null
          paid_until?: string | null
          plan?: string
          plan_change_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      crm_privacy_requests: {
        Row: {
          created_at: string
          details: string
          due_on: string | null
          id: string
          lead_id: string | null
          received_on: string
          request_type: string
          resolution: string
          status: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string
          due_on?: string | null
          id?: string
          lead_id?: string | null
          received_on?: string
          request_type: string
          resolution?: string
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          details?: string
          due_on?: string | null
          id?: string
          lead_id?: string | null
          received_on?: string
          request_type?: string
          resolution?: string
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_privacy_requests_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_privacy_requests_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "crm_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_profiles: {
        Row: {
          avatar: string | null
          full_name: string | null
          phone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar?: string | null
          full_name?: string | null
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar?: string | null
          full_name?: string | null
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      crm_properties: {
        Row: {
          address: string
          area: number
          bathrooms: number
          bedrooms: number
          city: string
          code: string
          created_at: string
          description: string
          features: string
          id: string
          latitude: number | null
          longitude: number | null
          neighborhood: string
          parking_spaces: number
          postal_code: string
          property_type: string
          purpose: string
          rental_price: number
          sale_price: number
          state: string
          status: string
          suites: number
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          area?: number
          bathrooms?: number
          bedrooms?: number
          city?: string
          code: string
          created_at?: string
          description?: string
          features?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          neighborhood?: string
          parking_spaces?: number
          postal_code?: string
          property_type?: string
          purpose?: string
          rental_price?: number
          sale_price?: number
          state?: string
          status?: string
          suites?: number
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          address?: string
          area?: number
          bathrooms?: number
          bedrooms?: number
          city?: string
          code?: string
          created_at?: string
          description?: string
          features?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          neighborhood?: string
          parking_spaces?: number
          postal_code?: string
          property_type?: string
          purpose?: string
          rental_price?: number
          sale_price?: number
          state?: string
          status?: string
          suites?: number
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_properties_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "crm_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_property_files: {
        Row: {
          created_at: string
          id: string
          mime_type: string
          name: string
          property_id: string
          size_bytes: number
          storage_path: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mime_type: string
          name: string
          property_id: string
          size_bytes: number
          storage_path: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mime_type?: string
          name?: string
          property_id?: string
          size_bytes?: number
          storage_path?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_property_files_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "crm_properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_property_files_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "crm_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_proposals: {
        Row: {
          broker_id: string | null
          created_at: string
          decision_notes: string
          id: string
          lead_id: string
          offered_value: number
          payment_terms: string
          property_id: string
          status: string
          title: string
          updated_at: string
          valid_until: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          broker_id?: string | null
          created_at?: string
          decision_notes?: string
          id?: string
          lead_id: string
          offered_value: number
          payment_terms?: string
          property_id: string
          status?: string
          title: string
          updated_at?: string
          valid_until: string
          workspace_id: string
        }
        Update: {
          broker_id?: string | null
          created_at?: string
          decision_notes?: string
          id?: string
          lead_id?: string
          offered_value?: number
          payment_terms?: string
          property_id?: string
          status?: string
          title?: string
          updated_at?: string
          valid_until?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_proposals_broker_id_fkey"
            columns: ["broker_id"]
            isOneToOne: false
            referencedRelation: "crm_brokers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_proposals_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_proposals_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "crm_properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_proposals_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "crm_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_webhook_deliveries: {
        Row: {
          attempts: number
          created_at: string
          delivered_at: string | null
          endpoint_id: string
          error_message: string | null
          id: string
          next_attempt_at: string
          payload: NonNullable<Json>
          response_status: number | null
          status: string
          workflow_run_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          endpoint_id: string
          error_message?: string | null
          id?: string
          next_attempt_at?: string
          payload: NonNullable<Json>
          response_status?: number | null
          status?: string
          workflow_run_id?: string | null
          workspace_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          endpoint_id?: string
          error_message?: string | null
          id?: string
          next_attempt_at?: string
          payload?: NonNullable<Json>
          response_status?: number | null
          status?: string
          workflow_run_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_webhook_deliveries_endpoint_id_fkey"
            columns: ["endpoint_id"]
            isOneToOne: false
            referencedRelation: "crm_webhook_endpoints"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_webhook_deliveries_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "crm_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_webhook_endpoints: {
        Row: {
          active: boolean
          created_at: string
          events: string[]
          id: string
          name: string
          updated_at: string
          url: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          events?: string[]
          id?: string
          name: string
          updated_at?: string
          url: string
          workspace_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          events?: string[]
          id?: string
          name?: string
          updated_at?: string
          url?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_webhook_endpoints_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "crm_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_webhook_secrets: {
        Row: {
          endpoint_id: string
          signing_secret: string
        }
        ComputedFields: never
        Insert: {
          endpoint_id: string
          signing_secret: string
        }
        Update: {
          endpoint_id?: string
          signing_secret?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_webhook_secrets_endpoint_id_fkey"
            columns: ["endpoint_id"]
            isOneToOne: true
            referencedRelation: "crm_webhook_endpoints"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_workspace_members: {
        Row: {
          email: string
          id: string
          invited_at: string
          invited_by: string | null
          joined_at: string | null
          owner_id: string
          role: string
          status: string
          user_id: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          email: string
          id?: string
          invited_at?: string
          invited_by?: string | null
          joined_at?: string | null
          owner_id: string
          role: string
          status?: string
          user_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          email?: string
          id?: string
          invited_at?: string
          invited_by?: string | null
          joined_at?: string | null
          owner_id?: string
          role?: string
          status?: string
          user_id?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      crm_workspaces: {
        Row: {
          assignment_cursor: number
          brand_accent: string | null
          brand_font: string | null
          brand_logo: string | null
          brand_primary: string | null
          branding_completed: boolean
          company_name: string | null
          created_at: string
          distribution_enabled: boolean
          id: string
          name: string
          owner_id: string
          retention_months: number
        }
        ComputedFields: never
        Insert: {
          assignment_cursor?: number
          brand_accent?: string | null
          brand_font?: string | null
          brand_logo?: string | null
          brand_primary?: string | null
          branding_completed?: boolean
          company_name?: string | null
          created_at?: string
          distribution_enabled?: boolean
          id?: string
          name: string
          owner_id: string
          retention_months?: number
        }
        Update: {
          assignment_cursor?: number
          brand_accent?: string | null
          brand_font?: string | null
          brand_logo?: string | null
          brand_primary?: string | null
          branding_completed?: boolean
          company_name?: string | null
          created_at?: string
          distribution_enabled?: boolean
          id?: string
          name?: string
          owner_id?: string
          retention_months?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_crm_invitations: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      claim_crm_invitations_for_user: {
        Args: { _email: string; _user_id: string }
        Returns: undefined
      }
      create_crm_workspace: {
        Args: { _name: string }
        Returns: {
          assignment_cursor: number
          brand_accent: string | null
          brand_font: string | null
          brand_logo: string | null
          brand_primary: string | null
          branding_completed: boolean
          company_name: string | null
          created_at: string
          distribution_enabled: boolean
          id: string
          name: string
          owner_id: string
          retention_months: number
        }
        SetofOptions: {
          from: "*"
          to: "crm_workspaces"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      crm_account_plan: { Args: { _owner: string }; Returns: string }
      crm_account_usage: { Args: { _owner: string }; Returns: Json }
      crm_agent_reports_allowed: {
        Args: { _workspace_id: string }
        Returns: boolean
      }
      crm_apply_subscription: {
        Args: {
          _id: string
          _mp_id: string
          _paid_until: string
          _status: string
        }
        Returns: undefined
      }
      crm_broker_labels: {
        Args: { _workspace_id: string }
        Returns: {
          active: boolean
          id: string
          name: string
        }[]
      }
      crm_can_manage_global_owners: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      crm_confirm_subscription_plan_change: {
        Args: {
          _changed_at: string
          _id: string
          _mp_id: string
          _paid_until: string
          _plan: string
        }
        Returns: boolean
      }
      crm_erase_lead: {
        Args: {
          _confirmation_name: string
          _lead_id: string
          _workspace_id: string
        }
        Returns: undefined
      }
      crm_mutate_record: {
        Args: {
          _action: string
          _id?: string
          _payload?: Json
          _table: string
          _workspace_id: string
        }
        Returns: Json
      }
      crm_normalize_phone: { Args: { _value: string }; Returns: string }
      crm_plan_limit: {
        Args: { _plan: string; _resource: string }
        Returns: number
      }
      crm_storage_workspace_access: {
        Args: { _edit: boolean; _name: string }
        Returns: boolean
      }
      crm_workspace_can_access: {
        Args: { _workspace_id: string }
        Returns: boolean
      }
      crm_workspace_can_edit:
        | { Args: Record<PropertyKey, never>; Returns: boolean }
        | { Args: { _workspace_id: string }; Returns: boolean }
      crm_workspace_is_owner:
        | { Args: Record<PropertyKey, never>; Returns: boolean }
        | { Args: { _workspace_id: string }; Returns: boolean }
      crm_workspace_owner_id:
        | { Args: Record<PropertyKey, never>; Returns: string }
        | { Args: { _workspace_id: string }; Returns: string }
      crm_workspace_role:
        | { Args: Record<PropertyKey, never>; Returns: string }
        | { Args: { _workspace_id: string }; Returns: string }
      delete_crm_workspace: {
        Args: { _confirmation_name: string; _workspace_id: string }
        Returns: undefined
      }
      get_my_crm_plan: { Args: { _workspace_id?: string }; Returns: Json }
      initialize_crm_workspace: { Args: { uid: string }; Returns: undefined }
      initialize_crm_workspace_data: {
        Args: { _name: string; _owner_id: string; _workspace_id: string }
        Returns: undefined
      }
      record_crm_api_request: { Args: { key_id: string }; Returns: undefined }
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
