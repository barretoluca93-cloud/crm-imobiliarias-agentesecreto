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
      crm_lead_columns: {
        Row: {
          column_key: string
          created_at: string
          data_type: string
          id: string
          label: string
          owner_id: string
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
          sort_order?: number
          workspace_id?: string | null
        }
        Relationships: []
      }
      crm_leads: {
        Row: {
          campanha_anuncio: string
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
          possui_fgts: string
          prazo_compra: string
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
          campanha_anuncio?: string
          code?: never
          created_at?: string
          custom_fields?: NonNullable<Json>
          data_entrada?: string
          data_proxima_acao?: string | null
          data_visita?: string | null
          email?: string
          etapa_funil?: string
          faixa_renda?: string
          finalidade?: string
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
          possui_fgts?: string
          prazo_compra?: string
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
          campanha_anuncio?: string
          code?: never
          created_at?: string
          custom_fields?: NonNullable<Json>
          data_entrada?: string
          data_proxima_acao?: string | null
          data_visita?: string | null
          email?: string
          etapa_funil?: string
          faixa_renda?: string
          finalidade?: string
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
          possui_fgts?: string
          prazo_compra?: string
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
        Relationships: []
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
      crm_workspace_members: {
        Row: {
          email: string
          id: string
          invited_at: string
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
          created_at: string
          id: string
          name: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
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
          created_at: string
          id: string
          name: string
          owner_id: string
        }
        SetofOptions: {
          from: "*"
          to: "crm_workspaces"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      crm_can_manage_global_owners: {
        Args: Record<PropertyKey, never>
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
