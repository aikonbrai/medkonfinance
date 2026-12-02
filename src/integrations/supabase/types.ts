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
      talvo_accounts: {
        Row: {
          account_type: string
          apy: number
          balance: number
          created_at: string
          id: string
          institution: string
          mask: string
          name: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          account_type: string
          apy?: number
          balance?: number
          created_at?: string
          id?: string
          institution?: string
          mask?: string
          name: string
          workspace_id: string
        }
        Update: {
          account_type?: string
          apy?: number
          balance?: number
          created_at?: string
          id?: string
          institution?: string
          mask?: string
          name?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talvo_accounts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "talvo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      talvo_activity_log: {
        Row: {
          actor_initials: string
          actor_name: string
          created_at: string
          id: string
          message: string
          target_route: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actor_initials: string
          actor_name: string
          created_at?: string
          id?: string
          message: string
          target_route?: string
          workspace_id: string
        }
        Update: {
          actor_initials?: string
          actor_name?: string
          created_at?: string
          id?: string
          message?: string
          target_route?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talvo_activity_log_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "talvo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      talvo_bills: {
        Row: {
          amount: number
          attachment_path: string | null
          attachment_url: string | null
          category: string
          code: string
          created_at: string
          description: string
          due_date: string
          id: string
          pay_on: string | null
          status: string
          vendor_initials: string
          vendor_name: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          attachment_path?: string | null
          attachment_url?: string | null
          category?: string
          code: string
          created_at?: string
          description?: string
          due_date: string
          id?: string
          pay_on?: string | null
          status?: string
          vendor_initials: string
          vendor_name: string
          workspace_id: string
        }
        Update: {
          amount?: number
          attachment_path?: string | null
          attachment_url?: string | null
          category?: string
          code?: string
          created_at?: string
          description?: string
          due_date?: string
          id?: string
          pay_on?: string | null
          status?: string
          vendor_initials?: string
          vendor_name?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talvo_bills_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "talvo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      talvo_budgets: {
        Row: {
          category: string
          created_at: string
          group_name: string
          id: string
          month_key: string
          monthly_limit: number
          spent_amount: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          group_name?: string
          id?: string
          month_key: string
          monthly_limit: number
          spent_amount?: number
          workspace_id: string
        }
        Update: {
          category?: string
          created_at?: string
          group_name?: string
          id?: string
          month_key?: string
          monthly_limit?: number
          spent_amount?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talvo_budgets_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "talvo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      talvo_cards: {
        Row: {
          card_type: string
          created_at: string
          description: string
          exp_date: string
          frozen: boolean
          holder_initials: string
          holder_name: string
          id: string
          label: string
          last4: string
          monthly_limit: number
          spent_month: number
          theme: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          card_type?: string
          created_at?: string
          description?: string
          exp_date?: string
          frozen?: boolean
          holder_initials: string
          holder_name: string
          id?: string
          label: string
          last4: string
          monthly_limit?: number
          spent_month?: number
          theme?: string
          workspace_id: string
        }
        Update: {
          card_type?: string
          created_at?: string
          description?: string
          exp_date?: string
          frozen?: boolean
          holder_initials?: string
          holder_name?: string
          id?: string
          label?: string
          last4?: string
          monthly_limit?: number
          spent_month?: number
          theme?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talvo_cards_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "talvo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      talvo_close_tasks: {
        Row: {
          created_at: string
          done: boolean
          done_at: string | null
          due_label: string
          group_name: string
          id: string
          month_key: string
          owner_initials: string
          owner_name: string
          title: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          done?: boolean
          done_at?: string | null
          due_label?: string
          group_name: string
          id?: string
          month_key: string
          owner_initials: string
          owner_name: string
          title: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          done?: boolean
          done_at?: string | null
          due_label?: string
          group_name?: string
          id?: string
          month_key?: string
          owner_initials?: string
          owner_name?: string
          title?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talvo_close_tasks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "talvo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      talvo_integration_events: {
        Row: {
          amount_cents: number | null
          created_at: string
          detail: string | null
          event_kind: string | null
          external_id: string
          id: string
          order_no: number | null
          result: string
          source: string
          transaction_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          created_at?: string
          detail?: string | null
          event_kind?: string | null
          external_id: string
          id?: string
          order_no?: number | null
          result: string
          source?: string
          transaction_id?: string | null
          workspace_id: string
        }
        Update: {
          amount_cents?: number | null
          created_at?: string
          detail?: string | null
          event_kind?: string | null
          external_id?: string
          id?: string
          order_no?: number | null
          result?: string
          source?: string
          transaction_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talvo_integration_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "talvo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      talvo_invoices: {
        Row: {
          amount: number
          attachment_path: string | null
          attachment_url: string | null
          code: string
          created_at: string
          customer_initials: string
          customer_name: string
          description: string
          due_date: string
          id: string
          issued_date: string
          last_reminded_at: string | null
          status: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          attachment_path?: string | null
          attachment_url?: string | null
          code: string
          created_at?: string
          customer_initials: string
          customer_name: string
          description?: string
          due_date: string
          id?: string
          issued_date?: string
          last_reminded_at?: string | null
          status?: string
          workspace_id: string
        }
        Update: {
          amount?: number
          attachment_path?: string | null
          attachment_url?: string | null
          code?: string
          created_at?: string
          customer_initials?: string
          customer_name?: string
          description?: string
          due_date?: string
          id?: string
          issued_date?: string
          last_reminded_at?: string | null
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talvo_invoices_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "talvo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      talvo_loans: {
        Row: {
          balance_left: number
          borrowed_amount: number
          created_at: string
          credit_limit: number
          description: string
          id: string
          kind: string
          lender: string
          monthly_payment: number
          name: string
          next_payment_date: string | null
          payments_made: number
          payoff_label: string
          rate_pct: number
          total_payments: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          balance_left?: number
          borrowed_amount?: number
          created_at?: string
          credit_limit?: number
          description?: string
          id?: string
          kind?: string
          lender: string
          monthly_payment?: number
          name: string
          next_payment_date?: string | null
          payments_made?: number
          payoff_label?: string
          rate_pct?: number
          total_payments?: number
          workspace_id: string
        }
        Update: {
          balance_left?: number
          borrowed_amount?: number
          created_at?: string
          credit_limit?: number
          description?: string
          id?: string
          kind?: string
          lender?: string
          monthly_payment?: number
          name?: string
          next_payment_date?: string | null
          payments_made?: number
          payoff_label?: string
          rate_pct?: number
          total_payments?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talvo_loans_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "talvo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      talvo_memberships: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          job_title: string
          role: string
          status: string
          user_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name: string
          id?: string
          job_title?: string
          role?: string
          status?: string
          user_id?: string | null
          workspace_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          job_title?: string
          role?: string
          status?: string
          user_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talvo_memberships_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "talvo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      talvo_payees: {
        Row: {
          category: string
          created_at: string
          email: string
          id: string
          initials: string
          kind: string
          name: string
          payment_method: string
          phone: string
          total_volume: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          email?: string
          id?: string
          initials: string
          kind?: string
          name: string
          payment_method?: string
          phone?: string
          total_volume?: number
          workspace_id: string
        }
        Update: {
          category?: string
          created_at?: string
          email?: string
          id?: string
          initials?: string
          kind?: string
          name?: string
          payment_method?: string
          phone?: string
          total_volume?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talvo_payees_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "talvo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      talvo_payroll_people: {
        Row: {
          active: boolean
          annual_salary: number
          created_at: string
          default_hours: number
          full_name: string
          hourly_rate: number
          id: string
          initials: string
          pay_type: string
          role_title: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          annual_salary?: number
          created_at?: string
          default_hours?: number
          full_name: string
          hourly_rate?: number
          id?: string
          initials: string
          pay_type?: string
          role_title: string
          workspace_id: string
        }
        Update: {
          active?: boolean
          annual_salary?: number
          created_at?: string
          default_hours?: number
          full_name?: string
          hourly_rate?: number
          id?: string
          initials?: string
          pay_type?: string
          role_title?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talvo_payroll_people_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "talvo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      talvo_payroll_runs: {
        Row: {
          created_at: string
          employer_tax_total: number
          gross_total: number
          id: string
          pay_date: string
          people_count: number
          period_label: string
          status: string
          total_cash_out: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employer_tax_total?: number
          gross_total?: number
          id?: string
          pay_date: string
          people_count?: number
          period_label: string
          status?: string
          total_cash_out?: number
          workspace_id: string
        }
        Update: {
          created_at?: string
          employer_tax_total?: number
          gross_total?: number
          id?: string
          pay_date?: string
          people_count?: number
          period_label?: string
          status?: string
          total_cash_out?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talvo_payroll_runs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "talvo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      talvo_saved_reports: {
        Row: {
          created_at: string
          id: string
          metric: string
          name: string
          range_key: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          metric: string
          name: string
          range_key: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          metric?: string
          name?: string
          range_key?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talvo_saved_reports_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "talvo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      talvo_transactions: {
        Row: {
          account_id: string | null
          account_label: string
          amount: number
          amount_cents: number | null
          balance_applied: boolean
          card_id: string | null
          category: string
          created_at: string
          description: string
          event_kind: string | null
          external_id: string | null
          id: string
          integration_issue: string | null
          order_no: number | null
          payload_hash: string | null
          payment_method: string | null
          receipt_path: string | null
          receipt_status: string
          receipt_url: string | null
          settled_at: string | null
          source: string | null
          status: string
          sublabel: string
          tx_date: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          account_label?: string
          amount: number
          amount_cents?: number | null
          balance_applied?: boolean
          card_id?: string | null
          category?: string
          created_at?: string
          description: string
          event_kind?: string | null
          external_id?: string | null
          id?: string
          integration_issue?: string | null
          order_no?: number | null
          payload_hash?: string | null
          payment_method?: string | null
          receipt_path?: string | null
          receipt_status?: string
          receipt_url?: string | null
          settled_at?: string | null
          source?: string | null
          status?: string
          sublabel?: string
          tx_date?: string
          workspace_id: string
        }
        Update: {
          account_id?: string | null
          account_label?: string
          amount?: number
          amount_cents?: number | null
          balance_applied?: boolean
          card_id?: string | null
          category?: string
          created_at?: string
          description?: string
          event_kind?: string | null
          external_id?: string | null
          id?: string
          integration_issue?: string | null
          order_no?: number | null
          payload_hash?: string | null
          payment_method?: string | null
          receipt_path?: string | null
          receipt_status?: string
          receipt_url?: string | null
          settled_at?: string | null
          source?: string | null
          status?: string
          sublabel?: string
          tx_date?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talvo_transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "talvo_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talvo_transactions_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "talvo_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talvo_transactions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "talvo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      talvo_workspaces: {
        Row: {
          address: string
          approval_threshold: number
          billing_email: string
          buffer_amount: number
          cnpj: string
          created_at: string
          created_by: string
          currency: string
          fiscal_year_start: number
          id: string
          legal_name: string
          logo_path: string | null
          logo_url: string | null
          name: string
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          approval_threshold?: number
          billing_email?: string
          buffer_amount?: number
          cnpj?: string
          created_at?: string
          created_by: string
          currency?: string
          fiscal_year_start?: number
          id?: string
          legal_name?: string
          logo_path?: string | null
          logo_url?: string | null
          name: string
          phone?: string
          updated_at?: string
        }
        Update: {
          address?: string
          approval_threshold?: number
          billing_email?: string
          buffer_amount?: number
          cnpj?: string
          created_at?: string
          created_by?: string
          currency?: string
          fiscal_year_start?: number
          id?: string
          legal_name?: string
          logo_path?: string | null
          logo_url?: string | null
          name?: string
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      medkon_ingest: {
        Args: {
          p_account_label: string
          p_amount_cents: number
          p_category: string
          p_date: string
          p_description: string
          p_external_id: string
          p_hash: string
          p_kind: string
          p_order_no: number
          p_payment_method: string
          p_settled: boolean
          p_status: string
          p_sublabel: string
          p_workspace: string
        }
        Returns: Json
      }
      talvo_current_workspace_id: {
        Args: Record<PropertyKey, never>
        Returns: string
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
