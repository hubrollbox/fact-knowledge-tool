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
      actions: {
        Row: {
          created_at: string
          data: string | null
          dossier_id: string
          estado: string
          id: string
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: string | null
          dossier_id: string
          estado?: string
          id?: string
          titulo: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          data?: string | null
          dossier_id?: string
          estado?: string
          id?: string
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "actions_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers"
            referencedColumns: ["id"]
          },
        ]
      }
      alertas: {
        Row: {
          created_at: string
          data_alerta: string | null
          descricao: string | null
          id: string
          lido: boolean
          modulo: string
          referencia_id: string | null
          referencia_tipo: string | null
          tipo: string
          titulo: string
          user_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_alerta?: string | null
          descricao?: string | null
          id?: string
          lido?: boolean
          modulo: string
          referencia_id?: string | null
          referencia_tipo?: string | null
          tipo: string
          titulo: string
          user_id?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          data_alerta?: string | null
          descricao?: string | null
          id?: string
          lido?: boolean
          modulo?: string
          referencia_id?: string | null
          referencia_tipo?: string | null
          tipo?: string
          titulo?: string
          user_id?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      application_factos: {
        Row: {
          application_id: string
          facto_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          facto_id: string
          id?: string
        }
        Update: {
          application_id?: string
          facto_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "application_factos_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "application_factos_facto_id_fkey"
            columns: ["facto_id"]
            isOneToOne: false
            referencedRelation: "factos"
            referencedColumns: ["id"]
          },
        ]
      }
      applications: {
        Row: {
          argumento: string
          created_at: string | null
          dossier_id: string
          id: string
          issue_id: string
          rule_id: string
          tipo: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          argumento: string
          created_at?: string | null
          dossier_id: string
          id?: string
          issue_id: string
          rule_id: string
          tipo?: string
          updated_at?: string | null
        }
        Update: {
          argumento?: string
          created_at?: string | null
          dossier_id?: string
          id?: string
          issue_id?: string
          rule_id?: string
          tipo?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "applications_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_issue_id_fkey"
            columns: ["issue_id"]
            isOneToOne: false
            referencedRelation: "issues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "rules"
            referencedColumns: ["id"]
          },
        ]
      }
      canil_animais: {
        Row: {
          activo: boolean
          created_at: string
          data_nascimento: string | null
          foto_url: string | null
          id: string
          nome: string
          numero_chip: string | null
          numero_lop: string | null
          observacoes: string | null
          proprietario_contacto: string | null
          proprietario_nome: string | null
          raca: string | null
          sexo: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          data_nascimento?: string | null
          foto_url?: string | null
          id?: string
          nome: string
          numero_chip?: string | null
          numero_lop?: string | null
          observacoes?: string | null
          proprietario_contacto?: string | null
          proprietario_nome?: string | null
          raca?: string | null
          sexo?: string | null
          workspace_id: string
        }
        Update: {
          activo?: boolean
          created_at?: string
          data_nascimento?: string | null
          foto_url?: string | null
          id?: string
          nome?: string
          numero_chip?: string | null
          numero_lop?: string | null
          observacoes?: string | null
          proprietario_contacto?: string | null
          proprietario_nome?: string | null
          raca?: string | null
          sexo?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      canil_cachorros: {
        Row: {
          animal_id: string | null
          comprador_contacto: string | null
          comprador_nome: string | null
          cor: string | null
          created_at: string
          data_saida: string | null
          estado: string
          id: string
          ninhada_id: string
          preco_venda: number | null
          sexo: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          animal_id?: string | null
          comprador_contacto?: string | null
          comprador_nome?: string | null
          cor?: string | null
          created_at?: string
          data_saida?: string | null
          estado?: string
          id?: string
          ninhada_id: string
          preco_venda?: number | null
          sexo?: string | null
          workspace_id: string
        }
        Update: {
          animal_id?: string | null
          comprador_contacto?: string | null
          comprador_nome?: string | null
          cor?: string | null
          created_at?: string
          data_saida?: string | null
          estado?: string
          id?: string
          ninhada_id?: string
          preco_venda?: number | null
          sexo?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "canil_cachorros_workspace_animal_fkey"
            columns: ["workspace_id", "animal_id"]
            isOneToOne: false
            referencedRelation: "canil_animais"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "canil_cachorros_workspace_ninhada_fkey"
            columns: ["workspace_id", "ninhada_id"]
            isOneToOne: false
            referencedRelation: "canil_ninhadas"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      canil_ninhadas: {
        Row: {
          created_at: string
          data_cobertura: string | null
          data_parto: string | null
          id: string
          mae_id: string | null
          numero_cachorros: number | null
          numero_sobreviventes: number | null
          observacoes: string | null
          pai_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_cobertura?: string | null
          data_parto?: string | null
          id?: string
          mae_id?: string | null
          numero_cachorros?: number | null
          numero_sobreviventes?: number | null
          observacoes?: string | null
          pai_id?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          data_cobertura?: string | null
          data_parto?: string | null
          id?: string
          mae_id?: string | null
          numero_cachorros?: number | null
          numero_sobreviventes?: number | null
          observacoes?: string | null
          pai_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "canil_ninhadas_workspace_mae_fkey"
            columns: ["workspace_id", "mae_id"]
            isOneToOne: false
            referencedRelation: "canil_animais"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "canil_ninhadas_workspace_pai_fkey"
            columns: ["workspace_id", "pai_id"]
            isOneToOne: false
            referencedRelation: "canil_animais"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      canil_registos_clinicos: {
        Row: {
          animal_id: string
          created_at: string
          custo: number | null
          data_conclusao: string | null
          data_proxima: string | null
          data_registo: string
          descricao: string | null
          estado_acompanhamento: string
          id: string
          produto: string | null
          tipo: string
          veterinario: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          animal_id: string
          created_at?: string
          custo?: number | null
          data_conclusao?: string | null
          data_proxima?: string | null
          data_registo: string
          descricao?: string | null
          estado_acompanhamento?: string
          id?: string
          produto?: string | null
          tipo: string
          veterinario?: string | null
          workspace_id: string
        }
        Update: {
          animal_id?: string
          created_at?: string
          custo?: number | null
          data_conclusao?: string | null
          data_proxima?: string | null
          data_registo?: string
          descricao?: string | null
          estado_acompanhamento?: string
          id?: string
          produto?: string | null
          tipo?: string
          veterinario?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "canil_registos_clinicos_workspace_animal_fkey"
            columns: ["workspace_id", "animal_id"]
            isOneToOne: false
            referencedRelation: "canil_animais"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      canil_reservas: {
        Row: {
          animal_id: string
          box: string | null
          created_at: string
          data_entrada: string
          data_saida: string
          estado: string
          id: string
          instrucoes: string | null
          observacoes_estadia: string | null
          pago: boolean
          preco_dia: number | null
          total: number | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          animal_id: string
          box?: string | null
          created_at?: string
          data_entrada: string
          data_saida: string
          estado?: string
          id?: string
          instrucoes?: string | null
          observacoes_estadia?: string | null
          pago?: boolean
          preco_dia?: number | null
          total?: number | null
          workspace_id: string
        }
        Update: {
          animal_id?: string
          box?: string | null
          created_at?: string
          data_entrada?: string
          data_saida?: string
          estado?: string
          id?: string
          instrucoes?: string | null
          observacoes_estadia?: string | null
          pago?: boolean
          preco_dia?: number | null
          total?: number | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "canil_reservas_workspace_animal_fkey"
            columns: ["workspace_id", "animal_id"]
            isOneToOne: false
            referencedRelation: "canil_animais"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      clientes: {
        Row: {
          created_at: string | null
          email: string | null
          id: string
          morada: string | null
          nome: string
          telefone: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email?: string | null
          id?: string
          morada?: string | null
          nome: string
          telefone?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          email?: string | null
          id?: string
          morada?: string | null
          nome?: string
          telefone?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      conclusoes: {
        Row: {
          created_at: string | null
          grau_confianca: string
          id: string
          issue_id: string
          pontos_frageis: string | null
          resultado: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          grau_confianca?: string
          id?: string
          issue_id: string
          pontos_frageis?: string | null
          resultado: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          grau_confianca?: string
          id?: string
          issue_id?: string
          pontos_frageis?: string | null
          resultado?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conclusoes_issue_id_fkey"
            columns: ["issue_id"]
            isOneToOne: true
            referencedRelation: "issues"
            referencedColumns: ["id"]
          },
        ]
      }
      core_catalog_categories: {
        Row: {
          applies_to: string
          created_at: string
          created_by: string
          id: string
          is_active: boolean
          name: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          applies_to?: string
          created_at?: string
          created_by?: string
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          applies_to?: string
          created_at?: string
          created_by?: string
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "core_catalog_categories_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      core_catalog_items: {
        Row: {
          barcode: string | null
          base_price: number | null
          category_id: string | null
          created_at: string
          created_by: string
          currency_code: string | null
          default_tax_profile_id: string | null
          description: string | null
          id: string
          is_active: boolean
          item_type: string
          name: string
          reference: string | null
          unit_id: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          barcode?: string | null
          base_price?: number | null
          category_id?: string | null
          created_at?: string
          created_by?: string
          currency_code?: string | null
          default_tax_profile_id?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          item_type: string
          name: string
          reference?: string | null
          unit_id: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          barcode?: string | null
          base_price?: number | null
          category_id?: string | null
          created_at?: string
          created_by?: string
          currency_code?: string | null
          default_tax_profile_id?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          item_type?: string
          name?: string
          reference?: string | null
          unit_id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "core_catalog_items_category_workspace_fk"
            columns: ["category_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_catalog_categories"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "core_catalog_items_currency_fk"
            columns: ["currency_code"]
            isOneToOne: false
            referencedRelation: "finance_assets"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "core_catalog_items_tax_profile_workspace_fk"
            columns: ["default_tax_profile_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_tax_profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "core_catalog_items_unit_workspace_fk"
            columns: ["unit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_units"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "core_catalog_items_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      core_entities: {
        Row: {
          address: string | null
          created_at: string
          created_by: string
          email: string | null
          entity_type: string
          id: string
          name: string
          notes: string | null
          phone: string | null
          tax_id: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          created_by?: string
          email?: string | null
          entity_type?: string
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          tax_id?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          address?: string | null
          created_at?: string
          created_by?: string
          email?: string | null
          entity_type?: string
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          tax_id?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "core_entities_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      core_project_entities: {
        Row: {
          created_at: string
          created_by: string
          entity_id: string
          project_id: string
          relationship: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          entity_id: string
          project_id: string
          relationship?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          entity_id?: string
          project_id?: string
          relationship?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "core_project_entities_entity_workspace_fk"
            columns: ["entity_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_entities"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "core_project_entities_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "core_project_entities_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      core_projects: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          due_date: string | null
          id: string
          name: string
          start_date: string | null
          status: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          name: string
          start_date?: string | null
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          name?: string
          start_date?: string | null
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "core_projects_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      core_subject_entities: {
        Row: {
          created_at: string
          created_by: string
          entity_id: string
          relationship: string | null
          subject_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          entity_id: string
          relationship?: string | null
          subject_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          entity_id?: string
          relationship?: string | null
          subject_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "core_subject_entities_entity_workspace_fk"
            columns: ["entity_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_entities"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "core_subject_entities_subject_workspace_fk"
            columns: ["subject_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_subjects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "core_subject_entities_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      core_subject_projects: {
        Row: {
          created_at: string
          created_by: string
          project_id: string
          relationship: string | null
          subject_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          project_id: string
          relationship?: string | null
          subject_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          project_id?: string
          relationship?: string | null
          subject_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "core_subject_projects_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "core_subject_projects_subject_workspace_fk"
            columns: ["subject_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_subjects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "core_subject_projects_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      core_subject_tasks: {
        Row: {
          created_at: string
          created_by: string
          relationship: string | null
          subject_id: string
          task_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          relationship?: string | null
          subject_id: string
          task_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          relationship?: string | null
          subject_id?: string
          task_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "core_subject_tasks_subject_workspace_fk"
            columns: ["subject_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_subjects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "core_subject_tasks_task_workspace_fk"
            columns: ["task_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_tasks"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "core_subject_tasks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      core_subjects: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          due_date: string | null
          id: string
          reference_code: string | null
          start_date: string | null
          status: string
          subject_type: string
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          reference_code?: string | null
          start_date?: string | null
          status?: string
          subject_type?: string
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          reference_code?: string | null
          start_date?: string | null
          status?: string
          subject_type?: string
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "core_subjects_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      core_task_projects: {
        Row: {
          created_at: string
          created_by: string
          project_id: string
          task_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          project_id: string
          task_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          project_id?: string
          task_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "core_task_projects_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "core_task_projects_task_workspace_fk"
            columns: ["task_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_tasks"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "core_task_projects_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      core_tasks: {
        Row: {
          assigned_to: string | null
          created_at: string
          created_by: string
          description: string | null
          due_date: string | null
          id: string
          priority: string
          related_module: string | null
          related_record_id: string | null
          status: string
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: string
          related_module?: string | null
          related_record_id?: string | null
          status?: string
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: string
          related_module?: string | null
          related_record_id?: string | null
          status?: string
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "core_tasks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      core_tax_profiles: {
        Row: {
          code: string
          country_code: string
          created_at: string
          created_by: string
          id: string
          is_active: boolean
          name: string
          rate: number | null
          region: string | null
          treatment: string
          updated_at: string
          valid_from: string | null
          valid_until: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          country_code: string
          created_at?: string
          created_by?: string
          id?: string
          is_active?: boolean
          name: string
          rate?: number | null
          region?: string | null
          treatment: string
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
          workspace_id: string
        }
        Update: {
          code?: string
          country_code?: string
          created_at?: string
          created_by?: string
          id?: string
          is_active?: boolean
          name?: string
          rate?: number | null
          region?: string | null
          treatment?: string
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "core_tax_profiles_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      core_units: {
        Row: {
          code: string
          created_at: string
          created_by: string
          dimension: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string
          dimension?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          dimension?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "core_units_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      countdown_events: {
        Row: {
          created_at: string | null
          id: string
          settings: NonNullable<Json>
          target_date: string
          title: string
          updated_at: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          settings?: NonNullable<Json>
          target_date: string
          title: string
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          settings?: NonNullable<Json>
          target_date?: string
          title?: string
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "countdown_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      dev_adrs: {
        Row: {
          alternativas: string | null
          analise: string | null
          contexto: string | null
          created_at: string
          decisao: string | null
          estado: string
          id: string
          numero: number
          problema: string | null
          projecto_id: string
          substitui_id: string | null
          titulo: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          alternativas?: string | null
          analise?: string | null
          contexto?: string | null
          created_at?: string
          decisao?: string | null
          estado?: string
          id?: string
          numero?: number
          problema?: string | null
          projecto_id: string
          substitui_id?: string | null
          titulo: string
          workspace_id: string
        }
        Update: {
          alternativas?: string | null
          analise?: string | null
          contexto?: string | null
          created_at?: string
          decisao?: string | null
          estado?: string
          id?: string
          numero?: number
          problema?: string | null
          projecto_id?: string
          substitui_id?: string | null
          titulo?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dev_adrs_projecto_id_fkey"
            columns: ["projecto_id"]
            isOneToOne: false
            referencedRelation: "dev_projectos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dev_adrs_substitui_id_fkey"
            columns: ["substitui_id"]
            isOneToOne: false
            referencedRelation: "dev_adrs"
            referencedColumns: ["id"]
          },
        ]
      }
      dev_issues: {
        Row: {
          assignee: string | null
          created_at: string
          descricao: string | null
          estado: string
          id: string
          milestone: string | null
          prioridade: string
          projecto_id: string
          tipo: string
          titulo: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          assignee?: string | null
          created_at?: string
          descricao?: string | null
          estado?: string
          id?: string
          milestone?: string | null
          prioridade?: string
          projecto_id: string
          tipo?: string
          titulo: string
          workspace_id: string
        }
        Update: {
          assignee?: string | null
          created_at?: string
          descricao?: string | null
          estado?: string
          id?: string
          milestone?: string | null
          prioridade?: string
          projecto_id?: string
          tipo?: string
          titulo?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dev_issues_projecto_id_fkey"
            columns: ["projecto_id"]
            isOneToOne: false
            referencedRelation: "dev_projectos"
            referencedColumns: ["id"]
          },
        ]
      }
      dev_projectos: {
        Row: {
          created_at: string
          deploy_url: string | null
          descricao: string | null
          docs_url: string | null
          estado: string
          id: string
          nome: string
          repo_url: string | null
          stack: string[]
          versao_actual: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deploy_url?: string | null
          descricao?: string | null
          docs_url?: string | null
          estado?: string
          id?: string
          nome: string
          repo_url?: string | null
          stack?: string[]
          versao_actual?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          deploy_url?: string | null
          descricao?: string | null
          docs_url?: string | null
          estado?: string
          id?: string
          nome?: string
          repo_url?: string | null
          stack?: string[]
          versao_actual?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      disciplina_processos: {
        Row: {
          disciplina_id: string
          dossier_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          disciplina_id: string
          dossier_id: string
          id?: string
        }
        Update: {
          disciplina_id?: string
          dossier_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "disciplina_processos_disciplina_id_fkey"
            columns: ["disciplina_id"]
            isOneToOne: false
            referencedRelation: "disciplinas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disciplina_processos_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers"
            referencedColumns: ["id"]
          },
        ]
      }
      disciplinas: {
        Row: {
          created_at: string | null
          descricao: string | null
          docente: string | null
          docente_email: string | null
          docente_telm: string | null
          id: string
          nome: string
          regente: string | null
          regente_email: string | null
          regente_telm: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          descricao?: string | null
          docente?: string | null
          docente_email?: string | null
          docente_telm?: string | null
          id?: string
          nome: string
          regente?: string | null
          regente_email?: string | null
          regente_telm?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          descricao?: string | null
          docente?: string | null
          docente_email?: string | null
          docente_telm?: string | null
          id?: string
          nome?: string
          regente?: string | null
          regente_email?: string | null
          regente_telm?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      documentos: {
        Row: {
          checksum_sha256: string | null
          created_at: string | null
          data_documento: string | null
          descricao: string | null
          dossier_id: string
          entidade_origem: string | null
          id: string
          localizacao: string | null
          scan_engine: string | null
          scan_engine_version: string | null
          scan_sha256: string | null
          scan_signature_version: string | null
          scanned_at: string | null
          security_status: string
          storage_path: string | null
          tipo: string | null
          titulo: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          checksum_sha256?: string | null
          created_at?: string | null
          data_documento?: string | null
          descricao?: string | null
          dossier_id: string
          entidade_origem?: string | null
          id?: string
          localizacao?: string | null
          scan_engine?: string | null
          scan_engine_version?: string | null
          scan_sha256?: string | null
          scan_signature_version?: string | null
          scanned_at?: string | null
          security_status?: string
          storage_path?: string | null
          tipo?: string | null
          titulo: string
          updated_at?: string | null
        }
        Update: {
          checksum_sha256?: string | null
          created_at?: string | null
          data_documento?: string | null
          descricao?: string | null
          dossier_id?: string
          entidade_origem?: string | null
          id?: string
          localizacao?: string | null
          scan_engine?: string | null
          scan_engine_version?: string | null
          scan_sha256?: string | null
          scan_signature_version?: string | null
          scanned_at?: string | null
          security_status?: string
          storage_path?: string | null
          tipo?: string | null
          titulo?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documentos_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers"
            referencedColumns: ["id"]
          },
        ]
      }
      dossiers: {
        Row: {
          cliente_id: string | null
          created_at: string | null
          descricao: string | null
          estado: string
          id: string
          materia: string | null
          tipo: string
          titulo: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          created_at?: string | null
          descricao?: string | null
          estado?: string
          id?: string
          materia?: string | null
          tipo?: string
          titulo: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          cliente_id?: string | null
          created_at?: string | null
          descricao?: string | null
          estado?: string
          id?: string
          materia?: string | null
          tipo?: string
          titulo?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dossiers_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      factos: {
        Row: {
          created_at: string | null
          data_facto: string | null
          descricao: string
          documento_id: string | null
          dossier_id: string
          grau_certeza: string
          id: string
          observacoes: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          data_facto?: string | null
          descricao: string
          documento_id?: string | null
          dossier_id: string
          grau_certeza?: string
          id?: string
          observacoes?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          data_facto?: string | null
          descricao?: string
          documento_id?: string | null
          dossier_id?: string
          grau_certeza?: string
          id?: string
          observacoes?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "factos_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_accounts: {
        Row: {
          account_reference_masked: string | null
          account_type: string
          asset_code: string
          bank_name: string | null
          created_at: string
          created_by: string
          id: string
          is_active: boolean
          name: string
          notes: string | null
          opening_balance: number
          opening_balance_date: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          account_reference_masked?: string | null
          account_type: string
          asset_code: string
          bank_name?: string | null
          created_at?: string
          created_by?: string
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          opening_balance?: number
          opening_balance_date?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          account_reference_masked?: string | null
          account_type?: string
          asset_code?: string
          bank_name?: string | null
          created_at?: string
          created_by?: string
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          opening_balance?: number
          opening_balance_date?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_accounts_asset_code_fkey"
            columns: ["asset_code"]
            isOneToOne: false
            referencedRelation: "finance_assets"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "finance_accounts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_allocations: {
        Row: {
          amount: number
          created_at: string
          created_by: string
          id: string
          item_id: string
          transaction_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string
          id?: string
          item_id: string
          transaction_id: string
          workspace_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string
          id?: string
          item_id?: string
          transaction_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_allocations_item_workspace_fk"
            columns: ["item_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "finance_items"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "finance_allocations_transaction_workspace_fk"
            columns: ["transaction_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "finance_transactions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "finance_allocations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_assets: {
        Row: {
          asset_type: string
          code: string
          decimal_places: number
          is_active: boolean
        }
        ComputedFields: never
        Insert: {
          asset_type: string
          code: string
          decimal_places: number
          is_active?: boolean
        }
        Update: {
          asset_type?: string
          code?: string
          decimal_places?: number
          is_active?: boolean
        }
        Relationships: []
      }
      finance_audit_events: {
        Row: {
          action: string
          actor_id: string | null
          after_data: Json | null
          before_data: Json | null
          id: number
          occurred_at: string
          record_id: string
          table_name: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          id?: never
          occurred_at?: string
          record_id: string
          table_name: string
          workspace_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          id?: never
          occurred_at?: string
          record_id?: string
          table_name?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_audit_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_documents: {
        Row: {
          checksum_sha256: string | null
          created_at: string
          file_size: number
          id: string
          item_id: string | null
          media_type: string
          original_name: string
          storage_bucket: string
          storage_path: string
          transaction_id: string | null
          uploaded_by: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          checksum_sha256?: string | null
          created_at?: string
          file_size: number
          id?: string
          item_id?: string | null
          media_type: string
          original_name: string
          storage_bucket?: string
          storage_path: string
          transaction_id?: string | null
          uploaded_by: string
          workspace_id: string
        }
        Update: {
          checksum_sha256?: string | null
          created_at?: string
          file_size?: number
          id?: string
          item_id?: string | null
          media_type?: string
          original_name?: string
          storage_bucket?: string
          storage_path?: string
          transaction_id?: string | null
          uploaded_by?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_documents_item_workspace_fk"
            columns: ["item_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "finance_items"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "finance_documents_transaction_workspace_fk"
            columns: ["transaction_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "finance_transactions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "finance_documents_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_import_batches: {
        Row: {
          account_id: string
          confirmed_at: string | null
          created_at: string
          created_by: string
          duplicate_rows: number
          id: string
          imported_rows: number
          invalid_rows: number
          source_file_name: string
          status: string
          total_rows: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          confirmed_at?: string | null
          created_at?: string
          created_by?: string
          duplicate_rows?: number
          id?: string
          imported_rows?: number
          invalid_rows?: number
          source_file_name: string
          status?: string
          total_rows: number
          workspace_id: string
        }
        Update: {
          account_id?: string
          confirmed_at?: string | null
          created_at?: string
          created_by?: string
          duplicate_rows?: number
          id?: string
          imported_rows?: number
          invalid_rows?: number
          source_file_name?: string
          status?: string
          total_rows?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_import_batches_account_workspace_fk"
            columns: ["account_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "finance_import_batches_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_import_rows: {
        Row: {
          account_id: string
          amount: number
          batch_id: string
          created_at: string
          description: string
          external_reference: string | null
          fingerprint: string
          id: string
          row_number: number
          status: string
          transaction_date: string
          transaction_id: string | null
          transaction_type: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          batch_id: string
          created_at?: string
          description: string
          external_reference?: string | null
          fingerprint: string
          id?: string
          row_number: number
          status?: string
          transaction_date: string
          transaction_id?: string | null
          transaction_type: string
          workspace_id: string
        }
        Update: {
          account_id?: string
          amount?: number
          batch_id?: string
          created_at?: string
          description?: string
          external_reference?: string | null
          fingerprint?: string
          id?: string
          row_number?: number
          status?: string
          transaction_date?: string
          transaction_id?: string | null
          transaction_type?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_import_rows_account_workspace_fk"
            columns: ["account_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "finance_import_rows_batch_workspace_fk"
            columns: ["batch_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "finance_import_batches"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "finance_import_rows_transaction_workspace_fk"
            columns: ["transaction_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "finance_transactions"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      finance_items: {
        Row: {
          amount: number
          asset_code: string
          created_at: string
          created_by: string
          description: string
          document_reference: string | null
          due_date: string | null
          entity_id: string | null
          id: string
          issue_date: string | null
          item_type: string
          notes: string | null
          project_id: string | null
          source_module: string | null
          source_record_id: string | null
          status: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          asset_code: string
          created_at?: string
          created_by?: string
          description: string
          document_reference?: string | null
          due_date?: string | null
          entity_id?: string | null
          id?: string
          issue_date?: string | null
          item_type: string
          notes?: string | null
          project_id?: string | null
          source_module?: string | null
          source_record_id?: string | null
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          amount?: number
          asset_code?: string
          created_at?: string
          created_by?: string
          description?: string
          document_reference?: string | null
          due_date?: string | null
          entity_id?: string | null
          id?: string
          issue_date?: string | null
          item_type?: string
          notes?: string | null
          project_id?: string | null
          source_module?: string | null
          source_record_id?: string | null
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_items_asset_code_fkey"
            columns: ["asset_code"]
            isOneToOne: false
            referencedRelation: "finance_assets"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "finance_items_entity_workspace_fk"
            columns: ["entity_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_entities"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "finance_items_project_workspace_fk"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "finance_items_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_transactions: {
        Row: {
          account_id: string
          amount: number
          asset_code: string
          created_at: string
          created_by: string
          description: string
          external_reference: string | null
          id: string
          item_id: string | null
          notes: string | null
          transaction_date: string
          transaction_type: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          asset_code: string
          created_at?: string
          created_by?: string
          description: string
          external_reference?: string | null
          id?: string
          item_id?: string | null
          notes?: string | null
          transaction_date: string
          transaction_type: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          account_id?: string
          amount?: number
          asset_code?: string
          created_at?: string
          created_by?: string
          description?: string
          external_reference?: string | null
          id?: string
          item_id?: string | null
          notes?: string | null
          transaction_date?: string
          transaction_type?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_transactions_account_workspace_fk"
            columns: ["account_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "finance_transactions_asset_code_fkey"
            columns: ["asset_code"]
            isOneToOne: false
            referencedRelation: "finance_assets"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "finance_transactions_item_workspace_fk"
            columns: ["item_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "finance_items"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "finance_transactions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_transfers: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          exchange_rate: number | null
          fee_amount: number
          fee_asset_code: string | null
          from_account_id: string
          from_amount: number
          from_asset_code: string
          from_transaction_id: string
          id: string
          to_account_id: string
          to_amount: number
          to_asset_code: string
          to_transaction_id: string
          transfer_date: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          description?: string | null
          exchange_rate?: number | null
          fee_amount?: number
          fee_asset_code?: string | null
          from_account_id: string
          from_amount: number
          from_asset_code: string
          from_transaction_id: string
          id?: string
          to_account_id: string
          to_amount: number
          to_asset_code: string
          to_transaction_id: string
          transfer_date: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          exchange_rate?: number | null
          fee_amount?: number
          fee_asset_code?: string | null
          from_account_id?: string
          from_amount?: number
          from_asset_code?: string
          from_transaction_id?: string
          id?: string
          to_account_id?: string
          to_amount?: number
          to_asset_code?: string
          to_transaction_id?: string
          transfer_date?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_transfers_fee_asset_code_fkey"
            columns: ["fee_asset_code"]
            isOneToOne: false
            referencedRelation: "finance_assets"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "finance_transfers_from_account_fk"
            columns: ["from_account_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "finance_transfers_from_asset_code_fkey"
            columns: ["from_asset_code"]
            isOneToOne: false
            referencedRelation: "finance_assets"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "finance_transfers_from_tx_fk"
            columns: ["from_transaction_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "finance_transactions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "finance_transfers_to_account_fk"
            columns: ["to_account_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "finance_transfers_to_asset_code_fkey"
            columns: ["to_asset_code"]
            isOneToOne: false
            referencedRelation: "finance_assets"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "finance_transfers_to_tx_fk"
            columns: ["to_transaction_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "finance_transactions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "finance_transfers_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      fkt_account_approval_audit: {
        Row: {
          action: string
          actor_email: string
          actor_user_id: string
          created_at: string
          id: string
          note: string | null
          target_email: string
          target_user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email: string
          actor_user_id: string
          created_at?: string
          id?: string
          note?: string | null
          target_email: string
          target_user_id: string
        }
        Update: {
          action?: string
          actor_email?: string
          actor_user_id?: string
          created_at?: string
          id?: string
          note?: string | null
          target_email?: string
          target_user_id?: string
        }
        Relationships: []
      }
      fkt_account_approvals: {
        Row: {
          requested_at: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          requested_at?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
        }
        Update: {
          requested_at?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      fkt_demo_provision_audit: {
        Row: {
          action: string
          actor_user_id: string | null
          created_accounts: string[]
          created_at: string
          id: string
          status: string
          target_emails: string[]
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          created_accounts?: string[]
          created_at?: string
          id?: string
          status: string
          target_emails?: string[]
          workspace_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_accounts?: string[]
          created_at?: string
          id?: string
          status?: string
          target_emails?: string[]
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fkt_demo_provision_audit_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      fkt_global_admin_audit: {
        Row: {
          action: string
          actor_user_id: string
          created_at: string
          id: string
          note: string | null
          target_email: string
          target_user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id: string
          created_at?: string
          id?: string
          note?: string | null
          target_email: string
          target_user_id: string
        }
        Update: {
          action?: string
          actor_user_id?: string
          created_at?: string
          id?: string
          note?: string | null
          target_email?: string
          target_user_id?: string
        }
        Relationships: []
      }
      fkt_global_admin_module_audit: {
        Row: {
          action: string
          actor_user_id: string
          created_at: string
          id: string
          module_slug: string
          note: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id: string
          created_at?: string
          id?: string
          module_slug: string
          note?: string | null
          workspace_id: string
        }
        Update: {
          action?: string
          actor_user_id?: string
          created_at?: string
          id?: string
          module_slug?: string
          note?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fkt_global_admin_module_audit_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      fkt_global_admins: {
        Row: {
          created_at: string
          created_by: string | null
          note: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          note?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          note?: string | null
          user_id?: string
        }
        Relationships: []
      }
      fkt_support_attachments: {
        Row: {
          checksum_sha256: string | null
          content_type: string | null
          created_at: string
          file_name: string
          file_size: number
          id: string
          scan_engine: string | null
          scan_engine_version: string | null
          scan_sha256: string | null
          scan_signature_version: string | null
          scanned_at: string | null
          security_status: string
          storage_path: string
          ticket_id: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          checksum_sha256?: string | null
          content_type?: string | null
          created_at?: string
          file_name: string
          file_size: number
          id?: string
          scan_engine?: string | null
          scan_engine_version?: string | null
          scan_sha256?: string | null
          scan_signature_version?: string | null
          scanned_at?: string | null
          security_status?: string
          storage_path: string
          ticket_id: string
          uploaded_by: string
        }
        Update: {
          checksum_sha256?: string | null
          content_type?: string | null
          created_at?: string
          file_name?: string
          file_size?: number
          id?: string
          scan_engine?: string | null
          scan_engine_version?: string | null
          scan_sha256?: string | null
          scan_signature_version?: string | null
          scanned_at?: string | null
          security_status?: string
          storage_path?: string
          ticket_id?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "fkt_support_attachments_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "fkt_support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      fkt_support_faq: {
        Row: {
          answer: string
          category: string
          created_at: string
          created_by: string | null
          id: string
          is_published: boolean
          module: string
          question: string
          reviewed_at: string | null
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          answer: string
          category: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_published?: boolean
          module: string
          question: string
          reviewed_at?: string | null
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          answer?: string
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_published?: boolean
          module?: string
          question?: string
          reviewed_at?: string | null
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      fkt_support_messages: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          ticket_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fkt_support_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "fkt_support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      fkt_support_ticket_events: {
        Row: {
          actor_id: string | null
          created_at: string
          event_type: string
          id: string
          new_status: string
          old_status: string | null
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          new_status: string
          old_status?: string | null
          ticket_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          new_status?: string
          old_status?: string | null
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fkt_support_ticket_events_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "fkt_support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      fkt_support_tickets: {
        Row: {
          category: string
          created_at: string
          created_by: string
          description: string
          id: string
          module: string
          reference_code: string
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          created_by: string
          description: string
          id?: string
          module: string
          reference_code?: string
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string
          description?: string
          id?: string
          module?: string
          reference_code?: string
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      fleet_assets: {
        Row: {
          asset_type: string
          created_at: string
          created_by: string
          display_name: string
          energy_source: string | null
          id: string
          internal_reference: string | null
          make: string | null
          manufacture_year: number | null
          model: string | null
          notes: string | null
          registration_number: string | null
          serial_number: string | null
          status: string
          updated_at: string
          vin: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          asset_type: string
          created_at?: string
          created_by?: string
          display_name: string
          energy_source?: string | null
          id?: string
          internal_reference?: string | null
          make?: string | null
          manufacture_year?: number | null
          model?: string | null
          notes?: string | null
          registration_number?: string | null
          serial_number?: string | null
          status?: string
          updated_at?: string
          vin?: string | null
          workspace_id: string
        }
        Update: {
          asset_type?: string
          created_at?: string
          created_by?: string
          display_name?: string
          energy_source?: string | null
          id?: string
          internal_reference?: string | null
          make?: string | null
          manufacture_year?: number | null
          model?: string | null
          notes?: string | null
          registration_number?: string | null
          serial_number?: string | null
          status?: string
          updated_at?: string
          vin?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fleet_assets_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      fleet_assignments: {
        Row: {
          asset_id: string
          assignment_type: string
          created_at: string
          created_by: string
          ends_at: string | null
          id: string
          notes: string | null
          person_entity_id: string
          starts_at: string
          status: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          assignment_type?: string
          created_at?: string
          created_by?: string
          ends_at?: string | null
          id?: string
          notes?: string | null
          person_entity_id: string
          starts_at: string
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          asset_id?: string
          assignment_type?: string
          created_at?: string
          created_by?: string
          ends_at?: string | null
          id?: string
          notes?: string | null
          person_entity_id?: string
          starts_at?: string
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fleet_assignments_asset_workspace_fk"
            columns: ["asset_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "fleet_assets"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "fleet_assignments_person_workspace_fk"
            columns: ["person_entity_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_entities"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "fleet_assignments_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      fleet_contract_economic_components: {
        Row: {
          asset_code: string
          calculation_basis: string
          calculation_notes: string | null
          component_kind: string
          contract_id: string
          contract_version_id: string
          created_at: string
          created_by: string
          description: string
          fixed_amount: number | null
          id: string
          periodicity: string
          rate: number | null
          settlement_direction: string
          valid_from: string
          valid_until: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          asset_code: string
          calculation_basis: string
          calculation_notes?: string | null
          component_kind: string
          contract_id: string
          contract_version_id: string
          created_at?: string
          created_by?: string
          description: string
          fixed_amount?: number | null
          id?: string
          periodicity: string
          rate?: number | null
          settlement_direction: string
          valid_from: string
          valid_until?: string | null
          workspace_id: string
        }
        Update: {
          asset_code?: string
          calculation_basis?: string
          calculation_notes?: string | null
          component_kind?: string
          contract_id?: string
          contract_version_id?: string
          created_at?: string
          created_by?: string
          description?: string
          fixed_amount?: number | null
          id?: string
          periodicity?: string
          rate?: number | null
          settlement_direction?: string
          valid_from?: string
          valid_until?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fleet_contract_economic_components_asset_code_fkey"
            columns: ["asset_code"]
            isOneToOne: false
            referencedRelation: "finance_assets"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "fleet_contract_economic_components_contract_fk"
            columns: ["contract_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "fleet_contracts"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "fleet_contract_economic_components_version_contract_fk"
            columns: ["contract_version_id", "contract_id"]
            isOneToOne: false
            referencedRelation: "fleet_contract_versions"
            referencedColumns: ["id", "contract_id"]
          },
          {
            foreignKeyName: "fleet_contract_economic_components_version_fk"
            columns: ["contract_version_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "fleet_contract_versions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "fleet_contract_economic_components_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      fleet_contract_revenue_commitments: {
        Row: {
          amount: number
          asset_code: string
          contract_id: string
          contract_version_id: string
          created_at: string
          created_by: string
          description: string
          due_date: string | null
          id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          asset_code: string
          contract_id: string
          contract_version_id: string
          created_at?: string
          created_by?: string
          description: string
          due_date?: string | null
          id?: string
          workspace_id: string
        }
        Update: {
          amount?: number
          asset_code?: string
          contract_id?: string
          contract_version_id?: string
          created_at?: string
          created_by?: string
          description?: string
          due_date?: string | null
          id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fleet_contract_revenue_commitments_asset_code_fkey"
            columns: ["asset_code"]
            isOneToOne: false
            referencedRelation: "finance_assets"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "fleet_contract_revenue_commitments_contract_fk"
            columns: ["contract_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "fleet_contracts"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "fleet_contract_revenue_commitments_version_fk"
            columns: ["contract_version_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "fleet_contract_versions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "fleet_contract_revenue_commitments_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      fleet_contract_versions: {
        Row: {
          contract_id: string
          created_at: string
          created_by: string
          id: string
          notes: string | null
          terms: NonNullable<Json>
          valid_from: string
          valid_until: string | null
          version_number: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          contract_id: string
          created_at?: string
          created_by?: string
          id?: string
          notes?: string | null
          terms?: NonNullable<Json>
          valid_from: string
          valid_until?: string | null
          version_number: number
          workspace_id: string
        }
        Update: {
          contract_id?: string
          created_at?: string
          created_by?: string
          id?: string
          notes?: string | null
          terms?: NonNullable<Json>
          valid_from?: string
          valid_until?: string | null
          version_number?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fleet_contract_versions_contract_workspace_fk"
            columns: ["contract_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "fleet_contracts"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "fleet_contract_versions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      fleet_contracts: {
        Row: {
          contract_type: string
          counterparty_entity_id: string
          created_at: string
          created_by: string
          id: string
          reference: string | null
          status: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          contract_type: string
          counterparty_entity_id: string
          created_at?: string
          created_by?: string
          id?: string
          reference?: string | null
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          contract_type?: string
          counterparty_entity_id?: string
          created_at?: string
          created_by?: string
          id?: string
          reference?: string | null
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fleet_contracts_counterparty_workspace_fk"
            columns: ["counterparty_entity_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_entities"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "fleet_contracts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      fleet_events: {
        Row: {
          amount: number | null
          asset_id: string
          created_at: string
          created_by: string
          currency: string
          description: string | null
          event_type: string
          id: string
          occurred_at: string
          odometer_reading: number | null
          title: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          asset_id: string
          created_at?: string
          created_by?: string
          currency?: string
          description?: string | null
          event_type: string
          id?: string
          occurred_at: string
          odometer_reading?: number | null
          title: string
          workspace_id: string
        }
        Update: {
          amount?: number | null
          asset_id?: string
          created_at?: string
          created_by?: string
          currency?: string
          description?: string | null
          event_type?: string
          id?: string
          occurred_at?: string
          odometer_reading?: number | null
          title?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fleet_events_asset_workspace_fk"
            columns: ["asset_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "fleet_assets"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "fleet_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      fleet_import_audit_events: {
        Row: {
          action: string
          actor_id: string
          batch_id: string | null
          file_sha256: string
          id: string
          metadata: NonNullable<Json>
          occurred_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          batch_id?: string | null
          file_sha256: string
          id?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          workspace_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          batch_id?: string | null
          file_sha256?: string
          id?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fleet_import_audit_events_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "fleet_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fleet_import_audit_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      fleet_import_batches: {
        Row: {
          accepted_rows: number
          adapter_key: string | null
          created_at: string
          created_by: string
          declared_currency: string | null
          declared_timezone: string | null
          file_name: string
          file_sha256: string
          file_size_bytes: number
          id: string
          mapping_version: number | null
          period_end: string | null
          period_start: string | null
          provider_report_type: string
          rejected_rows: number
          source_id: string
          status: string
          total_rows: number
          updated_at: string
          warnings: NonNullable<Json>
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_rows?: number
          adapter_key?: string | null
          created_at?: string
          created_by?: string
          declared_currency?: string | null
          declared_timezone?: string | null
          file_name: string
          file_sha256: string
          file_size_bytes: number
          id?: string
          mapping_version?: number | null
          period_end?: string | null
          period_start?: string | null
          provider_report_type: string
          rejected_rows?: number
          source_id: string
          status?: string
          total_rows?: number
          updated_at?: string
          warnings?: NonNullable<Json>
          workspace_id: string
        }
        Update: {
          accepted_rows?: number
          adapter_key?: string | null
          created_at?: string
          created_by?: string
          declared_currency?: string | null
          declared_timezone?: string | null
          file_name?: string
          file_sha256?: string
          file_size_bytes?: number
          id?: string
          mapping_version?: number | null
          period_end?: string | null
          period_start?: string | null
          provider_report_type?: string
          rejected_rows?: number
          source_id?: string
          status?: string
          total_rows?: number
          updated_at?: string
          warnings?: NonNullable<Json>
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fleet_import_batches_source_workspace_fk"
            columns: ["source_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "fleet_sources"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "fleet_import_batches_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      fleet_import_calculations: {
        Row: {
          asset_code: string
          calculated_amount: number
          calculation_basis: string
          calculation_rate: number
          calculation_snapshot: NonNullable<Json>
          component_id: string
          contract_id: string
          contract_version_id: string
          created_at: string
          created_by: string
          finance_item_id: string | null
          id: string
          import_batch_id: string
          import_row_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          settlement_direction: string
          source_amount: number
          source_asset_code: string
          status: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          asset_code: string
          calculated_amount: number
          calculation_basis: string
          calculation_rate: number
          calculation_snapshot: NonNullable<Json>
          component_id: string
          contract_id: string
          contract_version_id: string
          created_at?: string
          created_by?: string
          finance_item_id?: string | null
          id?: string
          import_batch_id: string
          import_row_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          settlement_direction: string
          source_amount: number
          source_asset_code: string
          status?: string
          workspace_id: string
        }
        Update: {
          asset_code?: string
          calculated_amount?: number
          calculation_basis?: string
          calculation_rate?: number
          calculation_snapshot?: NonNullable<Json>
          component_id?: string
          contract_id?: string
          contract_version_id?: string
          created_at?: string
          created_by?: string
          finance_item_id?: string | null
          id?: string
          import_batch_id?: string
          import_row_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          settlement_direction?: string
          source_amount?: number
          source_asset_code?: string
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fleet_import_calculations_asset_code_fkey"
            columns: ["asset_code"]
            isOneToOne: false
            referencedRelation: "finance_assets"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "fleet_import_calculations_batch_fk"
            columns: ["import_batch_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "fleet_import_batches"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "fleet_import_calculations_component_fk"
            columns: ["component_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "fleet_contract_economic_components"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "fleet_import_calculations_contract_fk"
            columns: ["contract_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "fleet_contracts"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "fleet_import_calculations_finance_item_fk"
            columns: ["finance_item_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "finance_items"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "fleet_import_calculations_row_fk"
            columns: ["import_row_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "fleet_import_rows"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "fleet_import_calculations_version_fk"
            columns: ["contract_version_id", "contract_id"]
            isOneToOne: false
            referencedRelation: "fleet_contract_versions"
            referencedColumns: ["id", "contract_id"]
          },
          {
            foreignKeyName: "fleet_import_calculations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      fleet_import_rows: {
        Row: {
          batch_id: string
          created_at: string
          id: string
          mapping_status: string
          normalized_payload: NonNullable<Json>
          row_fingerprint: string
          row_status: string
          source_payload: NonNullable<Json>
          source_record_key: string | null
          source_row_number: number
          warnings: NonNullable<Json>
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          id?: string
          mapping_status?: string
          normalized_payload?: NonNullable<Json>
          row_fingerprint: string
          row_status?: string
          source_payload?: NonNullable<Json>
          source_record_key?: string | null
          source_row_number: number
          warnings?: NonNullable<Json>
          workspace_id: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          id?: string
          mapping_status?: string
          normalized_payload?: NonNullable<Json>
          row_fingerprint?: string
          row_status?: string
          source_payload?: NonNullable<Json>
          source_record_key?: string | null
          source_row_number?: number
          warnings?: NonNullable<Json>
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fleet_import_rows_batch_workspace_fk"
            columns: ["batch_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "fleet_import_batches"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      fleet_maintenance_plans: {
        Row: {
          asset_id: string
          completed_at: string | null
          created_at: string
          created_by: string
          due_date: string | null
          due_odometer: number | null
          id: string
          notes: string | null
          status: string
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          completed_at?: string | null
          created_at?: string
          created_by?: string
          due_date?: string | null
          due_odometer?: number | null
          id?: string
          notes?: string | null
          status?: string
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          asset_id?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string
          due_date?: string | null
          due_odometer?: number | null
          id?: string
          notes?: string | null
          status?: string
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fleet_maintenance_plan_asset_workspace_fk"
            columns: ["asset_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "fleet_assets"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "fleet_maintenance_plans_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      fleet_sources: {
        Row: {
          created_at: string
          created_by: string
          id: string
          notes: string | null
          provider: string
          report_type: string
          source_label: string
          status: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          notes?: string | null
          provider: string
          report_type: string
          source_label: string
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          notes?: string | null
          provider?: string
          report_type?: string
          source_label?: string
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fleet_sources_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      inspect_access_events: {
        Row: {
          actor_id: string
          audit_id: string
          created_at: string
          event_type: string
          grant_id: string | null
          id: string
          inspect_organisation_id: string
          invitation_id: string | null
          normalized_email: string | null
          permission_code: string | null
          reason: string | null
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          audit_id: string
          created_at?: string
          event_type: string
          grant_id?: string | null
          id?: string
          inspect_organisation_id: string
          invitation_id?: string | null
          normalized_email?: string | null
          permission_code?: string | null
          reason?: string | null
          target_user_id?: string | null
        }
        Update: {
          actor_id?: string
          audit_id?: string
          created_at?: string
          event_type?: string
          grant_id?: string | null
          id?: string
          inspect_organisation_id?: string
          invitation_id?: string | null
          normalized_email?: string | null
          permission_code?: string | null
          reason?: string | null
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_access_events_audit_org_fk"
            columns: ["audit_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_audits"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
          {
            foreignKeyName: "inspect_access_events_grant_fk"
            columns: ["grant_id", "audit_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_access_grants"
            referencedColumns: ["id", "audit_id", "inspect_organisation_id"]
          },
          {
            foreignKeyName: "inspect_access_events_invitation_fk"
            columns: ["invitation_id", "audit_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_access_invitations"
            referencedColumns: ["id", "audit_id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_access_grant_permissions: {
        Row: {
          audit_id: string
          created_at: string
          created_by: string
          grant_id: string
          inspect_organisation_id: string
          permission_code: string
        }
        ComputedFields: never
        Insert: {
          audit_id: string
          created_at?: string
          created_by: string
          grant_id: string
          inspect_organisation_id: string
          permission_code: string
        }
        Update: {
          audit_id?: string
          created_at?: string
          created_by?: string
          grant_id?: string
          inspect_organisation_id?: string
          permission_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_access_grant_permissions_grant_fk"
            columns: ["grant_id", "audit_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_access_grants"
            referencedColumns: ["id", "audit_id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_access_grants: {
        Row: {
          accepted_at: string
          accepted_by: string
          audit_id: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          inspect_organisation_id: string
          invitation_id: string
          revoked_at: string | null
          revoked_by: string | null
          revoked_reason: string | null
          status: string
          updated_at: string
          updated_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          accepted_by: string
          audit_id: string
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          inspect_organisation_id: string
          invitation_id: string
          revoked_at?: string | null
          revoked_by?: string | null
          revoked_reason?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
          user_id: string
        }
        Update: {
          accepted_at?: string
          accepted_by?: string
          audit_id?: string
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          inspect_organisation_id?: string
          invitation_id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          revoked_reason?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_access_grants_audit_org_fk"
            columns: ["audit_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_audits"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
          {
            foreignKeyName: "inspect_access_grants_invitation_fk"
            columns: ["invitation_id", "audit_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_access_invitations"
            referencedColumns: ["id", "audit_id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_access_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          audit_id: string
          consumed_at: string | null
          created_at: string
          created_by: string
          expires_at: string
          id: string
          inspect_organisation_id: string
          normalized_email: string
          requested_permissions: string[]
          revoked_at: string | null
          revoked_by: string | null
          revoked_reason: string | null
          status: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          audit_id: string
          consumed_at?: string | null
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          inspect_organisation_id: string
          normalized_email: string
          requested_permissions: string[]
          revoked_at?: string | null
          revoked_by?: string | null
          revoked_reason?: string | null
          status?: string
          token_hash: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          audit_id?: string
          consumed_at?: string | null
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          inspect_organisation_id?: string
          normalized_email?: string
          requested_permissions?: string[]
          revoked_at?: string | null
          revoked_by?: string | null
          revoked_reason?: string | null
          status?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_access_invitations_audit_org_fk"
            columns: ["audit_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_audits"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_areas: {
        Row: {
          code: string
          created_at: string
          created_by: string
          description: string | null
          establishment_id: string
          id: string
          inspect_organisation_id: string
          name: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string
          description?: string | null
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          name: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          description?: string | null
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          name?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_areas_establishment_org_fk"
            columns: ["establishment_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_establishments"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_audit_assignment_events: {
        Row: {
          actor_id: string
          assignment_id: string
          audit_id: string
          created_at: string
          event_type: string
          from_role: string | null
          from_status: string | null
          id: string
          inspect_organisation_id: string
          reason: string | null
          to_role: string
          to_status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          assignment_id: string
          audit_id: string
          created_at?: string
          event_type: string
          from_role?: string | null
          from_status?: string | null
          id?: string
          inspect_organisation_id: string
          reason?: string | null
          to_role: string
          to_status: string
          user_id: string
        }
        Update: {
          actor_id?: string
          assignment_id?: string
          audit_id?: string
          created_at?: string
          event_type?: string
          from_role?: string | null
          from_status?: string | null
          id?: string
          inspect_organisation_id?: string
          reason?: string | null
          to_role?: string
          to_status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_audit_assignment_events_assignment_fk"
            columns: ["assignment_id", "audit_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_audit_assignments"
            referencedColumns: ["id", "audit_id", "inspect_organisation_id"]
          },
          {
            foreignKeyName: "inspect_audit_assignment_events_audit_org_fk"
            columns: ["audit_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_audits"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_audit_assignments: {
        Row: {
          assigned_by: string
          assignment_role: string
          audit_id: string
          created_at: string
          created_by: string
          id: string
          inspect_organisation_id: string
          revoke_reason: string | null
          revoked_at: string | null
          revoked_by: string | null
          status: string
          updated_at: string
          updated_by: string | null
          user_id: string
          valid_from: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string
          assignment_role: string
          audit_id: string
          created_at?: string
          created_by?: string
          id?: string
          inspect_organisation_id: string
          revoke_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
          user_id: string
          valid_from?: string
          valid_until?: string | null
        }
        Update: {
          assigned_by?: string
          assignment_role?: string
          audit_id?: string
          created_at?: string
          created_by?: string
          id?: string
          inspect_organisation_id?: string
          revoke_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
          user_id?: string
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_audit_assignments_audit_org_fk"
            columns: ["audit_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_audits"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
          {
            foreignKeyName: "inspect_audit_assignments_inspect_organisation_id_fkey"
            columns: ["inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      inspect_audit_criteria: {
        Row: {
          applicability_note: string | null
          applicability_rule: string | null
          code: string
          created_at: string
          created_by: string
          guidance: string | null
          id: string
          inspect_organisation_id: string
          is_mandatory: boolean
          reference_locator: string | null
          reference_source: string | null
          reference_version: string | null
          response_type: string
          section_id: string
          template_version_id: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          applicability_note?: string | null
          applicability_rule?: string | null
          code: string
          created_at?: string
          created_by?: string
          guidance?: string | null
          id?: string
          inspect_organisation_id: string
          is_mandatory?: boolean
          reference_locator?: string | null
          reference_source?: string | null
          reference_version?: string | null
          response_type: string
          section_id: string
          template_version_id: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          applicability_note?: string | null
          applicability_rule?: string | null
          code?: string
          created_at?: string
          created_by?: string
          guidance?: string | null
          id?: string
          inspect_organisation_id?: string
          is_mandatory?: boolean
          reference_locator?: string | null
          reference_source?: string | null
          reference_version?: string | null
          response_type?: string
          section_id?: string
          template_version_id?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_audit_criteria_inspect_organisation_id_fkey"
            columns: ["inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inspect_audit_criteria_section_version_org_fk"
            columns: [
              "section_id",
              "template_version_id",
              "inspect_organisation_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_audit_sections"
            referencedColumns: [
              "id",
              "template_version_id",
              "inspect_organisation_id",
            ]
          },
        ]
      }
      inspect_audit_evidence: {
        Row: {
          audit_id: string
          establishment_id: string
          evidence_kind: string
          id: string
          inspect_organisation_id: string
          mime_type: string
          original_name: string
          size_bytes: number
          storage_path: string
          uploaded_at: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          audit_id: string
          establishment_id: string
          evidence_kind: string
          id?: string
          inspect_organisation_id: string
          mime_type: string
          original_name: string
          size_bytes: number
          storage_path: string
          uploaded_at?: string
          uploaded_by: string
        }
        Update: {
          audit_id?: string
          establishment_id?: string
          evidence_kind?: string
          id?: string
          inspect_organisation_id?: string
          mime_type?: string
          original_name?: string
          size_bytes?: number
          storage_path?: string
          uploaded_at?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_audit_evidence_audit_scope_fk"
            columns: ["audit_id", "inspect_organisation_id", "establishment_id"]
            isOneToOne: false
            referencedRelation: "inspect_audits"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_audit_internal_notes: {
        Row: {
          audit_id: string
          classification: string | null
          created_at: string
          created_by: string
          id: string
          inspect_organisation_id: string
          note: string
        }
        ComputedFields: never
        Insert: {
          audit_id: string
          classification?: string | null
          created_at?: string
          created_by?: string
          id?: string
          inspect_organisation_id: string
          note: string
        }
        Update: {
          audit_id?: string
          classification?: string | null
          created_at?: string
          created_by?: string
          id?: string
          inspect_organisation_id?: string
          note?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_audit_internal_notes_audit_scope_fk"
            columns: ["audit_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_audits"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_audit_measurements: {
        Row: {
          applicable_limit: string | null
          audit_id: string
          audit_result_id: string
          created_by: string
          equipment_label: string | null
          id: string
          inspect_organisation_id: string
          location_label: string | null
          measured_at: string
          numeric_value: number
          parameter_name: string
          recorded_at: string
          rule_reference: string | null
          rule_version: string | null
          unit_code: string
        }
        ComputedFields: never
        Insert: {
          applicable_limit?: string | null
          audit_id: string
          audit_result_id: string
          created_by?: string
          equipment_label?: string | null
          id?: string
          inspect_organisation_id: string
          location_label?: string | null
          measured_at: string
          numeric_value: number
          parameter_name: string
          recorded_at?: string
          rule_reference?: string | null
          rule_version?: string | null
          unit_code: string
        }
        Update: {
          applicable_limit?: string | null
          audit_id?: string
          audit_result_id?: string
          created_by?: string
          equipment_label?: string | null
          id?: string
          inspect_organisation_id?: string
          location_label?: string | null
          measured_at?: string
          numeric_value?: number
          parameter_name?: string
          recorded_at?: string
          rule_reference?: string | null
          rule_version?: string | null
          unit_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_audit_measurements_result_scope_fk"
            columns: ["audit_result_id", "audit_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_audit_results"
            referencedColumns: ["id", "audit_id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_audit_result_events: {
        Row: {
          actor_id: string
          audit_id: string
          created_at: string
          event_type: string
          from_justification: string | null
          from_observation: string | null
          from_status: string | null
          id: string
          inspect_organisation_id: string
          result_id: string
          to_justification: string | null
          to_observation: string | null
          to_status: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          audit_id: string
          created_at?: string
          event_type: string
          from_justification?: string | null
          from_observation?: string | null
          from_status?: string | null
          id?: string
          inspect_organisation_id: string
          result_id: string
          to_justification?: string | null
          to_observation?: string | null
          to_status: string
        }
        Update: {
          actor_id?: string
          audit_id?: string
          created_at?: string
          event_type?: string
          from_justification?: string | null
          from_observation?: string | null
          from_status?: string | null
          id?: string
          inspect_organisation_id?: string
          result_id?: string
          to_justification?: string | null
          to_observation?: string | null
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_audit_result_events_result_fk"
            columns: ["result_id", "audit_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_audit_results"
            referencedColumns: ["id", "audit_id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_audit_results: {
        Row: {
          audit_id: string
          created_at: string
          created_by: string
          criterion_id: string
          id: string
          inspect_organisation_id: string
          justification: string | null
          observation: string | null
          result_status: string
          template_version_id: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          audit_id: string
          created_at?: string
          created_by?: string
          criterion_id: string
          id?: string
          inspect_organisation_id: string
          justification?: string | null
          observation?: string | null
          result_status: string
          template_version_id: string
          updated_at?: string
          updated_by?: string
        }
        Update: {
          audit_id?: string
          created_at?: string
          created_by?: string
          criterion_id?: string
          id?: string
          inspect_organisation_id?: string
          justification?: string | null
          observation?: string | null
          result_status?: string
          template_version_id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_audit_results_audit_version_org_fk"
            columns: [
              "audit_id",
              "inspect_organisation_id",
              "template_version_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_audits"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "template_version_id",
            ]
          },
          {
            foreignKeyName: "inspect_audit_results_criterion_version_org_fk"
            columns: [
              "criterion_id",
              "template_version_id",
              "inspect_organisation_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_audit_criteria"
            referencedColumns: [
              "id",
              "template_version_id",
              "inspect_organisation_id",
            ]
          },
        ]
      }
      inspect_audit_sections: {
        Row: {
          code: string
          created_at: string
          created_by: string
          description: string | null
          id: string
          inspect_organisation_id: string
          sort_order: number
          template_version_id: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          inspect_organisation_id: string
          sort_order?: number
          template_version_id: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          inspect_organisation_id?: string
          sort_order?: number
          template_version_id?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_audit_sections_inspect_organisation_id_fkey"
            columns: ["inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inspect_audit_sections_version_org_fk"
            columns: ["template_version_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_audit_template_versions"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_audit_state_events: {
        Row: {
          actor_id: string
          audit_id: string
          created_at: string
          from_status: string
          id: string
          inspect_organisation_id: string
          reason: string | null
          to_status: string
          transaction_id: number
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          audit_id: string
          created_at?: string
          from_status: string
          id?: string
          inspect_organisation_id: string
          reason?: string | null
          to_status: string
          transaction_id?: number
        }
        Update: {
          actor_id?: string
          audit_id?: string
          created_at?: string
          from_status?: string
          id?: string
          inspect_organisation_id?: string
          reason?: string | null
          to_status?: string
          transaction_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "inspect_audit_state_events_audit_scope_fk"
            columns: ["audit_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_audits"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_audit_submission_amendment_events: {
        Row: {
          actor_id: string
          audit_id: string
          created_at: string
          id: string
          inspect_organisation_id: string
          new_submission_id: string
          previous_submission_id: string
          reason: string
          transaction_id: number
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          audit_id: string
          created_at?: string
          id?: string
          inspect_organisation_id: string
          new_submission_id: string
          previous_submission_id: string
          reason: string
          transaction_id?: number
        }
        Update: {
          actor_id?: string
          audit_id?: string
          created_at?: string
          id?: string
          inspect_organisation_id?: string
          new_submission_id?: string
          previous_submission_id?: string
          reason?: string
          transaction_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "inspect_audit_submission_amendment_events_new_fk"
            columns: [
              "new_submission_id",
              "audit_id",
              "inspect_organisation_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_audit_submissions"
            referencedColumns: ["id", "audit_id", "inspect_organisation_id"]
          },
          {
            foreignKeyName: "inspect_audit_submission_amendment_events_previous_fk"
            columns: [
              "previous_submission_id",
              "audit_id",
              "inspect_organisation_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_audit_submissions"
            referencedColumns: ["id", "audit_id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_audit_submission_amendment_items: {
        Row: {
          amended_value: NonNullable<Json>
          audit_id: string
          created_at: string
          created_by: string
          criterion_id: string | null
          evidence_id: string | null
          id: string
          inspect_organisation_id: string
          item_kind: string
          previous_value: NonNullable<Json>
          reason: string
          submission_id: string
          template_version_id: string
        }
        ComputedFields: never
        Insert: {
          amended_value: NonNullable<Json>
          audit_id: string
          created_at?: string
          created_by: string
          criterion_id?: string | null
          evidence_id?: string | null
          id?: string
          inspect_organisation_id: string
          item_kind: string
          previous_value?: NonNullable<Json>
          reason: string
          submission_id: string
          template_version_id: string
        }
        Update: {
          amended_value?: NonNullable<Json>
          audit_id?: string
          created_at?: string
          created_by?: string
          criterion_id?: string | null
          evidence_id?: string | null
          id?: string
          inspect_organisation_id?: string
          item_kind?: string
          previous_value?: NonNullable<Json>
          reason?: string
          submission_id?: string
          template_version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_audit_submission_amendment_items_audit_fk"
            columns: [
              "audit_id",
              "inspect_organisation_id",
              "template_version_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_audits"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "template_version_id",
            ]
          },
          {
            foreignKeyName: "inspect_audit_submission_amendment_items_criterion_fk"
            columns: [
              "criterion_id",
              "template_version_id",
              "inspect_organisation_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_audit_criteria"
            referencedColumns: [
              "id",
              "template_version_id",
              "inspect_organisation_id",
            ]
          },
          {
            foreignKeyName: "inspect_audit_submission_amendment_items_evidence_fk"
            columns: ["evidence_id", "audit_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_audit_evidence"
            referencedColumns: ["id", "audit_id", "inspect_organisation_id"]
          },
          {
            foreignKeyName: "inspect_audit_submission_amendment_items_submission_fk"
            columns: ["submission_id", "audit_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_audit_submissions"
            referencedColumns: ["id", "audit_id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_audit_submissions: {
        Row: {
          amendment_reason: string | null
          audit_id: string
          created_at: string
          establishment_id: string
          id: string
          inspect_organisation_id: string
          previous_submission_id: string | null
          snapshot: NonNullable<Json>
          snapshot_hash: string
          snapshot_schema_version: number
          submission_kind: string
          submission_number: number
          submitted_at: string
          submitted_by: string
        }
        ComputedFields: never
        Insert: {
          amendment_reason?: string | null
          audit_id: string
          created_at?: string
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          previous_submission_id?: string | null
          snapshot: NonNullable<Json>
          snapshot_hash: string
          snapshot_schema_version?: number
          submission_kind?: string
          submission_number?: number
          submitted_at?: string
          submitted_by: string
        }
        Update: {
          amendment_reason?: string | null
          audit_id?: string
          created_at?: string
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          previous_submission_id?: string | null
          snapshot?: NonNullable<Json>
          snapshot_hash?: string
          snapshot_schema_version?: number
          submission_kind?: string
          submission_number?: number
          submitted_at?: string
          submitted_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_audit_submissions_audit_scope_fk"
            columns: ["audit_id", "inspect_organisation_id", "establishment_id"]
            isOneToOne: false
            referencedRelation: "inspect_audits"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_audit_submissions_previous_scope_fk"
            columns: [
              "previous_submission_id",
              "audit_id",
              "inspect_organisation_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_audit_submissions"
            referencedColumns: ["id", "audit_id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_audit_template_events: {
        Row: {
          actor_id: string
          content_hash: string | null
          created_at: string
          event_type: string
          from_status: string | null
          id: string
          inspect_organisation_id: string
          note: string | null
          template_id: string
          template_version_id: string
          to_status: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          content_hash?: string | null
          created_at?: string
          event_type: string
          from_status?: string | null
          id?: string
          inspect_organisation_id: string
          note?: string | null
          template_id: string
          template_version_id: string
          to_status: string
        }
        Update: {
          actor_id?: string
          content_hash?: string | null
          created_at?: string
          event_type?: string
          from_status?: string | null
          id?: string
          inspect_organisation_id?: string
          note?: string | null
          template_id?: string
          template_version_id?: string
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_audit_template_events_template_org_fk"
            columns: ["template_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_audit_templates"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
          {
            foreignKeyName: "inspect_audit_template_events_version_fk"
            columns: ["template_version_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_audit_template_versions"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_audit_template_versions: {
        Row: {
          change_summary: string | null
          content_hash: string | null
          created_at: string
          created_by: string
          id: string
          inspect_organisation_id: string
          published_at: string | null
          published_by: string | null
          retired_at: string | null
          retired_by: string | null
          snapshot: NonNullable<Json>
          status: string
          template_id: string
          updated_at: string
          updated_by: string | null
          version_number: number
        }
        ComputedFields: never
        Insert: {
          change_summary?: string | null
          content_hash?: string | null
          created_at?: string
          created_by?: string
          id?: string
          inspect_organisation_id: string
          published_at?: string | null
          published_by?: string | null
          retired_at?: string | null
          retired_by?: string | null
          snapshot?: NonNullable<Json>
          status?: string
          template_id: string
          updated_at?: string
          updated_by?: string | null
          version_number: number
        }
        Update: {
          change_summary?: string | null
          content_hash?: string | null
          created_at?: string
          created_by?: string
          id?: string
          inspect_organisation_id?: string
          published_at?: string | null
          published_by?: string | null
          retired_at?: string | null
          retired_by?: string | null
          snapshot?: NonNullable<Json>
          status?: string
          template_id?: string
          updated_at?: string
          updated_by?: string | null
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "inspect_audit_template_versions_inspect_organisation_id_fkey"
            columns: ["inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inspect_audit_template_versions_template_org_fk"
            columns: ["template_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_audit_templates"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_audit_templates: {
        Row: {
          code: string
          created_at: string
          created_by: string
          description: string | null
          id: string
          inspect_organisation_id: string
          name: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          inspect_organisation_id: string
          name: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          inspect_organisation_id?: string
          name?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_audit_templates_inspect_organisation_id_fkey"
            columns: ["inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      inspect_audits: {
        Row: {
          client_establishment_id: string | null
          closed_at: string | null
          completed_at: string | null
          contract_client_id: string | null
          created_at: string
          created_by: string
          establishment_id: string
          id: string
          inspect_organisation_id: string
          operator_identity_pending_reason: string | null
          operator_name_snapshot: string | null
          operator_party_id: string | null
          operator_tax_identifier_snapshot: string | null
          planned_at: string | null
          scope_description: string | null
          started_at: string | null
          status: string
          submitted_at: string | null
          template_version_id: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          client_establishment_id?: string | null
          closed_at?: string | null
          completed_at?: string | null
          contract_client_id?: string | null
          created_at?: string
          created_by?: string
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          operator_identity_pending_reason?: string | null
          operator_name_snapshot?: string | null
          operator_party_id?: string | null
          operator_tax_identifier_snapshot?: string | null
          planned_at?: string | null
          scope_description?: string | null
          started_at?: string | null
          status?: string
          submitted_at?: string | null
          template_version_id: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          client_establishment_id?: string | null
          closed_at?: string | null
          completed_at?: string | null
          contract_client_id?: string | null
          created_at?: string
          created_by?: string
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          operator_identity_pending_reason?: string | null
          operator_name_snapshot?: string | null
          operator_party_id?: string | null
          operator_tax_identifier_snapshot?: string | null
          planned_at?: string | null
          scope_description?: string | null
          started_at?: string | null
          status?: string
          submitted_at?: string | null
          template_version_id?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_audits_client_establishment_scope_fk"
            columns: [
              "client_establishment_id",
              "contract_client_id",
              "establishment_id",
              "inspect_organisation_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_client_establishments"
            referencedColumns: [
              "id",
              "client_id",
              "establishment_id",
              "inspect_organisation_id",
            ]
          },
          {
            foreignKeyName: "inspect_audits_contract_client_org_fk"
            columns: ["contract_client_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_clients"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
          {
            foreignKeyName: "inspect_audits_establishment_org_fk"
            columns: ["establishment_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_establishments"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
          {
            foreignKeyName: "inspect_audits_inspect_organisation_id_fkey"
            columns: ["inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inspect_audits_operator_party_org_fk"
            columns: ["operator_party_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_parties"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
          {
            foreignKeyName: "inspect_audits_template_version_org_fk"
            columns: ["template_version_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_audit_template_versions"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_cleaning_assignments: {
        Row: {
          assigned_by: string
          cleaning_plan_id: string
          created_at: string
          establishment_id: string
          id: string
          inspect_organisation_id: string
          user_id: string
          valid_from: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string
          cleaning_plan_id: string
          created_at?: string
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          user_id: string
          valid_from?: string
          valid_until?: string | null
        }
        Update: {
          assigned_by?: string
          cleaning_plan_id?: string
          created_at?: string
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          user_id?: string
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_cleaning_assignments_plan_fk"
            columns: [
              "cleaning_plan_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_cleaning_plans"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_cleaning_plans: {
        Row: {
          area_id: string | null
          code: string
          created_at: string
          created_by: string
          due_window_minutes: number | null
          equipment_id: string | null
          establishment_id: string
          first_due_at: string
          frequency_unit: string
          frequency_value: number
          id: string
          inspect_organisation_id: string
          is_active: boolean
          method: string
          name: string
          plan_id: string
          plan_version_id: string
          products_description: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          area_id?: string | null
          code: string
          created_at?: string
          created_by?: string
          due_window_minutes?: number | null
          equipment_id?: string | null
          establishment_id: string
          first_due_at: string
          frequency_unit: string
          frequency_value: number
          id?: string
          inspect_organisation_id: string
          is_active?: boolean
          method: string
          name: string
          plan_id: string
          plan_version_id: string
          products_description?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          area_id?: string | null
          code?: string
          created_at?: string
          created_by?: string
          due_window_minutes?: number | null
          equipment_id?: string | null
          establishment_id?: string
          first_due_at?: string
          frequency_unit?: string
          frequency_value?: number
          id?: string
          inspect_organisation_id?: string
          is_active?: boolean
          method?: string
          name?: string
          plan_id?: string
          plan_version_id?: string
          products_description?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_cleaning_plans_area_fk"
            columns: ["area_id", "inspect_organisation_id", "establishment_id"]
            isOneToOne: false
            referencedRelation: "inspect_areas"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_cleaning_plans_equipment_fk"
            columns: [
              "equipment_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_equipment"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_cleaning_plans_version_fk"
            columns: [
              "plan_version_id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_food_safety_plan_versions"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
            ]
          },
        ]
      }
      inspect_cleaning_record_events: {
        Row: {
          actor_id: string
          cleaning_record_id: string
          created_at: string
          establishment_id: string
          event_type: string
          id: string
          inspect_organisation_id: string
          new_value: Json | null
          occurred_at: string
          previous_value: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          cleaning_record_id: string
          created_at?: string
          establishment_id: string
          event_type: string
          id?: string
          inspect_organisation_id: string
          new_value?: Json | null
          occurred_at?: string
          previous_value?: Json | null
          reason: string
        }
        Update: {
          actor_id?: string
          cleaning_record_id?: string
          created_at?: string
          establishment_id?: string
          event_type?: string
          id?: string
          inspect_organisation_id?: string
          new_value?: Json | null
          occurred_at?: string
          previous_value?: Json | null
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_cleaning_record_events_record_fk"
            columns: [
              "cleaning_record_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_cleaning_records"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_cleaning_records: {
        Row: {
          cleaning_plan_id: string
          comment: string | null
          dilution_or_method: string | null
          establishment_id: string
          id: string
          inspect_organisation_id: string
          instruction_snapshot: NonNullable<Json>
          is_retroactive: boolean
          performed_at: string
          performed_by: string
          products_used: string | null
          recorded_at: string
          result_status: string
          retroactive_reason: string | null
          submitted_at: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          cleaning_plan_id: string
          comment?: string | null
          dilution_or_method?: string | null
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          instruction_snapshot: NonNullable<Json>
          is_retroactive?: boolean
          performed_at: string
          performed_by: string
          products_used?: string | null
          recorded_at?: string
          result_status: string
          retroactive_reason?: string | null
          submitted_at?: string
          task_id: string
        }
        Update: {
          cleaning_plan_id?: string
          comment?: string | null
          dilution_or_method?: string | null
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          instruction_snapshot?: NonNullable<Json>
          is_retroactive?: boolean
          performed_at?: string
          performed_by?: string
          products_used?: string | null
          recorded_at?: string
          result_status?: string
          retroactive_reason?: string | null
          submitted_at?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_cleaning_records_plan_fk"
            columns: [
              "cleaning_plan_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_cleaning_plans"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_cleaning_records_task_fk"
            columns: [
              "task_id",
              "inspect_organisation_id",
              "establishment_id",
              "cleaning_plan_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_cleaning_tasks"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
              "cleaning_plan_id",
            ]
          },
        ]
      }
      inspect_cleaning_schedule_cursors: {
        Row: {
          cleaning_plan_id: string
          establishment_id: string
          generated_through: string
          inspect_organisation_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cleaning_plan_id: string
          establishment_id: string
          generated_through: string
          inspect_organisation_id: string
          updated_at?: string
        }
        Update: {
          cleaning_plan_id?: string
          establishment_id?: string
          generated_through?: string
          inspect_organisation_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_cleaning_schedule_cursors_plan_fk"
            columns: [
              "cleaning_plan_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_cleaning_plans"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_cleaning_tasks: {
        Row: {
          cleaning_plan_id: string
          completed_at: string | null
          due_until: string | null
          establishment_id: string
          generated_at: string
          id: string
          inspect_organisation_id: string
          instruction_snapshot: NonNullable<Json>
          scheduled_for: string
          status: string
          waiver_reason: string | null
        }
        ComputedFields: never
        Insert: {
          cleaning_plan_id: string
          completed_at?: string | null
          due_until?: string | null
          establishment_id: string
          generated_at?: string
          id?: string
          inspect_organisation_id: string
          instruction_snapshot: NonNullable<Json>
          scheduled_for: string
          status?: string
          waiver_reason?: string | null
        }
        Update: {
          cleaning_plan_id?: string
          completed_at?: string | null
          due_until?: string | null
          establishment_id?: string
          generated_at?: string
          id?: string
          inspect_organisation_id?: string
          instruction_snapshot?: NonNullable<Json>
          scheduled_for?: string
          status?: string
          waiver_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_cleaning_tasks_plan_fk"
            columns: [
              "cleaning_plan_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_cleaning_plans"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_client_establishments: {
        Row: {
          client_id: string
          created_at: string
          created_by: string
          establishment_id: string
          id: string
          inspect_organisation_id: string
          updated_at: string
          updated_by: string | null
          valid_from: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          created_by?: string
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          updated_at?: string
          updated_by?: string | null
          valid_from?: string
          valid_until?: string | null
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          updated_at?: string
          updated_by?: string | null
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_client_establishments_client_org_fk"
            columns: ["client_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_clients"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
          {
            foreignKeyName: "inspect_client_establishments_establishment_org_fk"
            columns: ["establishment_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_establishments"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_clients: {
        Row: {
          created_at: string
          created_by: string
          display_name: string
          external_reference: string | null
          id: string
          inspect_organisation_id: string
          notes: string | null
          party_id: string | null
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          display_name: string
          external_reference?: string | null
          id?: string
          inspect_organisation_id: string
          notes?: string | null
          party_id?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          display_name?: string
          external_reference?: string | null
          id?: string
          inspect_organisation_id?: string
          notes?: string | null
          party_id?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_clients_inspect_organisation_id_fkey"
            columns: ["inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inspect_clients_party_org_fk"
            columns: ["party_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_parties"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_control_measures: {
        Row: {
          corrective_reference: string | null
          created_at: string
          created_by: string
          description: string
          establishment_id: string
          hazard_id: string
          id: string
          inspect_organisation_id: string
          measure_type: string
          plan_id: string
          plan_version_id: string
          responsible_role: string | null
          updated_at: string
          updated_by: string | null
          verification_method: string | null
        }
        ComputedFields: never
        Insert: {
          corrective_reference?: string | null
          created_at?: string
          created_by?: string
          description: string
          establishment_id: string
          hazard_id: string
          id?: string
          inspect_organisation_id: string
          measure_type: string
          plan_id: string
          plan_version_id: string
          responsible_role?: string | null
          updated_at?: string
          updated_by?: string | null
          verification_method?: string | null
        }
        Update: {
          corrective_reference?: string | null
          created_at?: string
          created_by?: string
          description?: string
          establishment_id?: string
          hazard_id?: string
          id?: string
          inspect_organisation_id?: string
          measure_type?: string
          plan_id?: string
          plan_version_id?: string
          responsible_role?: string | null
          updated_at?: string
          updated_by?: string | null
          verification_method?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_control_measures_hazard_fk"
            columns: [
              "hazard_id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
              "plan_version_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_hazards"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
              "plan_version_id",
            ]
          },
        ]
      }
      inspect_control_parameters: {
        Row: {
          applicability: string | null
          comparison_operator: string
          control_measure_id: string
          created_at: string
          created_by: string
          effective_from: string | null
          effective_until: string | null
          establishment_id: string
          id: string
          inspect_organisation_id: string
          limit_class: string
          lower_value: number | null
          parameter_code: string
          parameter_name: string
          plan_id: string
          plan_version_id: string
          source_reference: string | null
          source_version: string | null
          text_value: string | null
          unit_code: string | null
          updated_at: string
          updated_by: string | null
          upper_value: number | null
        }
        ComputedFields: never
        Insert: {
          applicability?: string | null
          comparison_operator: string
          control_measure_id: string
          created_at?: string
          created_by?: string
          effective_from?: string | null
          effective_until?: string | null
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          limit_class: string
          lower_value?: number | null
          parameter_code: string
          parameter_name: string
          plan_id: string
          plan_version_id: string
          source_reference?: string | null
          source_version?: string | null
          text_value?: string | null
          unit_code?: string | null
          updated_at?: string
          updated_by?: string | null
          upper_value?: number | null
        }
        Update: {
          applicability?: string | null
          comparison_operator?: string
          control_measure_id?: string
          created_at?: string
          created_by?: string
          effective_from?: string | null
          effective_until?: string | null
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          limit_class?: string
          lower_value?: number | null
          parameter_code?: string
          parameter_name?: string
          plan_id?: string
          plan_version_id?: string
          source_reference?: string | null
          source_version?: string | null
          text_value?: string | null
          unit_code?: string | null
          updated_at?: string
          updated_by?: string | null
          upper_value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_control_parameters_measure_fk"
            columns: [
              "control_measure_id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
              "plan_version_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_control_measures"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
              "plan_version_id",
            ]
          },
        ]
      }
      inspect_equipment: {
        Row: {
          area_id: string | null
          code: string
          created_at: string
          created_by: string
          equipment_type: string
          establishment_id: string
          id: string
          inspect_organisation_id: string
          installed_at: string | null
          manufacturer: string | null
          model: string | null
          name: string
          retired_at: string | null
          serial_number: string | null
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          area_id?: string | null
          code: string
          created_at?: string
          created_by?: string
          equipment_type: string
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          installed_at?: string | null
          manufacturer?: string | null
          model?: string | null
          name: string
          retired_at?: string | null
          serial_number?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          area_id?: string | null
          code?: string
          created_at?: string
          created_by?: string
          equipment_type?: string
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          installed_at?: string | null
          manufacturer?: string | null
          model?: string | null
          name?: string
          retired_at?: string | null
          serial_number?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_equipment_area_scope_fk"
            columns: ["area_id", "inspect_organisation_id", "establishment_id"]
            isOneToOne: false
            referencedRelation: "inspect_areas"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_equipment_establishment_org_fk"
            columns: ["establishment_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_establishments"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_establishment_memberships: {
        Row: {
          created_at: string
          created_by: string
          establishment_id: string
          granted_by: string
          id: string
          inspect_organisation_id: string
          role: string
          updated_at: string
          updated_by: string | null
          user_id: string
          valid_from: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          establishment_id: string
          granted_by?: string
          id?: string
          inspect_organisation_id: string
          role: string
          updated_at?: string
          updated_by?: string | null
          user_id: string
          valid_from?: string
          valid_until?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          establishment_id?: string
          granted_by?: string
          id?: string
          inspect_organisation_id?: string
          role?: string
          updated_at?: string
          updated_by?: string | null
          user_id?: string
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_establishment_memberships_establishment_org_fk"
            columns: ["establishment_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_establishments"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_establishments: {
        Row: {
          activity_description: string | null
          address_line: string | null
          country_code: string
          created_at: string
          created_by: string
          display_name: string
          id: string
          inspect_organisation_id: string
          locality: string | null
          operator_identification_status: string
          operator_party_id: string | null
          operator_verified_at: string | null
          operator_verified_by: string | null
          postal_code: string | null
          status: string
          time_zone: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          activity_description?: string | null
          address_line?: string | null
          country_code?: string
          created_at?: string
          created_by?: string
          display_name: string
          id?: string
          inspect_organisation_id: string
          locality?: string | null
          operator_identification_status?: string
          operator_party_id?: string | null
          operator_verified_at?: string | null
          operator_verified_by?: string | null
          postal_code?: string | null
          status?: string
          time_zone?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          activity_description?: string | null
          address_line?: string | null
          country_code?: string
          created_at?: string
          created_by?: string
          display_name?: string
          id?: string
          inspect_organisation_id?: string
          locality?: string | null
          operator_identification_status?: string
          operator_party_id?: string | null
          operator_verified_at?: string | null
          operator_verified_by?: string | null
          postal_code?: string | null
          status?: string
          time_zone?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_establishments_inspect_organisation_id_fkey"
            columns: ["inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inspect_establishments_operator_party_org_fk"
            columns: ["operator_party_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_parties"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_food_products: {
        Row: {
          allergen_information: string | null
          category: string | null
          created_at: string
          created_by: string
          description: string | null
          establishment_id: string
          id: string
          inspect_organisation_id: string
          name: string
          product_code: string | null
          status: string
          storage_condition_text: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          allergen_information?: string | null
          category?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          name: string
          product_code?: string | null
          status?: string
          storage_condition_text?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          allergen_information?: string | null
          category?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          name?: string
          product_code?: string | null
          status?: string
          storage_condition_text?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_food_products_establishment_id_inspect_organisatio_fkey"
            columns: ["establishment_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_establishments"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_food_safety_plan_versions: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          content_hash: string | null
          created_at: string
          created_by: string
          establishment_id: string
          external_validator_name: string | null
          external_validator_qualification: string | null
          id: string
          inspect_organisation_id: string
          plan_id: string
          prepared_by: string
          snapshot: NonNullable<Json>
          status: string
          submitted_at: string | null
          submitted_by: string | null
          valid_from: string | null
          valid_until: string | null
          version_note: string | null
          version_number: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          content_hash?: string | null
          created_at?: string
          created_by?: string
          establishment_id: string
          external_validator_name?: string | null
          external_validator_qualification?: string | null
          id?: string
          inspect_organisation_id: string
          plan_id: string
          prepared_by?: string
          snapshot?: NonNullable<Json>
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          valid_from?: string | null
          valid_until?: string | null
          version_note?: string | null
          version_number: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          content_hash?: string | null
          created_at?: string
          created_by?: string
          establishment_id?: string
          external_validator_name?: string | null
          external_validator_qualification?: string | null
          id?: string
          inspect_organisation_id?: string
          plan_id?: string
          prepared_by?: string
          snapshot?: NonNullable<Json>
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          valid_from?: string | null
          valid_until?: string | null
          version_note?: string | null
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "inspect_food_safety_plan_versions_plan_fk"
            columns: ["plan_id", "inspect_organisation_id", "establishment_id"]
            isOneToOne: false
            referencedRelation: "inspect_food_safety_plans"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_food_safety_plans: {
        Row: {
          created_at: string
          created_by: string
          establishment_id: string
          id: string
          inspect_organisation_id: string
          plan_code: string
          scope_description: string | null
          status: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          plan_code: string
          scope_description?: string | null
          status?: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          plan_code?: string
          scope_description?: string | null
          status?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_food_safety_plans_establishment_fk"
            columns: ["establishment_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_establishments"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_haccp_version_events: {
        Row: {
          actor_id: string
          created_at: string
          establishment_id: string
          event_type: string
          from_status: string | null
          id: string
          inspect_organisation_id: string
          note: string | null
          plan_id: string
          plan_version_id: string
          snapshot_hash: string | null
          to_status: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          establishment_id: string
          event_type: string
          from_status?: string | null
          id?: string
          inspect_organisation_id: string
          note?: string | null
          plan_id: string
          plan_version_id: string
          snapshot_hash?: string | null
          to_status: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          establishment_id?: string
          event_type?: string
          from_status?: string | null
          id?: string
          inspect_organisation_id?: string
          note?: string | null
          plan_id?: string
          plan_version_id?: string
          snapshot_hash?: string | null
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_haccp_version_events_version_fk"
            columns: [
              "plan_version_id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_food_safety_plan_versions"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
            ]
          },
        ]
      }
      inspect_hazards: {
        Row: {
          cause: string | null
          created_at: string
          created_by: string
          decision_justification: string | null
          description: string
          establishment_id: string
          hazard_category: string
          id: string
          inspect_organisation_id: string
          likelihood_basis: string | null
          plan_id: string
          plan_version_id: string
          process_step_id: string
          risk_assessment: string | null
          severity_basis: string | null
          significance_decision: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          cause?: string | null
          created_at?: string
          created_by?: string
          decision_justification?: string | null
          description: string
          establishment_id: string
          hazard_category: string
          id?: string
          inspect_organisation_id: string
          likelihood_basis?: string | null
          plan_id: string
          plan_version_id: string
          process_step_id: string
          risk_assessment?: string | null
          severity_basis?: string | null
          significance_decision?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cause?: string | null
          created_at?: string
          created_by?: string
          decision_justification?: string | null
          description?: string
          establishment_id?: string
          hazard_category?: string
          id?: string
          inspect_organisation_id?: string
          likelihood_basis?: string | null
          plan_id?: string
          plan_version_id?: string
          process_step_id?: string
          risk_assessment?: string | null
          severity_basis?: string | null
          significance_decision?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_hazards_step_fk"
            columns: [
              "process_step_id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
              "plan_version_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_process_steps"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
              "plan_version_id",
            ]
          },
        ]
      }
      inspect_lot_events: {
        Row: {
          actor_id: string
          establishment_id: string
          event_at: string
          event_type: string
          id: string
          inspect_organisation_id: string
          lot_id: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          establishment_id: string
          event_at?: string
          event_type: string
          id?: string
          inspect_organisation_id: string
          lot_id: string
          payload?: NonNullable<Json>
        }
        Update: {
          actor_id?: string
          establishment_id?: string
          event_at?: string
          event_type?: string
          id?: string
          inspect_organisation_id?: string
          lot_id?: string
          payload?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "inspect_lot_events_lot_id_inspect_organisation_id_establis_fkey"
            columns: ["lot_id", "inspect_organisation_id", "establishment_id"]
            isOneToOne: false
            referencedRelation: "inspect_lots"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_lot_openings: {
        Row: {
          basis_reference: string
          basis_type: string
          establishment_id: string
          id: string
          inspect_organisation_id: string
          lot_id: string
          notes: string | null
          opened_at: string
          opened_quantity: number
          recorded_at: string
          recorded_by: string
          unit_code: string
          use_by_date: string
        }
        ComputedFields: never
        Insert: {
          basis_reference: string
          basis_type: string
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          lot_id: string
          notes?: string | null
          opened_at: string
          opened_quantity: number
          recorded_at?: string
          recorded_by?: string
          unit_code: string
          use_by_date: string
        }
        Update: {
          basis_reference?: string
          basis_type?: string
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          lot_id?: string
          notes?: string | null
          opened_at?: string
          opened_quantity?: number
          recorded_at?: string
          recorded_by?: string
          unit_code?: string
          use_by_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_lot_openings_lot_id_inspect_organisation_id_establ_fkey"
            columns: ["lot_id", "inspect_organisation_id", "establishment_id"]
            isOneToOne: false
            referencedRelation: "inspect_lots"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_lot_receipt_items: {
        Row: {
          created_at: string
          created_by: string
          establishment_id: string
          id: string
          inspect_organisation_id: string
          lot_id: string
          quantity: number | null
          receipt_item_id: string
          unit_code: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          lot_id: string
          quantity?: number | null
          receipt_item_id: string
          unit_code?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          lot_id?: string
          quantity?: number | null
          receipt_item_id?: string
          unit_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_lot_receipt_items_lot_id_inspect_organisation_id_e_fkey"
            columns: ["lot_id", "inspect_organisation_id", "establishment_id"]
            isOneToOne: false
            referencedRelation: "inspect_lots"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_lot_receipt_items_receipt_item_id_inspect_organisa_fkey"
            columns: [
              "receipt_item_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_receipt_items"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_lot_transformation_inputs: {
        Row: {
          created_at: string
          created_by: string
          establishment_id: string
          id: string
          input_lot_id: string
          inspect_organisation_id: string
          quantity: number | null
          transformation_id: string
          unit_code: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          establishment_id: string
          id?: string
          input_lot_id: string
          inspect_organisation_id: string
          quantity?: number | null
          transformation_id: string
          unit_code?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          establishment_id?: string
          id?: string
          input_lot_id?: string
          inspect_organisation_id?: string
          quantity?: number | null
          transformation_id?: string
          unit_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_lot_transformation_in_input_lot_id_inspect_organis_fkey"
            columns: [
              "input_lot_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_lots"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_lot_transformation_in_transformation_id_inspect_or_fkey"
            columns: [
              "transformation_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_lot_transformations"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_lot_transformations: {
        Row: {
          created_at: string
          created_by: string
          description: string
          establishment_id: string
          id: string
          inspect_organisation_id: string
          output_lot_id: string
          performed_at: string
          performed_by: string
          procedure_reference: string | null
          procedure_version: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          description: string
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          output_lot_id: string
          performed_at: string
          performed_by?: string
          procedure_reference?: string | null
          procedure_version?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          output_lot_id?: string
          performed_at?: string
          performed_by?: string
          procedure_reference?: string | null
          procedure_version?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_lot_transformations_output_lot_id_inspect_organisa_fkey"
            columns: [
              "output_lot_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_lots"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_lots: {
        Row: {
          created_at: string
          created_by: string
          establishment_id: string
          expiry_date: string | null
          food_product_id: string
          id: string
          inspect_organisation_id: string
          internal_lot_code: string
          notes: string | null
          origin_type: string
          prepared_at: string | null
          quantity: number | null
          received_on: string | null
          status: string
          supplier_id: string | null
          supplier_lot_code: string | null
          unit_code: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          establishment_id: string
          expiry_date?: string | null
          food_product_id: string
          id?: string
          inspect_organisation_id: string
          internal_lot_code: string
          notes?: string | null
          origin_type: string
          prepared_at?: string | null
          quantity?: number | null
          received_on?: string | null
          status?: string
          supplier_id?: string | null
          supplier_lot_code?: string | null
          unit_code?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          establishment_id?: string
          expiry_date?: string | null
          food_product_id?: string
          id?: string
          inspect_organisation_id?: string
          internal_lot_code?: string
          notes?: string | null
          origin_type?: string
          prepared_at?: string | null
          quantity?: number | null
          received_on?: string | null
          status?: string
          supplier_id?: string | null
          supplier_lot_code?: string | null
          unit_code?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_lots_establishment_id_inspect_organisation_id_fkey"
            columns: ["establishment_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_establishments"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
          {
            foreignKeyName: "inspect_lots_food_product_id_inspect_organisation_id_estab_fkey"
            columns: [
              "food_product_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_food_products"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_lots_supplier_id_inspect_organisation_id_establish_fkey"
            columns: [
              "supplier_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_suppliers"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_monitoring_assignments: {
        Row: {
          assigned_by: string
          created_at: string
          establishment_id: string
          id: string
          inspect_organisation_id: string
          monitoring_control_id: string
          user_id: string
          valid_from: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string
          created_at?: string
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          monitoring_control_id: string
          user_id: string
          valid_from?: string
          valid_until?: string | null
        }
        Update: {
          assigned_by?: string
          created_at?: string
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          monitoring_control_id?: string
          user_id?: string
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_monitoring_assignments_control_fk"
            columns: [
              "monitoring_control_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_monitoring_controls"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_monitoring_controls: {
        Row: {
          area_id: string | null
          control_code: string
          control_measure_id: string
          control_parameter_id: string
          created_at: string
          created_by: string
          due_window_minutes: number | null
          equipment_id: string | null
          establishment_id: string
          first_due_at: string | null
          frequency_unit: string
          frequency_value: number | null
          id: string
          inspect_organisation_id: string
          is_active: boolean
          method: string
          plan_id: string
          plan_version_id: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          area_id?: string | null
          control_code: string
          control_measure_id: string
          control_parameter_id: string
          created_at?: string
          created_by?: string
          due_window_minutes?: number | null
          equipment_id?: string | null
          establishment_id: string
          first_due_at?: string | null
          frequency_unit: string
          frequency_value?: number | null
          id?: string
          inspect_organisation_id: string
          is_active?: boolean
          method: string
          plan_id: string
          plan_version_id: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          area_id?: string | null
          control_code?: string
          control_measure_id?: string
          control_parameter_id?: string
          created_at?: string
          created_by?: string
          due_window_minutes?: number | null
          equipment_id?: string | null
          establishment_id?: string
          first_due_at?: string | null
          frequency_unit?: string
          frequency_value?: number | null
          id?: string
          inspect_organisation_id?: string
          is_active?: boolean
          method?: string
          plan_id?: string
          plan_version_id?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_monitoring_controls_area_fk"
            columns: ["area_id", "inspect_organisation_id", "establishment_id"]
            isOneToOne: false
            referencedRelation: "inspect_areas"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_monitoring_controls_equipment_fk"
            columns: [
              "equipment_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_equipment"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_monitoring_controls_parameter_fk"
            columns: [
              "control_parameter_id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
              "plan_version_id",
              "control_measure_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_control_parameters"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
              "plan_version_id",
              "control_measure_id",
            ]
          },
          {
            foreignKeyName: "inspect_monitoring_controls_plan_measure_fk"
            columns: [
              "control_measure_id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
              "plan_version_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_control_measures"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
              "plan_version_id",
            ]
          },
        ]
      }
      inspect_monitoring_record_events: {
        Row: {
          actor_id: string
          created_at: string
          establishment_id: string
          event_type: string
          id: string
          inspect_organisation_id: string
          monitoring_record_id: string
          new_value: Json | null
          occurred_at: string
          previous_value: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          establishment_id: string
          event_type: string
          id?: string
          inspect_organisation_id: string
          monitoring_record_id: string
          new_value?: Json | null
          occurred_at?: string
          previous_value?: Json | null
          reason: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          establishment_id?: string
          event_type?: string
          id?: string
          inspect_organisation_id?: string
          monitoring_record_id?: string
          new_value?: Json | null
          occurred_at?: string
          previous_value?: Json | null
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_monitoring_record_events_record_fk"
            columns: [
              "monitoring_record_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_monitoring_records"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_monitoring_records: {
        Row: {
          comment: string | null
          control_measure_id: string
          control_parameter_id: string
          establishment_id: string
          id: string
          inspect_organisation_id: string
          is_retroactive: boolean
          monitoring_control_id: string
          observed_at: string
          observed_text: string | null
          observed_value: number | null
          parameter_snapshot: NonNullable<Json>
          plan_id: string
          plan_version_id: string
          recorded_at: string
          recorded_by: string
          result_status: string
          retroactive_reason: string | null
          submitted_at: string
          task_id: string
          unit_code: string | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          control_measure_id: string
          control_parameter_id: string
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          is_retroactive?: boolean
          monitoring_control_id: string
          observed_at: string
          observed_text?: string | null
          observed_value?: number | null
          parameter_snapshot: NonNullable<Json>
          plan_id: string
          plan_version_id: string
          recorded_at?: string
          recorded_by: string
          result_status: string
          retroactive_reason?: string | null
          submitted_at?: string
          task_id: string
          unit_code?: string | null
        }
        Update: {
          comment?: string | null
          control_measure_id?: string
          control_parameter_id?: string
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          is_retroactive?: boolean
          monitoring_control_id?: string
          observed_at?: string
          observed_text?: string | null
          observed_value?: number | null
          parameter_snapshot?: NonNullable<Json>
          plan_id?: string
          plan_version_id?: string
          recorded_at?: string
          recorded_by?: string
          result_status?: string
          retroactive_reason?: string | null
          submitted_at?: string
          task_id?: string
          unit_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_monitoring_records_control_fk"
            columns: [
              "monitoring_control_id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
              "plan_version_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_monitoring_controls"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
              "plan_version_id",
            ]
          },
          {
            foreignKeyName: "inspect_monitoring_records_parameter_fk"
            columns: [
              "control_parameter_id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
              "plan_version_id",
              "control_measure_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_control_parameters"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
              "plan_version_id",
              "control_measure_id",
            ]
          },
          {
            foreignKeyName: "inspect_monitoring_records_task_fk"
            columns: [
              "task_id",
              "inspect_organisation_id",
              "establishment_id",
              "monitoring_control_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_monitoring_tasks"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
              "monitoring_control_id",
            ]
          },
        ]
      }
      inspect_monitoring_schedule_cursors: {
        Row: {
          establishment_id: string
          generated_through: string
          inspect_organisation_id: string
          monitoring_control_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          establishment_id: string
          generated_through: string
          inspect_organisation_id: string
          monitoring_control_id: string
          updated_at?: string
        }
        Update: {
          establishment_id?: string
          generated_through?: string
          inspect_organisation_id?: string
          monitoring_control_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_monitoring_schedule_cursors_control_fk"
            columns: [
              "monitoring_control_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_monitoring_controls"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_monitoring_tasks: {
        Row: {
          completed_at: string | null
          due_until: string | null
          establishment_id: string
          generated_at: string
          id: string
          inspect_organisation_id: string
          instruction_snapshot: NonNullable<Json>
          monitoring_control_id: string
          scheduled_for: string
          status: string
          waiver_reason: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          due_until?: string | null
          establishment_id: string
          generated_at?: string
          id?: string
          inspect_organisation_id: string
          instruction_snapshot: NonNullable<Json>
          monitoring_control_id: string
          scheduled_for: string
          status?: string
          waiver_reason?: string | null
        }
        Update: {
          completed_at?: string | null
          due_until?: string | null
          establishment_id?: string
          generated_at?: string
          id?: string
          inspect_organisation_id?: string
          instruction_snapshot?: NonNullable<Json>
          monitoring_control_id?: string
          scheduled_for?: string
          status?: string
          waiver_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_monitoring_tasks_control_fk"
            columns: [
              "monitoring_control_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_monitoring_controls"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_nonconformities: {
        Row: {
          closed_at: string | null
          closure_reason: string | null
          created_at: string
          created_by: string
          description: string
          detected_at: string
          detected_by: string
          due_at: string | null
          establishment_id: string
          id: string
          inspect_organisation_id: string
          reference_code: string
          severity_code: string | null
          status: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closure_reason?: string | null
          created_at?: string
          created_by?: string
          description: string
          detected_at?: string
          detected_by?: string
          due_at?: string | null
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          reference_code: string
          severity_code?: string | null
          status?: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          closed_at?: string | null
          closure_reason?: string | null
          created_at?: string
          created_by?: string
          description?: string
          detected_at?: string
          detected_by?: string
          due_at?: string | null
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          reference_code?: string
          severity_code?: string | null
          status?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_nonconformities_establishment_org_fk"
            columns: ["establishment_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_establishments"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_nonconformity_actions: {
        Row: {
          action_type: string
          assigned_at: string
          assigned_by: string
          completed_at: string | null
          completed_by: string | null
          completion_note: string | null
          created_at: string
          created_by: string
          description: string
          due_at: string | null
          establishment_id: string
          id: string
          inspect_organisation_id: string
          nonconformity_id: string
          responsible_user_id: string
          status: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          assigned_at?: string
          assigned_by: string
          completed_at?: string | null
          completed_by?: string | null
          completion_note?: string | null
          created_at?: string
          created_by?: string
          description: string
          due_at?: string | null
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          nonconformity_id: string
          responsible_user_id: string
          status?: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          action_type?: string
          assigned_at?: string
          assigned_by?: string
          completed_at?: string | null
          completed_by?: string | null
          completion_note?: string | null
          created_at?: string
          created_by?: string
          description?: string
          due_at?: string | null
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          nonconformity_id?: string
          responsible_user_id?: string
          status?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_nonconformity_actions_nc_scope_fk"
            columns: [
              "nonconformity_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_nonconformities"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_nonconformity_events: {
        Row: {
          actor_id: string
          establishment_id: string
          event_type: string
          from_status: string | null
          id: string
          inspect_organisation_id: string
          nonconformity_id: string
          occurred_at: string
          payload: NonNullable<Json>
          to_status: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          establishment_id: string
          event_type: string
          from_status?: string | null
          id?: string
          inspect_organisation_id: string
          nonconformity_id: string
          occurred_at?: string
          payload?: NonNullable<Json>
          to_status: string
        }
        Update: {
          actor_id?: string
          establishment_id?: string
          event_type?: string
          from_status?: string | null
          id?: string
          inspect_organisation_id?: string
          nonconformity_id?: string
          occurred_at?: string
          payload?: NonNullable<Json>
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_nonconformity_events_source_fk"
            columns: [
              "nonconformity_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_nonconformities"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_nonconformity_evidence: {
        Row: {
          audit_evidence_id: string | null
          created_at: string
          created_by: string
          establishment_id: string
          id: string
          inspect_organisation_id: string
          link_note: string | null
          nonconformity_id: string
          record_evidence_id: string | null
          source_kind: string
        }
        ComputedFields: never
        Insert: {
          audit_evidence_id?: string | null
          created_at?: string
          created_by?: string
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          link_note?: string | null
          nonconformity_id: string
          record_evidence_id?: string | null
          source_kind: string
        }
        Update: {
          audit_evidence_id?: string | null
          created_at?: string
          created_by?: string
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          link_note?: string | null
          nonconformity_id?: string
          record_evidence_id?: string | null
          source_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_nonconformity_evidence_audit_fk"
            columns: [
              "audit_evidence_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_audit_evidence"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_nonconformity_evidence_nc_scope_fk"
            columns: [
              "nonconformity_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_nonconformities"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_nonconformity_evidence_operational_fk"
            columns: [
              "record_evidence_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_record_evidence"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_nonconformity_sources: {
        Row: {
          created_at: string
          created_by: string
          establishment_id: string
          id: string
          inspect_organisation_id: string
          link_note: string | null
          nonconformity_id: string
          source_audit_id: string | null
          source_audit_result_id: string | null
          source_cleaning_record_id: string | null
          source_kind: string
          source_lot_event_id: string | null
          source_monitoring_record_id: string | null
          source_receipt_item_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          link_note?: string | null
          nonconformity_id: string
          source_audit_id?: string | null
          source_audit_result_id?: string | null
          source_cleaning_record_id?: string | null
          source_kind: string
          source_lot_event_id?: string | null
          source_monitoring_record_id?: string | null
          source_receipt_item_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          link_note?: string | null
          nonconformity_id?: string
          source_audit_id?: string | null
          source_audit_result_id?: string | null
          source_cleaning_record_id?: string | null
          source_kind?: string
          source_lot_event_id?: string | null
          source_monitoring_record_id?: string | null
          source_receipt_item_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_nonconformity_sources_audit_result_fk"
            columns: [
              "source_audit_result_id",
              "source_audit_id",
              "inspect_organisation_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_audit_results"
            referencedColumns: ["id", "audit_id", "inspect_organisation_id"]
          },
          {
            foreignKeyName: "inspect_nonconformity_sources_audit_scope_fk"
            columns: [
              "source_audit_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_audits"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_nonconformity_sources_cleaning_fk"
            columns: [
              "source_cleaning_record_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_cleaning_records"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_nonconformity_sources_lot_event_fk"
            columns: [
              "source_lot_event_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_lot_events"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_nonconformity_sources_monitoring_fk"
            columns: [
              "source_monitoring_record_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_monitoring_records"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_nonconformity_sources_nc_scope_fk"
            columns: [
              "nonconformity_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_nonconformities"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_nonconformity_sources_receipt_fk"
            columns: [
              "source_receipt_item_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_receipt_items"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_nonconformity_verifications: {
        Row: {
          action_id: string
          created_at: string
          establishment_id: string
          id: string
          inspect_organisation_id: string
          justification: string
          nonconformity_id: string
          outcome: string
          verified_at: string
          verified_by: string
        }
        ComputedFields: never
        Insert: {
          action_id: string
          created_at?: string
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          justification: string
          nonconformity_id: string
          outcome: string
          verified_at?: string
          verified_by: string
        }
        Update: {
          action_id?: string
          created_at?: string
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          justification?: string
          nonconformity_id?: string
          outcome?: string
          verified_at?: string
          verified_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_nonconformity_verifications_action_fk"
            columns: [
              "action_id",
              "nonconformity_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_nonconformity_actions"
            referencedColumns: [
              "id",
              "nonconformity_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_nonconformity_verifications_nc_scope_fk"
            columns: [
              "nonconformity_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_nonconformities"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_organisations: {
        Row: {
          created_at: string
          created_by: string
          display_name: string
          id: string
          organisation_type: string
          status: string
          updated_at: string
          updated_by: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          display_name: string
          id?: string
          organisation_type: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          display_name?: string
          id?: string
          organisation_type?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_organisations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      inspect_parties: {
        Row: {
          created_at: string
          created_by: string
          display_name: string
          id: string
          inspect_organisation_id: string
          legal_name: string | null
          party_type: string
          status: string
          tax_country_code: string | null
          tax_identifier: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          display_name: string
          id?: string
          inspect_organisation_id: string
          legal_name?: string | null
          party_type: string
          status?: string
          tax_country_code?: string | null
          tax_identifier?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          display_name?: string
          id?: string
          inspect_organisation_id?: string
          legal_name?: string | null
          party_type?: string
          status?: string
          tax_country_code?: string | null
          tax_identifier?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_parties_inspect_organisation_id_fkey"
            columns: ["inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      inspect_process_steps: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          establishment_id: string
          id: string
          inspect_organisation_id: string
          name: string
          plan_id: string
          plan_version_id: string
          process_id: string
          sequence_no: number
          step_code: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          description?: string | null
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          name: string
          plan_id: string
          plan_version_id: string
          process_id: string
          sequence_no?: number
          step_code: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          name?: string
          plan_id?: string
          plan_version_id?: string
          process_id?: string
          sequence_no?: number
          step_code?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_process_steps_process_fk"
            columns: [
              "process_id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
              "plan_version_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_processes"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
              "plan_version_id",
            ]
          },
        ]
      }
      inspect_processes: {
        Row: {
          code: string
          created_at: string
          created_by: string
          description: string | null
          establishment_id: string
          id: string
          inspect_organisation_id: string
          name: string
          plan_id: string
          plan_version_id: string
          sequence_no: number
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string
          description?: string | null
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          name: string
          plan_id: string
          plan_version_id: string
          sequence_no?: number
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          description?: string | null
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          name?: string
          plan_id?: string
          plan_version_id?: string
          sequence_no?: number
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_processes_version_fk"
            columns: [
              "plan_version_id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_food_safety_plan_versions"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
              "plan_id",
            ]
          },
        ]
      }
      inspect_receipt_events: {
        Row: {
          actor_id: string
          establishment_id: string
          event_at: string
          event_type: string
          id: string
          inspect_organisation_id: string
          payload: NonNullable<Json>
          receipt_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          establishment_id: string
          event_at?: string
          event_type: string
          id?: string
          inspect_organisation_id: string
          payload?: NonNullable<Json>
          receipt_id: string
        }
        Update: {
          actor_id?: string
          establishment_id?: string
          event_at?: string
          event_type?: string
          id?: string
          inspect_organisation_id?: string
          payload?: NonNullable<Json>
          receipt_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_receipt_events_receipt_id_inspect_organisation_id__fkey"
            columns: [
              "receipt_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_receipts"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_receipt_items: {
        Row: {
          condition_status: string
          created_at: string
          created_by: string
          establishment_id: string
          evidence_reference: string | null
          food_product_id: string
          id: string
          inspect_organisation_id: string
          notes: string | null
          quantity: number | null
          receipt_id: string
          rejection_reason: string | null
          temperature_unit: string | null
          temperature_value: number | null
          unit_code: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          condition_status?: string
          created_at?: string
          created_by?: string
          establishment_id: string
          evidence_reference?: string | null
          food_product_id: string
          id?: string
          inspect_organisation_id: string
          notes?: string | null
          quantity?: number | null
          receipt_id: string
          rejection_reason?: string | null
          temperature_unit?: string | null
          temperature_value?: number | null
          unit_code?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          condition_status?: string
          created_at?: string
          created_by?: string
          establishment_id?: string
          evidence_reference?: string | null
          food_product_id?: string
          id?: string
          inspect_organisation_id?: string
          notes?: string | null
          quantity?: number | null
          receipt_id?: string
          rejection_reason?: string | null
          temperature_unit?: string | null
          temperature_value?: number | null
          unit_code?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_receipt_items_food_product_id_inspect_organisation_fkey"
            columns: [
              "food_product_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_food_products"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_receipt_items_receipt_id_inspect_organisation_id_e_fkey"
            columns: [
              "receipt_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_receipts"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_receipts: {
        Row: {
          created_at: string
          created_by: string
          delivery_reference: string | null
          establishment_id: string
          finalized_at: string | null
          finalized_by: string | null
          id: string
          inspect_organisation_id: string
          notes: string | null
          overall_status: string
          received_at: string
          received_by: string
          recorded_at: string
          supplier_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          delivery_reference?: string | null
          establishment_id: string
          finalized_at?: string | null
          finalized_by?: string | null
          id?: string
          inspect_organisation_id: string
          notes?: string | null
          overall_status?: string
          received_at: string
          received_by?: string
          recorded_at?: string
          supplier_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          delivery_reference?: string | null
          establishment_id?: string
          finalized_at?: string | null
          finalized_by?: string | null
          id?: string
          inspect_organisation_id?: string
          notes?: string | null
          overall_status?: string
          received_at?: string
          received_by?: string
          recorded_at?: string
          supplier_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_receipts_establishment_id_inspect_organisation_id_fkey"
            columns: ["establishment_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_establishments"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
          {
            foreignKeyName: "inspect_receipts_supplier_id_inspect_organisation_id_estab_fkey"
            columns: [
              "supplier_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_suppliers"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_record_evidence: {
        Row: {
          cleaning_record_id: string | null
          establishment_id: string
          id: string
          inspect_organisation_id: string
          mime_type: string
          monitoring_record_id: string | null
          original_name: string
          receipt_id: string | null
          receipt_item_id: string | null
          record_kind: string
          size_bytes: number
          storage_path: string
          uploaded_at: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          cleaning_record_id?: string | null
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          mime_type: string
          monitoring_record_id?: string | null
          original_name: string
          receipt_id?: string | null
          receipt_item_id?: string | null
          record_kind: string
          size_bytes: number
          storage_path: string
          uploaded_at?: string
          uploaded_by: string
        }
        Update: {
          cleaning_record_id?: string | null
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          mime_type?: string
          monitoring_record_id?: string | null
          original_name?: string
          receipt_id?: string | null
          receipt_item_id?: string | null
          record_kind?: string
          size_bytes?: number
          storage_path?: string
          uploaded_at?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_record_evidence_cleaning_fk"
            columns: [
              "cleaning_record_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_cleaning_records"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_record_evidence_monitoring_fk"
            columns: [
              "monitoring_record_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_monitoring_records"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_record_evidence_receipt_fk"
            columns: [
              "receipt_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_receipts"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
          {
            foreignKeyName: "inspect_record_evidence_receipt_item_fk"
            columns: [
              "receipt_item_id",
              "inspect_organisation_id",
              "establishment_id",
            ]
            isOneToOne: false
            referencedRelation: "inspect_receipt_items"
            referencedColumns: [
              "id",
              "inspect_organisation_id",
              "establishment_id",
            ]
          },
        ]
      }
      inspect_reports: {
        Row: {
          audit_id: string
          bucket_id: string
          establishment_id: string
          file_sha256: string
          generated_at: string
          generated_by: string
          generator_version: string
          id: string
          inspect_organisation_id: string
          mime_type: string
          size_bytes: number
          storage_path: string
          submission_id: string
        }
        ComputedFields: never
        Insert: {
          audit_id: string
          bucket_id?: string
          establishment_id: string
          file_sha256: string
          generated_at?: string
          generated_by: string
          generator_version: string
          id?: string
          inspect_organisation_id: string
          mime_type?: string
          size_bytes: number
          storage_path: string
          submission_id: string
        }
        Update: {
          audit_id?: string
          bucket_id?: string
          establishment_id?: string
          file_sha256?: string
          generated_at?: string
          generated_by?: string
          generator_version?: string
          id?: string
          inspect_organisation_id?: string
          mime_type?: string
          size_bytes?: number
          storage_path?: string
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspect_reports_submission_scope_fk"
            columns: ["submission_id", "audit_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_audit_submissions"
            referencedColumns: ["id", "audit_id", "inspect_organisation_id"]
          },
        ]
      }
      inspect_suppliers: {
        Row: {
          created_at: string
          created_by: string
          display_name: string
          establishment_id: string
          id: string
          inspect_organisation_id: string
          notes: string | null
          party_id: string | null
          status: string
          supplier_reference: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          display_name: string
          establishment_id: string
          id?: string
          inspect_organisation_id: string
          notes?: string | null
          party_id?: string | null
          status?: string
          supplier_reference?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          display_name?: string
          establishment_id?: string
          id?: string
          inspect_organisation_id?: string
          notes?: string | null
          party_id?: string | null
          status?: string
          supplier_reference?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspect_suppliers_establishment_id_inspect_organisation_id_fkey"
            columns: ["establishment_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_establishments"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
          {
            foreignKeyName: "inspect_suppliers_party_id_inspect_organisation_id_fkey"
            columns: ["party_id", "inspect_organisation_id"]
            isOneToOne: false
            referencedRelation: "inspect_parties"
            referencedColumns: ["id", "inspect_organisation_id"]
          },
        ]
      }
      issues: {
        Row: {
          created_at: string | null
          descricao: string
          dossier_id: string
          estado: string
          id: string
          prioridade: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          descricao: string
          dossier_id: string
          estado?: string
          id?: string
          prioridade?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          descricao?: string
          dossier_id?: string
          estado?: string
          id?: string
          prioridade?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "issues_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers"
            referencedColumns: ["id"]
          },
        ]
      }
      juridico_actos_processuais: {
        Row: {
          created_at: string
          created_by: string
          data_acto: string | null
          data_notificacao: string | null
          descricao: string | null
          documento_id: string | null
          id: string
          parte_id: string | null
          prazo_id: string | null
          processo_id: string
          referencia: string | null
          tipo: string
          titulo: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          data_acto?: string | null
          data_notificacao?: string | null
          descricao?: string | null
          documento_id?: string | null
          id?: string
          parte_id?: string | null
          prazo_id?: string | null
          processo_id: string
          referencia?: string | null
          tipo: string
          titulo: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          data_acto?: string | null
          data_notificacao?: string | null
          descricao?: string | null
          documento_id?: string | null
          id?: string
          parte_id?: string | null
          prazo_id?: string | null
          processo_id?: string
          referencia?: string | null
          tipo?: string
          titulo?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_actos_processuais_documento_fk"
            columns: ["documento_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_documentos"
            referencedColumns: ["id", "processo_id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_actos_processuais_parte_fk"
            columns: ["parte_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_partes"
            referencedColumns: ["id", "processo_id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_actos_processuais_prazo_fk"
            columns: ["prazo_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_prazos"
            referencedColumns: ["id", "processo_id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_actos_processuais_process_workspace_fk"
            columns: ["processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_processos"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_actos_processuais_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      juridico_actos_processuais_eventos: {
        Row: {
          acto_id: string | null
          actor_id: string | null
          created_at: string
          dados_anteriores: NonNullable<Json>
          dados_novos: Json | null
          id: string
          operacao: string
          processo_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          acto_id?: string | null
          actor_id?: string | null
          created_at?: string
          dados_anteriores: NonNullable<Json>
          dados_novos?: Json | null
          id?: string
          operacao: string
          processo_id: string
          workspace_id: string
        }
        Update: {
          acto_id?: string | null
          actor_id?: string | null
          created_at?: string
          dados_anteriores?: NonNullable<Json>
          dados_novos?: Json | null
          id?: string
          operacao?: string
          processo_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_actos_eventos_process_workspace_fk"
            columns: ["processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_processos"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      juridico_aplicacoes: {
        Row: {
          argumentos_contrarios: string | null
          argumentos_favoraveis: string | null
          autor_id: string | null
          created_at: string
          estado: string
          id: string
          lacunas: string | null
          pressupostos: string | null
          processo_id: string
          questao_id: string
          raciocinio: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          argumentos_contrarios?: string | null
          argumentos_favoraveis?: string | null
          autor_id?: string | null
          created_at?: string
          estado?: string
          id?: string
          lacunas?: string | null
          pressupostos?: string | null
          processo_id: string
          questao_id: string
          raciocinio: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          argumentos_contrarios?: string | null
          argumentos_favoraveis?: string | null
          autor_id?: string | null
          created_at?: string
          estado?: string
          id?: string
          lacunas?: string | null
          pressupostos?: string | null
          processo_id?: string
          questao_id?: string
          raciocinio?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_aplicacoes_processo_id_workspace_id_fkey"
            columns: ["processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_processos"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_aplicacoes_questao_id_processo_id_workspace_id_fkey"
            columns: ["questao_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_questoes"
            referencedColumns: ["id", "processo_id", "workspace_id"]
          },
        ]
      }
      juridico_aplicacoes_factos: {
        Row: {
          aplicacao_id: string
          created_at: string
          facto_id: string
          notas: string | null
          processo_id: string
          questao_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          aplicacao_id: string
          created_at?: string
          facto_id: string
          notas?: string | null
          processo_id: string
          questao_id: string
          workspace_id: string
        }
        Update: {
          aplicacao_id?: string
          created_at?: string
          facto_id?: string
          notas?: string | null
          processo_id?: string
          questao_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_aplicacoes_factos_aplicacao_id_processo_id_worksp_fkey"
            columns: [
              "aplicacao_id",
              "processo_id",
              "workspace_id",
              "questao_id",
            ]
            isOneToOne: false
            referencedRelation: "juridico_aplicacoes"
            referencedColumns: [
              "id",
              "processo_id",
              "workspace_id",
              "questao_id",
            ]
          },
          {
            foreignKeyName: "juridico_aplicacoes_factos_facto_id_processo_id_workspace__fkey"
            columns: ["facto_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_factos"
            referencedColumns: ["id", "processo_id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_aplicacoes_factos_questao_id_facto_id_processo_id_fkey"
            columns: ["questao_id", "facto_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_questoes_factos"
            referencedColumns: [
              "questao_id",
              "facto_id",
              "processo_id",
              "workspace_id",
            ]
          },
        ]
      }
      juridico_aplicacoes_fontes: {
        Row: {
          aplicacao_id: string
          created_at: string
          fonte_id: string
          notas: string | null
          processo_id: string
          questao_id: string
          segmento_aplicavel: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          aplicacao_id: string
          created_at?: string
          fonte_id: string
          notas?: string | null
          processo_id: string
          questao_id: string
          segmento_aplicavel?: string | null
          workspace_id: string
        }
        Update: {
          aplicacao_id?: string
          created_at?: string
          fonte_id?: string
          notas?: string | null
          processo_id?: string
          questao_id?: string
          segmento_aplicavel?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_aplicacoes_fontes_aplicacao_id_processo_id_worksp_fkey"
            columns: [
              "aplicacao_id",
              "processo_id",
              "workspace_id",
              "questao_id",
            ]
            isOneToOne: false
            referencedRelation: "juridico_aplicacoes"
            referencedColumns: [
              "id",
              "processo_id",
              "workspace_id",
              "questao_id",
            ]
          },
          {
            foreignKeyName: "juridico_aplicacoes_fontes_fonte_id_processo_id_workspace__fkey"
            columns: ["fonte_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_fontes"
            referencedColumns: ["id", "processo_id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_aplicacoes_fontes_questao_id_fonte_id_processo_id_fkey"
            columns: ["questao_id", "fonte_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_questoes_fontes"
            referencedColumns: [
              "questao_id",
              "fonte_id",
              "processo_id",
              "workspace_id",
            ]
          },
        ]
      }
      juridico_clientes: {
        Row: {
          contacto: string | null
          core_entity_id: string | null
          created_at: string
          created_by: string | null
          email: string | null
          id: string
          nif: string | null
          nome: string
          notas: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          contacto?: string | null
          core_entity_id?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          nif?: string | null
          nome: string
          notas?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          contacto?: string | null
          core_entity_id?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          nif?: string | null
          nome?: string
          notas?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_clientes_core_entity_workspace_fk"
            columns: ["core_entity_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_entities"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_clientes_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      juridico_conclusoes: {
        Row: {
          aplicacao_id: string | null
          autor_id: string | null
          created_at: string
          estado: string
          id: string
          processo_id: string
          questao_id: string | null
          texto: string
          versao: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          aplicacao_id?: string | null
          autor_id?: string | null
          created_at?: string
          estado?: string
          id?: string
          processo_id: string
          questao_id?: string | null
          texto: string
          versao?: number
          workspace_id: string
        }
        Update: {
          aplicacao_id?: string | null
          autor_id?: string | null
          created_at?: string
          estado?: string
          id?: string
          processo_id?: string
          questao_id?: string | null
          texto?: string
          versao?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_conclusoes_aplicacao_id_processo_id_workspace_id__fkey"
            columns: [
              "aplicacao_id",
              "processo_id",
              "workspace_id",
              "questao_id",
            ]
            isOneToOne: false
            referencedRelation: "juridico_aplicacoes"
            referencedColumns: [
              "id",
              "processo_id",
              "workspace_id",
              "questao_id",
            ]
          },
          {
            foreignKeyName: "juridico_conclusoes_processo_id_workspace_id_fkey"
            columns: ["processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_processos"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_conclusoes_questao_id_processo_id_workspace_id_fkey"
            columns: ["questao_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_questoes"
            referencedColumns: ["id", "processo_id", "workspace_id"]
          },
        ]
      }
      juridico_conclusoes_eventos: {
        Row: {
          actor_id: string
          conclusao_id: string
          created_at: string
          estado_anterior: string | null
          estado_novo: string
          evento: string
          id: string
          notas: string | null
          processo_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          conclusao_id: string
          created_at?: string
          estado_anterior?: string | null
          estado_novo: string
          evento: string
          id?: string
          notas?: string | null
          processo_id: string
          workspace_id: string
        }
        Update: {
          actor_id?: string
          conclusao_id?: string
          created_at?: string
          estado_anterior?: string | null
          estado_novo?: string
          evento?: string
          id?: string
          notas?: string | null
          processo_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_conclusoes_eventos_conclusao_id_fkey"
            columns: ["conclusao_id"]
            isOneToOne: false
            referencedRelation: "juridico_conclusoes"
            referencedColumns: ["id"]
          },
        ]
      }
      juridico_conclusoes_snapshots: {
        Row: {
          aplicacao: Json | null
          aplicacao_id: string | null
          captured_at: string
          captured_by: string | null
          conclusao_id: string
          factos_aplicacao: NonNullable<Json>
          factos_questao: NonNullable<Json>
          fontes_aplicacao: NonNullable<Json>
          fontes_questao: NonNullable<Json>
          id: string
          processo_id: string
          questao_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          aplicacao?: Json | null
          aplicacao_id?: string | null
          captured_at?: string
          captured_by?: string | null
          conclusao_id: string
          factos_aplicacao?: NonNullable<Json>
          factos_questao?: NonNullable<Json>
          fontes_aplicacao?: NonNullable<Json>
          fontes_questao?: NonNullable<Json>
          id?: string
          processo_id: string
          questao_id?: string | null
          workspace_id: string
        }
        Update: {
          aplicacao?: Json | null
          aplicacao_id?: string | null
          captured_at?: string
          captured_by?: string | null
          conclusao_id?: string
          factos_aplicacao?: NonNullable<Json>
          factos_questao?: NonNullable<Json>
          fontes_aplicacao?: NonNullable<Json>
          fontes_questao?: NonNullable<Json>
          id?: string
          processo_id?: string
          questao_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_conclusoes_snapshots_aplicacao_scope_fk"
            columns: [
              "aplicacao_id",
              "processo_id",
              "workspace_id",
              "questao_id",
            ]
            isOneToOne: false
            referencedRelation: "juridico_aplicacoes"
            referencedColumns: [
              "id",
              "processo_id",
              "workspace_id",
              "questao_id",
            ]
          },
          {
            foreignKeyName: "juridico_conclusoes_snapshots_conclusao_id_fkey"
            columns: ["conclusao_id"]
            isOneToOne: true
            referencedRelation: "juridico_conclusoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "juridico_conclusoes_snapshots_conclusao_scope_fk"
            columns: ["conclusao_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_conclusoes"
            referencedColumns: ["id", "processo_id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_conclusoes_snapshots_process_fk"
            columns: ["processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_processos"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_conclusoes_snapshots_questao_scope_fk"
            columns: ["questao_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_questoes"
            referencedColumns: ["id", "processo_id", "workspace_id"]
          },
        ]
      }
      juridico_conflito_pesquisas: {
        Row: {
          created_at: string
          created_by: string
          decisao: string | null
          id: string
          nota_revisao: string | null
          resultados: NonNullable<Json>
          termo_pesquisa: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          decisao?: string | null
          id?: string
          nota_revisao?: string | null
          resultados?: NonNullable<Json>
          termo_pesquisa: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          decisao?: string | null
          id?: string
          nota_revisao?: string | null
          resultados?: NonNullable<Json>
          termo_pesquisa?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_conflito_pesquisas_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      juridico_documentos: {
        Row: {
          categoria: string | null
          created_at: string
          created_by: string | null
          data_documento: string | null
          ficheiro_url: string | null
          id: string
          nome: string
          notas: string | null
          processo_id: string
          updated_at: string
          versao: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          created_at?: string
          created_by?: string | null
          data_documento?: string | null
          ficheiro_url?: string | null
          id?: string
          nome: string
          notas?: string | null
          processo_id: string
          updated_at?: string
          versao?: number
          workspace_id: string
        }
        Update: {
          categoria?: string | null
          created_at?: string
          created_by?: string | null
          data_documento?: string | null
          ficheiro_url?: string | null
          id?: string
          nome?: string
          notas?: string | null
          processo_id?: string
          updated_at?: string
          versao?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_documentos_process_workspace_fk"
            columns: ["processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_processos"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_documentos_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      juridico_factos: {
        Row: {
          created_at: string
          created_by: string | null
          data_facto: string | null
          descricao: string
          estado: string
          id: string
          natureza: string
          notas: string | null
          origem: string | null
          processo_id: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          data_facto?: string | null
          descricao: string
          estado?: string
          id?: string
          natureza?: string
          notas?: string | null
          origem?: string | null
          processo_id: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data_facto?: string | null
          descricao?: string
          estado?: string
          id?: string
          natureza?: string
          notas?: string | null
          origem?: string | null
          processo_id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_factos_process_fk"
            columns: ["processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_processos"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      juridico_factos_documentos: {
        Row: {
          created_at: string
          documento_id: string
          facto_id: string
          notas: string | null
          processo_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          documento_id: string
          facto_id: string
          notas?: string | null
          processo_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          documento_id?: string
          facto_id?: string
          notas?: string | null
          processo_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_factos_documentos_documento_id_processo_id_worksp_fkey"
            columns: ["documento_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_documentos"
            referencedColumns: ["id", "processo_id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_factos_documentos_facto_id_processo_id_workspace__fkey"
            columns: ["facto_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_factos"
            referencedColumns: ["id", "processo_id", "workspace_id"]
          },
        ]
      }
      juridico_factos_partes: {
        Row: {
          created_at: string
          facto_id: string
          notas: string | null
          papel: string | null
          parte_id: string
          processo_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          facto_id: string
          notas?: string | null
          papel?: string | null
          parte_id: string
          processo_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          facto_id?: string
          notas?: string | null
          papel?: string | null
          parte_id?: string
          processo_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_factos_partes_fact_fk"
            columns: ["facto_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_factos"
            referencedColumns: ["id", "processo_id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_factos_partes_party_fk"
            columns: ["parte_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_partes"
            referencedColumns: ["id", "processo_id", "workspace_id"]
          },
        ]
      }
      juridico_fontes: {
        Row: {
          created_at: string
          created_by: string | null
          data_fonte: string | null
          documento_id: string | null
          entidade: string | null
          id: string
          jurisdicao: string | null
          notas: string | null
          processo_id: string
          referencia: string | null
          tipo: string
          titulo: string
          updated_at: string
          url_origem: string | null
          versao: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          data_fonte?: string | null
          documento_id?: string | null
          entidade?: string | null
          id?: string
          jurisdicao?: string | null
          notas?: string | null
          processo_id: string
          referencia?: string | null
          tipo: string
          titulo: string
          updated_at?: string
          url_origem?: string | null
          versao?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data_fonte?: string | null
          documento_id?: string | null
          entidade?: string | null
          id?: string
          jurisdicao?: string | null
          notas?: string | null
          processo_id?: string
          referencia?: string | null
          tipo?: string
          titulo?: string
          updated_at?: string
          url_origem?: string | null
          versao?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_fontes_document_fk"
            columns: ["documento_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_documentos"
            referencedColumns: ["id", "processo_id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_fontes_process_fk"
            columns: ["processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_processos"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      juridico_partes: {
        Row: {
          cliente_id: string | null
          contacto: string | null
          core_entity_id: string | null
          created_at: string
          id: string
          mandatario: string | null
          nif: string | null
          nome: string
          notas: string | null
          processo_id: string
          tipo: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          contacto?: string | null
          core_entity_id?: string | null
          created_at?: string
          id?: string
          mandatario?: string | null
          nif?: string | null
          nome: string
          notas?: string | null
          processo_id: string
          tipo?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          cliente_id?: string | null
          contacto?: string | null
          core_entity_id?: string | null
          created_at?: string
          id?: string
          mandatario?: string | null
          nif?: string | null
          nome?: string
          notas?: string | null
          processo_id?: string
          tipo?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_partes_cliente_workspace_fk"
            columns: ["cliente_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_clientes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_partes_core_entity_workspace_fk"
            columns: ["core_entity_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_entities"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_partes_process_workspace_fk"
            columns: ["processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_processos"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_partes_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      juridico_prazos: {
        Row: {
          antecedencia_alerta: number
          created_at: string
          data_inicio_contagem: string | null
          data_limite: string
          data_limite_proposta: string | null
          descricao: string
          estado: string
          estado_validacao: string
          fundamento_legal: string | null
          id: string
          notas: string | null
          notas_calculo: string | null
          origem_tipo: string
          processo_id: string
          regra_contagem: string | null
          responsavel_id: string | null
          updated_at: string
          validado_em: string | null
          validado_por: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          antecedencia_alerta?: number
          created_at?: string
          data_inicio_contagem?: string | null
          data_limite: string
          data_limite_proposta?: string | null
          descricao: string
          estado?: string
          estado_validacao?: string
          fundamento_legal?: string | null
          id?: string
          notas?: string | null
          notas_calculo?: string | null
          origem_tipo?: string
          processo_id: string
          regra_contagem?: string | null
          responsavel_id?: string | null
          updated_at?: string
          validado_em?: string | null
          validado_por?: string | null
          workspace_id: string
        }
        Update: {
          antecedencia_alerta?: number
          created_at?: string
          data_inicio_contagem?: string | null
          data_limite?: string
          data_limite_proposta?: string | null
          descricao?: string
          estado?: string
          estado_validacao?: string
          fundamento_legal?: string | null
          id?: string
          notas?: string | null
          notas_calculo?: string | null
          origem_tipo?: string
          processo_id?: string
          regra_contagem?: string | null
          responsavel_id?: string | null
          updated_at?: string
          validado_em?: string | null
          validado_por?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_prazos_process_workspace_fk"
            columns: ["processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_processos"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_prazos_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      juridico_processos: {
        Row: {
          analise: string | null
          conclusao: string | null
          contexto: string | null
          created_at: string
          estado: string
          id: string
          numero_processo: string | null
          questao: string | null
          referencia: string | null
          referencias: string | null
          tipo: string | null
          titulo: string
          tribunal: string | null
          updated_at: string
          verificacao_conflito_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          analise?: string | null
          conclusao?: string | null
          contexto?: string | null
          created_at?: string
          estado?: string
          id?: string
          numero_processo?: string | null
          questao?: string | null
          referencia?: string | null
          referencias?: string | null
          tipo?: string | null
          titulo: string
          tribunal?: string | null
          updated_at?: string
          verificacao_conflito_id?: string | null
          workspace_id: string
        }
        Update: {
          analise?: string | null
          conclusao?: string | null
          contexto?: string | null
          created_at?: string
          estado?: string
          id?: string
          numero_processo?: string | null
          questao?: string | null
          referencia?: string | null
          referencias?: string | null
          tipo?: string | null
          titulo?: string
          tribunal?: string | null
          updated_at?: string
          verificacao_conflito_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_processos_conflito_review_fk"
            columns: ["verificacao_conflito_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_conflito_pesquisas"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_processos_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      juridico_questoes: {
        Row: {
          created_at: string
          created_by: string | null
          estado: string
          id: string
          notas: string | null
          ordem: number
          pergunta: string
          processo_id: string
          titulo: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          estado?: string
          id?: string
          notas?: string | null
          ordem?: number
          pergunta: string
          processo_id: string
          titulo: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          estado?: string
          id?: string
          notas?: string | null
          ordem?: number
          pergunta?: string
          processo_id?: string
          titulo?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_questoes_process_fk"
            columns: ["processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_processos"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      juridico_questoes_factos: {
        Row: {
          created_at: string
          facto_id: string
          processo_id: string
          questao_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          facto_id: string
          processo_id: string
          questao_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          facto_id?: string
          processo_id?: string
          questao_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_questoes_factos_facto_id_processo_id_workspace_id_fkey"
            columns: ["facto_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_factos"
            referencedColumns: ["id", "processo_id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_questoes_factos_questao_id_processo_id_workspace__fkey"
            columns: ["questao_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_questoes"
            referencedColumns: ["id", "processo_id", "workspace_id"]
          },
        ]
      }
      juridico_questoes_fontes: {
        Row: {
          created_at: string
          fonte_id: string
          processo_id: string
          questao_id: string
          segmento_aplicavel: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fonte_id: string
          processo_id: string
          questao_id: string
          segmento_aplicavel?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          fonte_id?: string
          processo_id?: string
          questao_id?: string
          segmento_aplicavel?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "juridico_questoes_fontes_fonte_id_processo_id_workspace_id_fkey"
            columns: ["fonte_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_fontes"
            referencedColumns: ["id", "processo_id", "workspace_id"]
          },
          {
            foreignKeyName: "juridico_questoes_fontes_questao_id_processo_id_workspace__fkey"
            columns: ["questao_id", "processo_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "juridico_questoes"
            referencedColumns: ["id", "processo_id", "workspace_id"]
          },
        ]
      }
      juridico_registo_alteracoes: {
        Row: {
          actor_id: string | null
          entidade: string
          estado_anterior: Json | null
          estado_novo: Json | null
          id: string
          ocorrido_em: string
          operacao: string
          processo_id: string
          registo_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          entidade: string
          estado_anterior?: Json | null
          estado_novo?: Json | null
          id?: string
          ocorrido_em?: string
          operacao: string
          processo_id: string
          registo_id: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          entidade?: string
          estado_anterior?: Json | null
          estado_novo?: Json | null
          id?: string
          ocorrido_em?: string
          operacao?: string
          processo_id?: string
          registo_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      movimentos: {
        Row: {
          created_at: string | null
          data: string
          descricao: string
          id: string
          tipo: string
          updated_at: string | null
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          data?: string
          descricao: string
          id?: string
          tipo?: string
          updated_at?: string | null
          user_id: string
          valor: number
        }
        Update: {
          created_at?: string | null
          data?: string
          descricao?: string
          id?: string
          tipo?: string
          updated_at?: string | null
          user_id?: string
          valor?: number
        }
        Relationships: []
      }
      oauth_state_nonces: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          nonce: string
          provider: string
          return_origin: string | null
          service: string
          service_email: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          nonce: string
          provider?: string
          return_origin?: string | null
          service: string
          service_email?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          nonce?: string
          provider?: string
          return_origin?: string | null
          service?: string
          service_email?: string | null
          user_id?: string
        }
        Relationships: []
      }
      oauth_tokens: {
        Row: {
          access_token: string
          created_at: string
          expires_at: string | null
          id: string
          provider: string
          refresh_token: string | null
          scopes: string[] | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          created_at?: string
          expires_at?: string | null
          id?: string
          provider: string
          refresh_token?: string | null
          scopes?: string[] | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          provider?: string
          refresh_token?: string | null
          scopes?: string[] | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      obras: {
        Row: {
          codigo: string | null
          created_at: string
          data_inicio: string | null
          data_prevista_fim: string | null
          dono_obra: string | null
          estado: string
          id: string
          morada: string | null
          nome: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          codigo?: string | null
          created_at?: string
          data_inicio?: string | null
          data_prevista_fim?: string | null
          dono_obra?: string | null
          estado?: string
          id?: string
          morada?: string | null
          nome: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          codigo?: string | null
          created_at?: string
          data_inicio?: string | null
          data_prevista_fim?: string | null
          dono_obra?: string | null
          estado?: string
          id?: string
          morada?: string | null
          nome?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_acessos_campo: {
        Row: {
          created_at: string
          created_by: string
          estado: string
          id: string
          revoked_at: string | null
          revoked_by: string | null
          user_id: string
          valid_until: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          estado?: string
          id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          user_id: string
          valid_until?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          estado?: string
          id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          user_id?: string
          valid_until?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_acessos_campo_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_acoes: {
        Row: {
          concluida_em: string | null
          created_at: string
          descricao: string
          estado: string
          id: string
          obra_id: string
          ocorrencia_id: string | null
          prazo: string | null
          prioridade: string
          responsavel: string | null
          responsavel_user_id: string | null
          updated_at: string
          visita_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          concluida_em?: string | null
          created_at?: string
          descricao: string
          estado?: string
          id?: string
          obra_id: string
          ocorrencia_id?: string | null
          prazo?: string | null
          prioridade?: string
          responsavel?: string | null
          responsavel_user_id?: string | null
          updated_at?: string
          visita_id?: string | null
          workspace_id: string
        }
        Update: {
          concluida_em?: string | null
          created_at?: string
          descricao?: string
          estado?: string
          id?: string
          obra_id?: string
          ocorrencia_id?: string | null
          prazo?: string | null
          prioridade?: string
          responsavel?: string | null
          responsavel_user_id?: string | null
          updated_at?: string
          visita_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_acoes_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obras_acoes_ocorrencia_id_fkey"
            columns: ["ocorrencia_id"]
            isOneToOne: false
            referencedRelation: "obras_ocorrencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obras_acoes_visita_context_fk"
            columns: ["visita_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_visitas"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_acoes_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_acoes_anexos: {
        Row: {
          acao_id: string
          created_at: string
          criado_por: string
          documento_versao_id: string
          id: string
          obra_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          acao_id: string
          created_at?: string
          criado_por?: string
          documento_versao_id: string
          id?: string
          obra_id: string
          workspace_id: string
        }
        Update: {
          acao_id?: string
          created_at?: string
          criado_por?: string
          documento_versao_id?: string
          id?: string
          obra_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_acoes_anexos_action_fk"
            columns: ["acao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_acoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_acoes_anexos_document_fk"
            columns: ["documento_versao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_documento_versoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_acoes_comentarios: {
        Row: {
          acao_id: string
          autor_id: string
          created_at: string
          id: string
          mensagem: string
          obra_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          acao_id: string
          autor_id?: string
          created_at?: string
          id?: string
          mensagem: string
          obra_id: string
          workspace_id: string
        }
        Update: {
          acao_id?: string
          autor_id?: string
          created_at?: string
          id?: string
          mensagem?: string
          obra_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_acoes_comentarios_action_fk"
            columns: ["acao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_acoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_acoes_registos: {
        Row: {
          acao_id: string
          created_at: string
          criado_por: string
          id: string
          obra_id: string
          ocorrencia_id: string | null
          visita_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          acao_id: string
          created_at?: string
          criado_por: string
          id?: string
          obra_id: string
          ocorrencia_id?: string | null
          visita_id?: string | null
          workspace_id: string
        }
        Update: {
          acao_id?: string
          created_at?: string
          criado_por?: string
          id?: string
          obra_id?: string
          ocorrencia_id?: string | null
          visita_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_acoes_registos_action_fk"
            columns: ["acao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_acoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_acoes_registos_occurrence_fk"
            columns: ["ocorrencia_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_ocorrencias"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_acoes_registos_visit_fk"
            columns: ["visita_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_visitas"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_acoes_verificacoes: {
        Row: {
          acao_id: string
          created_at: string
          descricao: string
          evidencia: string | null
          evidencia_foto_id: string | null
          id: string
          ocorrencia_id: string
          resultado: string
          verificado_em: string
          verificado_por: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          acao_id: string
          created_at?: string
          descricao: string
          evidencia?: string | null
          evidencia_foto_id?: string | null
          id?: string
          ocorrencia_id: string
          resultado: string
          verificado_em?: string
          verificado_por?: string
          workspace_id: string
        }
        Update: {
          acao_id?: string
          created_at?: string
          descricao?: string
          evidencia?: string | null
          evidencia_foto_id?: string | null
          id?: string
          ocorrencia_id?: string
          resultado?: string
          verificado_em?: string
          verificado_por?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_acoes_verificacoes_action_fk"
            columns: ["acao_id", "ocorrencia_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras_acoes"
            referencedColumns: ["id", "ocorrencia_id", "workspace_id"]
          },
          {
            foreignKeyName: "obras_acoes_verificacoes_photo_fk"
            columns: ["evidencia_foto_id", "ocorrencia_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras_fotos"
            referencedColumns: ["id", "ocorrencia_id", "workspace_id"]
          },
          {
            foreignKeyName: "obras_acoes_verificacoes_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_actividades: {
        Row: {
          acao_id: string | null
          created_at: string
          created_by: string
          data_fim_prevista: string | null
          data_fim_real: string | null
          data_inicio_prevista: string | null
          data_inicio_real: string | null
          descricao: string | null
          duracao_dias: number | null
          estado: string
          id: string
          motivo_desvio: string | null
          obra_id: string
          ocorrencia_id: string | null
          responsavel: string | null
          responsavel_user_id: string | null
          titulo: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          acao_id?: string | null
          created_at?: string
          created_by?: string
          data_fim_prevista?: string | null
          data_fim_real?: string | null
          data_inicio_prevista?: string | null
          data_inicio_real?: string | null
          descricao?: string | null
          duracao_dias?: number | null
          estado?: string
          id?: string
          motivo_desvio?: string | null
          obra_id: string
          ocorrencia_id?: string | null
          responsavel?: string | null
          responsavel_user_id?: string | null
          titulo: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          acao_id?: string | null
          created_at?: string
          created_by?: string
          data_fim_prevista?: string | null
          data_fim_real?: string | null
          data_inicio_prevista?: string | null
          data_inicio_real?: string | null
          descricao?: string | null
          duracao_dias?: number | null
          estado?: string
          id?: string
          motivo_desvio?: string | null
          obra_id?: string
          ocorrencia_id?: string | null
          responsavel?: string | null
          responsavel_user_id?: string | null
          titulo?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_actividades_acao_id_fkey"
            columns: ["acao_id"]
            isOneToOne: false
            referencedRelation: "obras_acoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obras_actividades_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obras_actividades_ocorrencia_id_fkey"
            columns: ["ocorrencia_id"]
            isOneToOne: false
            referencedRelation: "obras_ocorrencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obras_actividades_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_actividades_dependencias: {
        Row: {
          actividade_id: string
          created_at: string
          created_by: string
          depende_de_id: string
          id: string
          obra_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actividade_id: string
          created_at?: string
          created_by?: string
          depende_de_id: string
          id?: string
          obra_id: string
          workspace_id: string
        }
        Update: {
          actividade_id?: string
          created_at?: string
          created_by?: string
          depende_de_id?: string
          id?: string
          obra_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_actividades_dependencias_activity_fk"
            columns: ["actividade_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_actividades"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_actividades_dependencias_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obras_actividades_dependencias_predecessor_fk"
            columns: ["depende_de_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_actividades"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_actividades_dependencias_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_documento_versoes: {
        Row: {
          created_at: string
          documento_id: string
          id: string
          mime_type: string
          nome_ficheiro: string
          notas: string | null
          numero_versao: number
          obra_id: string
          revisao: string | null
          storage_path: string
          tamanho_bytes: number
          uploaded_by: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          documento_id: string
          id?: string
          mime_type: string
          nome_ficheiro: string
          notas?: string | null
          numero_versao: number
          obra_id: string
          revisao?: string | null
          storage_path: string
          tamanho_bytes: number
          uploaded_by?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          documento_id?: string
          id?: string
          mime_type?: string
          nome_ficheiro?: string
          notas?: string | null
          numero_versao?: number
          obra_id?: string
          revisao?: string | null
          storage_path?: string
          tamanho_bytes?: number
          uploaded_by?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_documento_versoes_doc_workspace_obra_fkey"
            columns: ["documento_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_documentos"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_documentos: {
        Row: {
          categoria: string
          codigo_desenho: string | null
          created_at: string
          created_by: string
          data_documento: string | null
          entidade_origem: string | null
          id: string
          identificador: string | null
          notas: string | null
          obra_id: string
          titulo: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          categoria?: string
          codigo_desenho?: string | null
          created_at?: string
          created_by?: string
          data_documento?: string | null
          entidade_origem?: string | null
          id?: string
          identificador?: string | null
          notas?: string | null
          obra_id: string
          titulo: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          categoria?: string
          codigo_desenho?: string | null
          created_at?: string
          created_by?: string
          data_documento?: string | null
          entidade_origem?: string | null
          id?: string
          identificador?: string | null
          notas?: string | null
          obra_id?: string
          titulo?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_documentos_obra_workspace_fkey"
            columns: ["obra_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "obras_documentos_workspace_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_documentos_ligacoes: {
        Row: {
          created_at: string
          created_by: string
          documento_id: string
          id: string
          obra_id: string
          ocorrencia_id: string | null
          visita_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          documento_id: string
          id?: string
          obra_id: string
          ocorrencia_id?: string | null
          visita_id?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          documento_id?: string
          id?: string
          obra_id?: string
          ocorrencia_id?: string | null
          visita_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_documentos_ligacoes_documento_fkey"
            columns: ["documento_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_documentos"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_documentos_ligacoes_ocorrencia_fkey"
            columns: ["ocorrencia_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_ocorrencias"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_documentos_ligacoes_visita_fkey"
            columns: ["visita_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_visitas"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_execucao_eventos: {
        Row: {
          actor_id: string
          dados_anteriores: Json | null
          dados_novos: Json | null
          execucao_id: string
          id: string
          obra_id: string
          ocorrido_em: string
          resumo: string | null
          tipo_evento: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string
          dados_anteriores?: Json | null
          dados_novos?: Json | null
          execucao_id: string
          id?: string
          obra_id: string
          ocorrido_em?: string
          resumo?: string | null
          tipo_evento: string
          workspace_id: string
        }
        Update: {
          actor_id?: string
          dados_anteriores?: Json | null
          dados_novos?: Json | null
          execucao_id?: string
          id?: string
          obra_id?: string
          ocorrido_em?: string
          resumo?: string | null
          tipo_evento?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_execucao_eventos_execucao_fkey"
            columns: ["execucao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_execucoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_execucoes: {
        Row: {
          confirmada_em: string | null
          confirmada_por: string | null
          created_at: string
          created_by: string
          data_execucao: string
          estado: string
          id: string
          obra_id: string
          observacao: string | null
          observacao_confirmacao: string | null
          orcamento_id: string
          periodo_fim: string
          periodo_inicio: string
          reportada_em: string | null
          reportada_por: string | null
          updated_at: string
          versao_contratual_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          confirmada_em?: string | null
          confirmada_por?: string | null
          created_at?: string
          created_by?: string
          data_execucao: string
          estado?: string
          id?: string
          obra_id: string
          observacao?: string | null
          observacao_confirmacao?: string | null
          orcamento_id: string
          periodo_fim: string
          periodo_inicio: string
          reportada_em?: string | null
          reportada_por?: string | null
          updated_at?: string
          versao_contratual_id: string
          workspace_id: string
        }
        Update: {
          confirmada_em?: string | null
          confirmada_por?: string | null
          created_at?: string
          created_by?: string
          data_execucao?: string
          estado?: string
          id?: string
          obra_id?: string
          observacao?: string | null
          observacao_confirmacao?: string | null
          orcamento_id?: string
          periodo_fim?: string
          periodo_inicio?: string
          reportada_em?: string | null
          reportada_por?: string | null
          updated_at?: string
          versao_contratual_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_execucoes_contract_version_fkey"
            columns: [
              "versao_contratual_id",
              "orcamento_id",
              "workspace_id",
              "obra_id",
            ]
            isOneToOne: false
            referencedRelation: "obras_orcamento_versoes"
            referencedColumns: ["id", "orcamento_id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_execucoes_linhas: {
        Row: {
          created_at: string
          created_by: string
          descricao_snapshot: string
          execucao_id: string
          id: string
          linha_orcamento_id: string
          obra_id: string
          observacao: string | null
          quantidade_reportada: number
          unidade_snapshot: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          descricao_snapshot: string
          execucao_id: string
          id?: string
          linha_orcamento_id: string
          obra_id: string
          observacao?: string | null
          quantidade_reportada: number
          unidade_snapshot: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          descricao_snapshot?: string
          execucao_id?: string
          id?: string
          linha_orcamento_id?: string
          obra_id?: string
          observacao?: string | null
          quantidade_reportada?: number
          unidade_snapshot?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_execucoes_linhas_budget_line_fkey"
            columns: ["linha_orcamento_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_linhas"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_execucoes_linhas_header_fkey"
            columns: ["execucao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_execucoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_formularios: {
        Row: {
          created_at: string
          created_by: string
          current_version_id: string | null
          descricao: string | null
          draft_definicao: Json | null
          estado: string
          id: string
          nome: string
          tipo: string
          updated_at: string
          updated_by: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          current_version_id?: string | null
          descricao?: string | null
          draft_definicao?: Json | null
          estado?: string
          id?: string
          nome: string
          tipo?: string
          updated_at?: string
          updated_by?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          current_version_id?: string | null
          descricao?: string | null
          draft_definicao?: Json | null
          estado?: string
          id?: string
          nome?: string
          tipo?: string
          updated_at?: string
          updated_by?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_formularios_current_version_fk"
            columns: ["current_version_id", "id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras_formularios_versoes"
            referencedColumns: ["id", "formulario_id", "workspace_id"]
          },
          {
            foreignKeyName: "obras_formularios_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_formularios_respostas: {
        Row: {
          completed_at: string | null
          completed_by: string | null
          created_at: string
          created_by: string
          definicao_snapshot: NonNullable<Json>
          estado: string
          formulario_id: string
          id: string
          obra_id: string
          ocorrencia_id: string | null
          respostas: NonNullable<Json>
          updated_at: string
          updated_by: string
          versao_id: string
          visita_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by: string
          definicao_snapshot: NonNullable<Json>
          estado?: string
          formulario_id: string
          id?: string
          obra_id: string
          ocorrencia_id?: string | null
          respostas?: NonNullable<Json>
          updated_at?: string
          updated_by: string
          versao_id: string
          visita_id: string
          workspace_id: string
        }
        Update: {
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string
          definicao_snapshot?: NonNullable<Json>
          estado?: string
          formulario_id?: string
          id?: string
          obra_id?: string
          ocorrencia_id?: string | null
          respostas?: NonNullable<Json>
          updated_at?: string
          updated_by?: string
          versao_id?: string
          visita_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_formularios_respostas_versao_fk"
            columns: ["versao_id", "formulario_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras_formularios_versoes"
            referencedColumns: ["id", "formulario_id", "workspace_id"]
          },
          {
            foreignKeyName: "obras_formularios_respostas_workspace_obra_fk"
            columns: ["obra_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "obras_formularios_respostas_workspace_ocorrencia_fk"
            columns: ["ocorrencia_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_ocorrencias"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_formularios_respostas_workspace_visita_fk"
            columns: ["visita_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_visitas"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_formularios_versoes: {
        Row: {
          created_at: string
          criado_por: string
          definicao: NonNullable<Json>
          formulario_id: string
          id: string
          numero_versao: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criado_por?: string
          definicao: NonNullable<Json>
          formulario_id: string
          id?: string
          numero_versao: number
          workspace_id: string
        }
        Update: {
          created_at?: string
          criado_por?: string
          definicao?: NonNullable<Json>
          formulario_id?: string
          id?: string
          numero_versao?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_formularios_versoes_formulario_fk"
            columns: ["formulario_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras_formularios"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      obras_fotos: {
        Row: {
          capturada_em: string | null
          created_at: string
          id: string
          latitude: number | null
          legenda: string | null
          longitude: number | null
          ocorrencia_id: string | null
          removal_reason: string | null
          removed_at: string | null
          removed_by: string | null
          storage_path: string
          visita_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          capturada_em?: string | null
          created_at?: string
          id?: string
          latitude?: number | null
          legenda?: string | null
          longitude?: number | null
          ocorrencia_id?: string | null
          removal_reason?: string | null
          removed_at?: string | null
          removed_by?: string | null
          storage_path: string
          visita_id?: string | null
          workspace_id: string
        }
        Update: {
          capturada_em?: string | null
          created_at?: string
          id?: string
          latitude?: number | null
          legenda?: string | null
          longitude?: number | null
          ocorrencia_id?: string | null
          removal_reason?: string | null
          removed_at?: string | null
          removed_by?: string | null
          storage_path?: string
          visita_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_fotos_ocorrencia_id_fkey"
            columns: ["ocorrencia_id"]
            isOneToOne: false
            referencedRelation: "obras_ocorrencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obras_fotos_visita_id_fkey"
            columns: ["visita_id"]
            isOneToOne: false
            referencedRelation: "obras_visitas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obras_fotos_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_historico_eventos: {
        Row: {
          actor_id: string | null
          dados_anteriores: Json | null
          dados_novos: Json | null
          entidade: string
          entidade_id: string
          entidade_pai: string | null
          entidade_pai_id: string | null
          id: string
          ocorrido_em: string
          operacao: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          dados_anteriores?: Json | null
          dados_novos?: Json | null
          entidade: string
          entidade_id: string
          entidade_pai?: string | null
          entidade_pai_id?: string | null
          id?: string
          ocorrido_em?: string
          operacao: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          dados_anteriores?: Json | null
          dados_novos?: Json | null
          entidade?: string
          entidade_id?: string
          entidade_pai?: string | null
          entidade_pai_id?: string | null
          id?: string
          ocorrido_em?: string
          operacao?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_historico_eventos_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_medicao_eventos: {
        Row: {
          actor_id: string
          dados_anteriores: Json | null
          dados_novos: Json | null
          id: string
          medicao_id: string
          obra_id: string
          ocorrido_em: string
          resumo: string | null
          tipo_evento: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string
          dados_anteriores?: Json | null
          dados_novos?: Json | null
          id?: string
          medicao_id: string
          obra_id: string
          ocorrido_em?: string
          resumo?: string | null
          tipo_evento: string
          workspace_id: string
        }
        Update: {
          actor_id?: string
          dados_anteriores?: Json | null
          dados_novos?: Json | null
          id?: string
          medicao_id?: string
          obra_id?: string
          ocorrido_em?: string
          resumo?: string | null
          tipo_evento?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_medicao_eventos_medicao_fkey"
            columns: ["medicao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_medicoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_medicao_execucao_reconciliacao_eventos: {
        Row: {
          actor_id: string
          evento_numero: number
          id: string
          obra_id: string
          observacao: string | null
          ocorrido_em: string
          reconciliacao_id: string
          tipo_evento: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string
          evento_numero?: never
          id?: string
          obra_id: string
          observacao?: string | null
          ocorrido_em?: string
          reconciliacao_id: string
          tipo_evento: string
          workspace_id: string
        }
        Update: {
          actor_id?: string
          evento_numero?: never
          id?: string
          obra_id?: string
          observacao?: string | null
          ocorrido_em?: string
          reconciliacao_id?: string
          tipo_evento?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_medicao_execucao_reconciliacao_eventos_reconciliacao_fkey"
            columns: ["reconciliacao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_medicao_execucao_reconciliacoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_medicao_execucao_reconciliacoes: {
        Row: {
          created_at: string
          created_by: string
          documento_versao_id: string
          execucao_linha_id: string
          id: string
          justificacao: string
          medicao_linha_id: string
          obra_id: string
          quantidade_delta: number
          reconciliacao_origem_id: string | null
          tipo_registo: string
          unidade_snapshot: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          documento_versao_id: string
          execucao_linha_id: string
          id?: string
          justificacao: string
          medicao_linha_id: string
          obra_id: string
          quantidade_delta: number
          reconciliacao_origem_id?: string | null
          tipo_registo: string
          unidade_snapshot: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          documento_versao_id?: string
          execucao_linha_id?: string
          id?: string
          justificacao?: string
          medicao_linha_id?: string
          obra_id?: string
          quantidade_delta?: number
          reconciliacao_origem_id?: string | null
          tipo_registo?: string
          unidade_snapshot?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_medicao_execucao_reconciliacoes_documento_fkey"
            columns: ["documento_versao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_documento_versoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_medicao_execucao_reconciliacoes_execucao_fkey"
            columns: ["execucao_linha_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_execucoes_linhas"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_medicao_execucao_reconciliacoes_medicao_fkey"
            columns: ["medicao_linha_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_medicoes_linhas"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_medicao_execucao_reconciliacoes_origem_fkey"
            columns: ["reconciliacao_origem_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_medicao_execucao_reconciliacoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_medicao_referencias: {
        Row: {
          acao_id: string | null
          created_at: string
          created_by: string
          documento_versao_id: string | null
          id: string
          medicao_id: string
          obra_id: string
          ocorrencia_id: string | null
          visita_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          acao_id?: string | null
          created_at?: string
          created_by?: string
          documento_versao_id?: string | null
          id?: string
          medicao_id: string
          obra_id: string
          ocorrencia_id?: string | null
          visita_id?: string | null
          workspace_id: string
        }
        Update: {
          acao_id?: string | null
          created_at?: string
          created_by?: string
          documento_versao_id?: string | null
          id?: string
          medicao_id?: string
          obra_id?: string
          ocorrencia_id?: string | null
          visita_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_medicao_referencias_acao_fkey"
            columns: ["acao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_acoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_medicao_referencias_document_fkey"
            columns: ["documento_versao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_documento_versoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_medicao_referencias_medicao_fkey"
            columns: ["medicao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_medicoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_medicao_referencias_ocorrencia_fkey"
            columns: ["ocorrencia_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_ocorrencias"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_medicao_referencias_visita_fkey"
            columns: ["visita_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_visitas"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_medicoes: {
        Row: {
          created_at: string
          created_by: string
          data_medicao: string
          decidida_em: string | null
          decidida_por: string | null
          estado: string
          id: string
          obra_id: string
          observacao: string | null
          observacao_decisao: string | null
          orcamento_id: string
          periodo_fim: string
          periodo_inicio: string
          submetida_em: string | null
          submetida_por: string | null
          updated_at: string
          versao_contratual_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          data_medicao: string
          decidida_em?: string | null
          decidida_por?: string | null
          estado?: string
          id?: string
          obra_id: string
          observacao?: string | null
          observacao_decisao?: string | null
          orcamento_id: string
          periodo_fim: string
          periodo_inicio: string
          submetida_em?: string | null
          submetida_por?: string | null
          updated_at?: string
          versao_contratual_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          data_medicao?: string
          decidida_em?: string | null
          decidida_por?: string | null
          estado?: string
          id?: string
          obra_id?: string
          observacao?: string | null
          observacao_decisao?: string | null
          orcamento_id?: string
          periodo_fim?: string
          periodo_inicio?: string
          submetida_em?: string | null
          submetida_por?: string | null
          updated_at?: string
          versao_contratual_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_medicoes_contract_version_fkey"
            columns: [
              "versao_contratual_id",
              "orcamento_id",
              "workspace_id",
              "obra_id",
            ]
            isOneToOne: false
            referencedRelation: "obras_orcamento_versoes"
            referencedColumns: ["id", "orcamento_id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_medicoes_linhas: {
        Row: {
          created_at: string
          created_by: string
          descricao_snapshot: string
          id: string
          linha_orcamento_id: string
          medicao_id: string
          obra_id: string
          observacao: string | null
          quantidade_periodo: number
          unidade_snapshot: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          descricao_snapshot: string
          id?: string
          linha_orcamento_id: string
          medicao_id: string
          obra_id: string
          observacao?: string | null
          quantidade_periodo: number
          unidade_snapshot: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          descricao_snapshot?: string
          id?: string
          linha_orcamento_id?: string
          medicao_id?: string
          obra_id?: string
          observacao?: string | null
          quantidade_periodo?: number
          unidade_snapshot?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_medicoes_linhas_budget_line_fkey"
            columns: ["linha_orcamento_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_linhas"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_medicoes_linhas_medicao_fkey"
            columns: ["medicao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_medicoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_ocorrencia_analises: {
        Row: {
          conclusao: string | null
          created_at: string
          created_by: string | null
          id: string
          informacao_em_falta: string | null
          interpretacao: string | null
          ocorrencia_id: string
          recomendacao: string | null
          updated_at: string
          updated_by: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          conclusao?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          informacao_em_falta?: string | null
          interpretacao?: string | null
          ocorrencia_id: string
          recomendacao?: string | null
          updated_at?: string
          updated_by?: string | null
          workspace_id: string
        }
        Update: {
          conclusao?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          informacao_em_falta?: string | null
          interpretacao?: string | null
          ocorrencia_id?: string
          recomendacao?: string | null
          updated_at?: string
          updated_by?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_ocorrencia_analises_ocorrencia_workspace_fkey"
            columns: ["ocorrencia_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras_ocorrencias"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "obras_ocorrencia_analises_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_ocorrencia_causas: {
        Row: {
          confirmado_em: string | null
          confirmado_por: string | null
          created_at: string
          criado_por: string | null
          descricao: string
          estado: string
          fundamentacao: string
          id: string
          ocorrencia_id: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          confirmado_em?: string | null
          confirmado_por?: string | null
          created_at?: string
          criado_por?: string | null
          descricao: string
          estado?: string
          fundamentacao: string
          id?: string
          ocorrencia_id: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          confirmado_em?: string | null
          confirmado_por?: string | null
          created_at?: string
          criado_por?: string | null
          descricao?: string
          estado?: string
          fundamentacao?: string
          id?: string
          ocorrencia_id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_ocorrencia_causas_ocorrencia_fk"
            columns: ["ocorrencia_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras_ocorrencias"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "obras_ocorrencia_causas_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_ocorrencia_factos: {
        Row: {
          analise_id: string
          created_at: string
          created_by: string | null
          descricao: string
          estado: string
          evidencia_foto_id: string | null
          id: string
          ocorrencia_id: string
          referencia_id: string | null
          updated_at: string
          updated_by: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          analise_id: string
          created_at?: string
          created_by?: string | null
          descricao: string
          estado?: string
          evidencia_foto_id?: string | null
          id?: string
          ocorrencia_id: string
          referencia_id?: string | null
          updated_at?: string
          updated_by?: string | null
          workspace_id: string
        }
        Update: {
          analise_id?: string
          created_at?: string
          created_by?: string | null
          descricao?: string
          estado?: string
          evidencia_foto_id?: string | null
          id?: string
          ocorrencia_id?: string
          referencia_id?: string | null
          updated_at?: string
          updated_by?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_ocorrencia_factos_analise_fkey"
            columns: ["analise_id", "ocorrencia_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras_ocorrencia_analises"
            referencedColumns: ["id", "ocorrencia_id", "workspace_id"]
          },
          {
            foreignKeyName: "obras_ocorrencia_factos_evidencia_foto_fkey"
            columns: ["evidencia_foto_id", "ocorrencia_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras_fotos"
            referencedColumns: ["id", "ocorrencia_id", "workspace_id"]
          },
          {
            foreignKeyName: "obras_ocorrencia_factos_referencia_fkey"
            columns: [
              "referencia_id",
              "analise_id",
              "ocorrencia_id",
              "workspace_id",
            ]
            isOneToOne: false
            referencedRelation: "obras_ocorrencia_referencias"
            referencedColumns: [
              "id",
              "analise_id",
              "ocorrencia_id",
              "workspace_id",
            ]
          },
          {
            foreignKeyName: "obras_ocorrencia_factos_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_ocorrencia_reaberturas: {
        Row: {
          id: string
          motivo: string
          ocorrencia_id: string
          reaberta_em: string
          reaberta_por: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          motivo: string
          ocorrencia_id: string
          reaberta_em?: string
          reaberta_por?: string
          workspace_id: string
        }
        Update: {
          id?: string
          motivo?: string
          ocorrencia_id?: string
          reaberta_em?: string
          reaberta_por?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_ocorrencia_reaberturas_occurrence_fk"
            columns: ["ocorrencia_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras_ocorrencias"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "obras_ocorrencia_reaberturas_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_ocorrencia_referencias: {
        Row: {
          analise_id: string
          created_at: string
          created_by: string | null
          data_documento: string | null
          documento_versao_id: string | null
          entidade_origem: string | null
          id: string
          identificador: string | null
          notas: string | null
          ocorrencia_id: string
          tipo: string
          titulo: string
          updated_at: string
          updated_by: string | null
          url: string | null
          versao: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          analise_id: string
          created_at?: string
          created_by?: string | null
          data_documento?: string | null
          documento_versao_id?: string | null
          entidade_origem?: string | null
          id?: string
          identificador?: string | null
          notas?: string | null
          ocorrencia_id: string
          tipo: string
          titulo: string
          updated_at?: string
          updated_by?: string | null
          url?: string | null
          versao?: string | null
          workspace_id: string
        }
        Update: {
          analise_id?: string
          created_at?: string
          created_by?: string | null
          data_documento?: string | null
          documento_versao_id?: string | null
          entidade_origem?: string | null
          id?: string
          identificador?: string | null
          notas?: string | null
          ocorrencia_id?: string
          tipo?: string
          titulo?: string
          updated_at?: string
          updated_by?: string | null
          url?: string | null
          versao?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_ocorrencia_referencias_analise_fkey"
            columns: ["analise_id", "ocorrencia_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras_ocorrencia_analises"
            referencedColumns: ["id", "ocorrencia_id", "workspace_id"]
          },
          {
            foreignKeyName: "obras_ocorrencia_referencias_documento_versao_fkey"
            columns: ["documento_versao_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras_documento_versoes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "obras_ocorrencia_referencias_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_ocorrencias: {
        Row: {
          created_at: string
          descricao: string | null
          especialidade: string | null
          estado: string
          gravidade: string
          id: string
          localizacao: string | null
          obra_id: string
          tipo: string | null
          titulo: string
          updated_at: string
          visita_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao?: string | null
          especialidade?: string | null
          estado?: string
          gravidade?: string
          id?: string
          localizacao?: string | null
          obra_id: string
          tipo?: string | null
          titulo: string
          updated_at?: string
          visita_id?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          descricao?: string | null
          especialidade?: string | null
          estado?: string
          gravidade?: string
          id?: string
          localizacao?: string | null
          obra_id?: string
          tipo?: string | null
          titulo?: string
          updated_at?: string
          visita_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_ocorrencias_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obras_ocorrencias_visita_id_fkey"
            columns: ["visita_id"]
            isOneToOne: false
            referencedRelation: "obras_visitas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obras_ocorrencias_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_ocorrencias_relacoes: {
        Row: {
          created_at: string
          criado_por: string
          id: string
          ocorrencia_id: string
          ocorrencia_relacionada_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criado_por?: string
          id?: string
          ocorrencia_id: string
          ocorrencia_relacionada_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          criado_por?: string
          id?: string
          ocorrencia_id?: string
          ocorrencia_relacionada_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_ocorrencias_relacoes_left_fk"
            columns: ["ocorrencia_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras_ocorrencias"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "obras_ocorrencias_relacoes_right_fk"
            columns: ["ocorrencia_relacionada_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras_ocorrencias"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "obras_ocorrencias_relacoes_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_orcamento_aprovacoes: {
        Row: {
          created_at: string
          created_by: string
          decidido_em: string | null
          decidido_por: string | null
          documento_comprovativo_id: string | null
          entidade_decisora: string | null
          estado: string
          id: string
          obra_id: string
          observacao: string | null
          orcamento_id: string
          versao_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          decidido_em?: string | null
          decidido_por?: string | null
          documento_comprovativo_id?: string | null
          entidade_decisora?: string | null
          estado: string
          id?: string
          obra_id: string
          observacao?: string | null
          orcamento_id: string
          versao_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          decidido_em?: string | null
          decidido_por?: string | null
          documento_comprovativo_id?: string | null
          entidade_decisora?: string | null
          estado?: string
          id?: string
          obra_id?: string
          observacao?: string | null
          orcamento_id?: string
          versao_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_orcamento_aprovacoes_designated_approver_fkey"
            columns: ["obra_id", "workspace_id", "decidido_por"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_aprovadores"
            referencedColumns: ["obra_id", "workspace_id", "user_id"]
          },
          {
            foreignKeyName: "obras_orcamento_aprovacoes_document_fkey"
            columns: ["documento_comprovativo_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_documentos"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_orcamento_aprovacoes_orcamento_fkey"
            columns: ["orcamento_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamentos"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_orcamento_aprovacoes_version_fkey"
            columns: ["orcamento_id", "versao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_versoes"
            referencedColumns: ["orcamento_id", "id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_orcamento_aprovadores: {
        Row: {
          assigned_at: string
          assigned_by: string
          obra_id: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_by?: string
          obra_id: string
          user_id: string
          workspace_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string
          obra_id?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_orcamento_aprovadores_member_fkey"
            columns: ["workspace_id", "user_id"]
            isOneToOne: false
            referencedRelation: "workspace_members"
            referencedColumns: ["workspace_id", "user_id"]
          },
          {
            foreignKeyName: "obras_orcamento_aprovadores_obra_fkey"
            columns: ["obra_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      obras_orcamento_custos: {
        Row: {
          categoria: string
          created_at: string
          created_by: string
          custo_total: number
          custo_unitario: number
          descricao: string
          id: string
          linha_id: string
          obra_id: string
          ordem: number
          quantidade: number | null
          unidade: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          categoria: string
          created_at?: string
          created_by?: string
          custo_total: number
          custo_unitario: number
          descricao: string
          id?: string
          linha_id: string
          obra_id: string
          ordem?: number
          quantidade?: number | null
          unidade?: string | null
          workspace_id: string
        }
        Update: {
          categoria?: string
          created_at?: string
          created_by?: string
          custo_total?: number
          custo_unitario?: number
          descricao?: string
          id?: string
          linha_id?: string
          obra_id?: string
          ordem?: number
          quantidade?: number | null
          unidade?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_orcamento_custos_linha_fkey"
            columns: ["linha_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_linhas"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_orcamento_eventos: {
        Row: {
          actor_id: string
          dados_anteriores: Json | null
          dados_novos: Json | null
          id: string
          obra_id: string
          ocorrido_em: string
          orcamento_id: string
          resumo: string | null
          tipo_evento: string
          versao_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string
          dados_anteriores?: Json | null
          dados_novos?: Json | null
          id?: string
          obra_id: string
          ocorrido_em?: string
          orcamento_id: string
          resumo?: string | null
          tipo_evento: string
          versao_id?: string | null
          workspace_id: string
        }
        Update: {
          actor_id?: string
          dados_anteriores?: Json | null
          dados_novos?: Json | null
          id?: string
          obra_id?: string
          ocorrido_em?: string
          orcamento_id?: string
          resumo?: string | null
          tipo_evento?: string
          versao_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_orcamento_eventos_orcamento_fkey"
            columns: ["orcamento_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamentos"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_orcamento_eventos_version_fkey"
            columns: ["orcamento_id", "versao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_versoes"
            referencedColumns: ["orcamento_id", "id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_orcamento_importacoes: {
        Row: {
          confirmed_at: string | null
          dados_extraidos: NonNullable<Json>
          documento_versao_id: string
          estado: string
          formato_origem: string
          id: string
          imported_at: string
          imported_by: string
          obra_id: string
          orcamento_id: string | null
          orcamento_versao_id: string | null
          relatorio_validacao: NonNullable<Json>
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          confirmed_at?: string | null
          dados_extraidos?: NonNullable<Json>
          documento_versao_id: string
          estado?: string
          formato_origem: string
          id?: string
          imported_at?: string
          imported_by?: string
          obra_id: string
          orcamento_id?: string | null
          orcamento_versao_id?: string | null
          relatorio_validacao?: NonNullable<Json>
          workspace_id: string
        }
        Update: {
          confirmed_at?: string | null
          dados_extraidos?: NonNullable<Json>
          documento_versao_id?: string
          estado?: string
          formato_origem?: string
          id?: string
          imported_at?: string
          imported_by?: string
          obra_id?: string
          orcamento_id?: string | null
          orcamento_versao_id?: string | null
          relatorio_validacao?: NonNullable<Json>
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_orcamento_importacoes_documento_fkey"
            columns: ["documento_versao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_documento_versoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_orcamento_importacoes_orcamento_fkey"
            columns: ["orcamento_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamentos"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_orcamento_importacoes_versao_fkey"
            columns: [
              "orcamento_versao_id",
              "orcamento_id",
              "workspace_id",
              "obra_id",
            ]
            isOneToOne: false
            referencedRelation: "obras_orcamento_versoes"
            referencedColumns: ["id", "orcamento_id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_orcamento_linhas: {
        Row: {
          base_tributavel: number
          catalog_item_id: string | null
          created_at: string
          created_by: string
          desconto_tipo: string | null
          desconto_valor: number | null
          descricao: string
          id: string
          modo_preco: string | null
          obra_id: string
          orcamento_versao_id: string
          ordem: number
          preco_unitario: number | null
          quantidade: number | null
          referencia: string | null
          rubrica: string | null
          taxa_iva: number
          taxa_iva_id: string | null
          tipo_linha: string
          total_com_iva: number
          unidade: string | null
          valor_antes_desconto: number
          valor_desconto: number
          valor_global: number | null
          valor_iva: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          base_tributavel?: number
          catalog_item_id?: string | null
          created_at?: string
          created_by?: string
          desconto_tipo?: string | null
          desconto_valor?: number | null
          descricao: string
          id?: string
          modo_preco?: string | null
          obra_id: string
          orcamento_versao_id: string
          ordem: number
          preco_unitario?: number | null
          quantidade?: number | null
          referencia?: string | null
          rubrica?: string | null
          taxa_iva?: number
          taxa_iva_id?: string | null
          tipo_linha?: string
          total_com_iva?: number
          unidade?: string | null
          valor_antes_desconto?: number
          valor_desconto?: number
          valor_global?: number | null
          valor_iva?: number
          workspace_id: string
        }
        Update: {
          base_tributavel?: number
          catalog_item_id?: string | null
          created_at?: string
          created_by?: string
          desconto_tipo?: string | null
          desconto_valor?: number | null
          descricao?: string
          id?: string
          modo_preco?: string | null
          obra_id?: string
          orcamento_versao_id?: string
          ordem?: number
          preco_unitario?: number | null
          quantidade?: number | null
          referencia?: string | null
          rubrica?: string | null
          taxa_iva?: number
          taxa_iva_id?: string | null
          tipo_linha?: string
          total_com_iva?: number
          unidade?: string | null
          valor_antes_desconto?: number
          valor_desconto?: number
          valor_global?: number | null
          valor_iva?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_orcamento_linhas_catalog_item_workspace_fk"
            columns: ["catalog_item_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "core_catalog_items"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "obras_orcamento_linhas_taxa_iva_id_fkey"
            columns: ["taxa_iva_id"]
            isOneToOne: false
            referencedRelation: "obras_taxas_iva"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obras_orcamento_linhas_versao_fkey"
            columns: ["orcamento_versao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_versoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_orcamento_linhas_linhagem: {
        Row: {
          created_at: string
          created_by: string
          id: string
          linha_destino_id: string | null
          linha_origem_id: string
          obra_id: string
          tipo_relacao: string
          versao_destino_id: string
          versao_origem_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          linha_destino_id?: string | null
          linha_origem_id: string
          obra_id: string
          tipo_relacao: string
          versao_destino_id: string
          versao_origem_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          linha_destino_id?: string | null
          linha_origem_id?: string
          obra_id?: string
          tipo_relacao?: string
          versao_destino_id?: string
          versao_origem_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_orcamento_linhas_linhagem_source_line_fkey"
            columns: ["linha_origem_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_linhas"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_orcamento_linhas_linhagem_source_version_fkey"
            columns: ["versao_origem_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_versoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_orcamento_linhas_linhagem_target_line_fkey"
            columns: ["linha_destino_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_linhas"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_orcamento_linhas_linhagem_target_version_fkey"
            columns: ["versao_destino_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_versoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_orcamento_notificacoes: {
        Row: {
          created_at: string
          created_by: string
          destinatario_id: string
          id: string
          lida_em: string | null
          mensagem: string
          obra_id: string
          orcamento_id: string
          tipo: string
          titulo: string
          versao_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          destinatario_id: string
          id?: string
          lida_em?: string | null
          mensagem: string
          obra_id: string
          orcamento_id: string
          tipo: string
          titulo: string
          versao_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          destinatario_id?: string
          id?: string
          lida_em?: string | null
          mensagem?: string
          obra_id?: string
          orcamento_id?: string
          tipo?: string
          titulo?: string
          versao_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_orcamento_notificacoes_version_fkey"
            columns: ["orcamento_id", "versao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_versoes"
            referencedColumns: ["orcamento_id", "id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_orcamento_variacao_documentos: {
        Row: {
          created_at: string
          created_by: string
          documento_versao_id: string
          id: string
          obra_id: string
          variacao_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          documento_versao_id: string
          id?: string
          obra_id: string
          variacao_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          documento_versao_id?: string
          id?: string
          obra_id?: string
          variacao_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_orcamento_variacao_documentos_document_fkey"
            columns: ["documento_versao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_documento_versoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_orcamento_variacao_documentos_variacao_fkey"
            columns: ["variacao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_variacoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_orcamento_variacao_linhas: {
        Row: {
          created_at: string
          created_by: string
          id: string
          linha_contratual_base_id: string
          linha_variacao_id: string
          obra_id: string
          operacao: string
          quantidade_reduzir: number | null
          variacao_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          linha_contratual_base_id: string
          linha_variacao_id: string
          obra_id: string
          operacao: string
          quantidade_reduzir?: number | null
          variacao_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          linha_contratual_base_id?: string
          linha_variacao_id?: string
          obra_id?: string
          operacao?: string
          quantidade_reduzir?: number | null
          variacao_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_orcamento_variacao_linhas_base_line_fkey"
            columns: ["linha_contratual_base_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_linhas"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_orcamento_variacao_linhas_variacao_fkey"
            columns: ["variacao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_variacoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_orcamento_variacao_linhas_variation_line_fkey"
            columns: ["linha_variacao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_linhas"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_orcamento_variacoes: {
        Row: {
          created_at: string
          created_by: string
          id: string
          justificacao: string
          obra_id: string
          orcamento_id: string
          tipo_variacao: string
          versao_contratual_base_id: string
          versao_orcamento_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          justificacao: string
          obra_id: string
          orcamento_id: string
          tipo_variacao: string
          versao_contratual_base_id: string
          versao_orcamento_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          justificacao?: string
          obra_id?: string
          orcamento_id?: string
          tipo_variacao?: string
          versao_contratual_base_id?: string
          versao_orcamento_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_orcamento_variacoes_base_version_fkey"
            columns: ["versao_contratual_base_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_versoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_orcamento_variacoes_budget_fkey"
            columns: ["orcamento_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamentos"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_orcamento_variacoes_budget_version_fkey"
            columns: [
              "versao_orcamento_id",
              "orcamento_id",
              "workspace_id",
              "obra_id",
            ]
            isOneToOne: false
            referencedRelation: "obras_orcamento_versoes"
            referencedColumns: ["id", "orcamento_id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_orcamento_versoes: {
        Row: {
          aprovacao_herdada_de_versao_id: string | null
          base_tributavel: number
          condicoes_comerciais: string | null
          created_at: string
          created_by: string
          entidade_proponente: string | null
          estado: string
          id: string
          modo_preco: string
          moeda: string
          numero_versao: number
          obra_id: string
          orcamento_id: string
          prazo: string | null
          submitted_at: string | null
          taxa_iva_predefinida_id: string | null
          titulo: string
          total_com_iva: number
          total_iva: number
          validade: string | null
          versao_anterior_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          aprovacao_herdada_de_versao_id?: string | null
          base_tributavel?: number
          condicoes_comerciais?: string | null
          created_at?: string
          created_by?: string
          entidade_proponente?: string | null
          estado?: string
          id?: string
          modo_preco?: string
          moeda?: string
          numero_versao: number
          obra_id: string
          orcamento_id: string
          prazo?: string | null
          submitted_at?: string | null
          taxa_iva_predefinida_id?: string | null
          titulo: string
          total_com_iva?: number
          total_iva?: number
          validade?: string | null
          versao_anterior_id?: string | null
          workspace_id: string
        }
        Update: {
          aprovacao_herdada_de_versao_id?: string | null
          base_tributavel?: number
          condicoes_comerciais?: string | null
          created_at?: string
          created_by?: string
          entidade_proponente?: string | null
          estado?: string
          id?: string
          modo_preco?: string
          moeda?: string
          numero_versao?: number
          obra_id?: string
          orcamento_id?: string
          prazo?: string | null
          submitted_at?: string | null
          taxa_iva_predefinida_id?: string | null
          titulo?: string
          total_com_iva?: number
          total_iva?: number
          validade?: string | null
          versao_anterior_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_orcamento_versoes_inherited_approval_fkey"
            columns: [
              "aprovacao_herdada_de_versao_id",
              "orcamento_id",
              "workspace_id",
              "obra_id",
            ]
            isOneToOne: false
            referencedRelation: "obras_orcamento_versoes"
            referencedColumns: ["id", "orcamento_id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_orcamento_versoes_orcamento_fkey"
            columns: ["orcamento_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamentos"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_orcamento_versoes_previous_fkey"
            columns: [
              "versao_anterior_id",
              "orcamento_id",
              "workspace_id",
              "obra_id",
            ]
            isOneToOne: false
            referencedRelation: "obras_orcamento_versoes"
            referencedColumns: ["id", "orcamento_id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_orcamento_versoes_taxa_iva_predefinida_id_fkey"
            columns: ["taxa_iva_predefinida_id"]
            isOneToOne: false
            referencedRelation: "obras_taxas_iva"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_orcamentos: {
        Row: {
          approved_version_id: string | null
          codigo: string | null
          created_at: string
          created_by: string
          current_version_id: string | null
          entidade_proponente: string | null
          id: string
          obra_id: string
          origem: string
          tipo: string
          titulo: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          approved_version_id?: string | null
          codigo?: string | null
          created_at?: string
          created_by?: string
          current_version_id?: string | null
          entidade_proponente?: string | null
          id?: string
          obra_id: string
          origem?: string
          tipo?: string
          titulo: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          approved_version_id?: string | null
          codigo?: string | null
          created_at?: string
          created_by?: string
          current_version_id?: string | null
          entidade_proponente?: string | null
          id?: string
          obra_id?: string
          origem?: string
          tipo?: string
          titulo?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_orcamentos_approved_version_fkey"
            columns: ["approved_version_id", "id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_versoes"
            referencedColumns: ["id", "orcamento_id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_orcamentos_current_version_fkey"
            columns: ["current_version_id", "id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_orcamento_versoes"
            referencedColumns: ["id", "orcamento_id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_orcamentos_obra_fkey"
            columns: ["obra_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      obras_perfis_profissionais: {
        Row: {
          assigned_by: string
          created_at: string
          id: string
          obra_id: string
          perfil: string
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string
          created_at?: string
          id?: string
          obra_id: string
          perfil: string
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          assigned_by?: string
          created_at?: string
          id?: string
          obra_id?: string
          perfil?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_perfis_profissionais_member_fkey"
            columns: ["workspace_id", "user_id"]
            isOneToOne: false
            referencedRelation: "workspace_members"
            referencedColumns: ["workspace_id", "user_id"]
          },
          {
            foreignKeyName: "obras_perfis_profissionais_obra_fkey"
            columns: ["obra_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      obras_planta_marcacoes: {
        Row: {
          altura: number | null
          created_at: string
          created_by: string
          documento_versao_id: string
          etiqueta: string | null
          id: string
          largura: number | null
          obra_id: string
          ocorrencia_id: string
          pagina: number
          tipo_geometria: string
          updated_at: string
          workspace_id: string
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          altura?: number | null
          created_at?: string
          created_by?: string
          documento_versao_id: string
          etiqueta?: string | null
          id?: string
          largura?: number | null
          obra_id: string
          ocorrencia_id: string
          pagina?: number
          tipo_geometria?: string
          updated_at?: string
          workspace_id: string
          x: number
          y: number
        }
        Update: {
          altura?: number | null
          created_at?: string
          created_by?: string
          documento_versao_id?: string
          etiqueta?: string | null
          id?: string
          largura?: number | null
          obra_id?: string
          ocorrencia_id?: string
          pagina?: number
          tipo_geometria?: string
          updated_at?: string
          workspace_id?: string
          x?: number
          y?: number
        }
        Relationships: [
          {
            foreignKeyName: "obras_planta_marcacoes_ocorrencia_fkey"
            columns: ["ocorrencia_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_ocorrencias"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
          {
            foreignKeyName: "obras_planta_marcacoes_versao_fkey"
            columns: ["documento_versao_id", "workspace_id", "obra_id"]
            isOneToOne: false
            referencedRelation: "obras_documento_versoes"
            referencedColumns: ["id", "workspace_id", "obra_id"]
          },
        ]
      }
      obras_recepcoes: {
        Row: {
          created_at: string
          created_by: string
          documentos_ids: string[]
          estado: string
          id: string
          notas: string | null
          obra_id: string
          pendencias: NonNullable<Json>
          recebido_em: string | null
          recebido_por: string | null
          reservas: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          documentos_ids?: string[]
          estado?: string
          id?: string
          notas?: string | null
          obra_id: string
          pendencias?: NonNullable<Json>
          recebido_em?: string | null
          recebido_por?: string | null
          reservas?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          documentos_ids?: string[]
          estado?: string
          id?: string
          notas?: string | null
          obra_id?: string
          pendencias?: NonNullable<Json>
          recebido_em?: string | null
          recebido_por?: string | null
          reservas?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_recepcoes_obra_workspace_fkey"
            columns: ["obra_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "obras_recepcoes_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_relatorios_emitidos: {
        Row: {
          created_at: string
          emitido_em: string
          emitido_por: string
          estado: string
          id: string
          numero_versao: number
          obra_id: string
          relatorio_anterior_id: string | null
          snapshot: NonNullable<Json>
          visita_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emitido_em?: string
          emitido_por: string
          estado?: string
          id?: string
          numero_versao: number
          obra_id: string
          relatorio_anterior_id?: string | null
          snapshot: NonNullable<Json>
          visita_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          emitido_em?: string
          emitido_por?: string
          estado?: string
          id?: string
          numero_versao?: number
          obra_id?: string
          relatorio_anterior_id?: string | null
          snapshot?: NonNullable<Json>
          visita_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_relatorios_emitidos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obras_relatorios_emitidos_previos_visita_fk"
            columns: ["relatorio_anterior_id", "visita_id"]
            isOneToOne: false
            referencedRelation: "obras_relatorios_emitidos"
            referencedColumns: ["id", "visita_id"]
          },
          {
            foreignKeyName: "obras_relatorios_emitidos_relatorio_anterior_id_fkey"
            columns: ["relatorio_anterior_id"]
            isOneToOne: false
            referencedRelation: "obras_relatorios_emitidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obras_relatorios_emitidos_visita_id_fkey"
            columns: ["visita_id"]
            isOneToOne: false
            referencedRelation: "obras_visitas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obras_relatorios_emitidos_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_taxas_iva: {
        Row: {
          activa: boolean
          codigo: string
          created_at: string
          created_by: string | null
          designacao: string
          id: string
          pais: string
          regiao: string
          taxa: number
          vigente_ate: string | null
          vigente_desde: string
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          codigo: string
          created_at?: string
          created_by?: string | null
          designacao: string
          id?: string
          pais: string
          regiao?: string
          taxa: number
          vigente_ate?: string | null
          vigente_desde: string
        }
        Update: {
          activa?: boolean
          codigo?: string
          created_at?: string
          created_by?: string | null
          designacao?: string
          id?: string
          pais?: string
          regiao?: string
          taxa?: number
          vigente_ate?: string | null
          vigente_desde?: string
        }
        Relationships: []
      }
      obras_taxas_iva_audit: {
        Row: {
          action: string
          actor_email: string
          actor_user_id: string | null
          created_at: string
          id: string
          new_data: Json | null
          previous_data: Json | null
          taxa_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email: string
          actor_user_id?: string | null
          created_at?: string
          id?: string
          new_data?: Json | null
          previous_data?: Json | null
          taxa_id: string
        }
        Update: {
          action?: string
          actor_email?: string
          actor_user_id?: string | null
          created_at?: string
          id?: string
          new_data?: Json | null
          previous_data?: Json | null
          taxa_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_taxas_iva_audit_taxa_id_fkey"
            columns: ["taxa_id"]
            isOneToOne: false
            referencedRelation: "obras_taxas_iva"
            referencedColumns: ["id"]
          },
        ]
      }
      obras_visitas: {
        Row: {
          atrasos: string | null
          condicionantes: string | null
          condicoes_meteo: string | null
          created_at: string
          created_by: string | null
          created_by_name: string | null
          data_visita: string
          equipa_intervenientes: string | null
          equipamentos: string | null
          hora_fim: string | null
          hora_inicio: string | null
          id: string
          materiais: string | null
          notas: string | null
          obra_id: string
          tecnico: string | null
          tipo_registo: string
          trabalhos_executados: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          atrasos?: string | null
          condicionantes?: string | null
          condicoes_meteo?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          data_visita?: string
          equipa_intervenientes?: string | null
          equipamentos?: string | null
          hora_fim?: string | null
          hora_inicio?: string | null
          id?: string
          materiais?: string | null
          notas?: string | null
          obra_id: string
          tecnico?: string | null
          tipo_registo?: string
          trabalhos_executados?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          atrasos?: string | null
          condicionantes?: string | null
          condicoes_meteo?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          data_visita?: string
          equipa_intervenientes?: string | null
          equipamentos?: string | null
          hora_fim?: string | null
          hora_inicio?: string | null
          id?: string
          materiais?: string | null
          notas?: string | null
          obra_id?: string
          tecnico?: string | null
          tipo_registo?: string
          trabalhos_executados?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obras_visitas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obras_visitas_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      perito_analysis_entries: {
        Row: {
          author_id: string
          content: string
          created_at: string
          entry_type: string
          id: string
          limitations: string | null
          observation_id: string
          rationale: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          content: string
          created_at?: string
          entry_type: string
          id?: string
          limitations?: string | null
          observation_id: string
          rationale?: string | null
          workspace_id: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          entry_type?: string
          id?: string
          limitations?: string | null
          observation_id?: string
          rationale?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perito_analysis_entries_observation_workspace_fk"
            columns: ["observation_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "perito_observations"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "perito_analysis_entries_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      perito_case_participants: {
        Row: {
          case_id: string
          created_at: string
          created_by: string
          display_name: string
          email: string | null
          id: string
          notes: string | null
          organisation: string | null
          participant_role: string
          phone: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          created_at?: string
          created_by: string
          display_name: string
          email?: string | null
          id?: string
          notes?: string | null
          organisation?: string | null
          participant_role: string
          phone?: string | null
          workspace_id: string
        }
        Update: {
          case_id?: string
          created_at?: string
          created_by?: string
          display_name?: string
          email?: string | null
          id?: string
          notes?: string | null
          organisation?: string | null
          participant_role?: string
          phone?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perito_case_participants_case_workspace_fk"
            columns: ["case_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "perito_cases"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "perito_case_participants_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      perito_case_properties: {
        Row: {
          case_id: string
          created_at: string
          id: string
          is_primary: boolean
          property_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          created_at?: string
          id?: string
          is_primary?: boolean
          property_id: string
          workspace_id: string
        }
        Update: {
          case_id?: string
          created_at?: string
          id?: string
          is_primary?: boolean
          property_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perito_case_properties_case_workspace_fk"
            columns: ["case_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "perito_cases"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "perito_case_properties_property_workspace_fk"
            columns: ["property_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "perito_properties"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "perito_case_properties_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      perito_cases: {
        Row: {
          created_at: string
          created_by: string
          due_at: string | null
          id: string
          received_at: string | null
          reference: string
          scope: string | null
          status: string
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          due_at?: string | null
          id?: string
          received_at?: string | null
          reference: string
          scope?: string | null
          status?: string
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          due_at?: string | null
          id?: string
          received_at?: string | null
          reference?: string
          scope?: string | null
          status?: string
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perito_cases_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      perito_evidence: {
        Row: {
          caption: string | null
          captured_at: string | null
          checksum_sha256: string | null
          created_at: string
          id: string
          media_type: string
          observation_id: string
          storage_bucket: string
          storage_path: string
          uploaded_by: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          captured_at?: string | null
          checksum_sha256?: string | null
          created_at?: string
          id?: string
          media_type: string
          observation_id: string
          storage_bucket: string
          storage_path: string
          uploaded_by?: string
          workspace_id: string
        }
        Update: {
          caption?: string | null
          captured_at?: string | null
          checksum_sha256?: string | null
          created_at?: string
          id?: string
          media_type?: string
          observation_id?: string
          storage_bucket?: string
          storage_path?: string
          uploaded_by?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perito_evidence_observation_workspace_fk"
            columns: ["observation_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "perito_observations"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "perito_evidence_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      perito_inspection_areas: {
        Row: {
          area_type: string
          created_at: string
          created_by: string
          description: string | null
          id: string
          inspection_id: string
          name: string
          parent_area_id: string | null
          sort_order: number
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          area_type?: string
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          inspection_id: string
          name: string
          parent_area_id?: string | null
          sort_order?: number
          updated_at?: string
          workspace_id: string
        }
        Update: {
          area_type?: string
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          inspection_id?: string
          name?: string
          parent_area_id?: string | null
          sort_order?: number
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perito_inspection_areas_inspection_workspace_fk"
            columns: ["inspection_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "perito_inspections"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "perito_inspection_areas_parent_same_inspection_fk"
            columns: ["parent_area_id", "workspace_id", "inspection_id"]
            isOneToOne: false
            referencedRelation: "perito_inspection_areas"
            referencedColumns: ["id", "workspace_id", "inspection_id"]
          },
          {
            foreignKeyName: "perito_inspection_areas_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      perito_inspections: {
        Row: {
          case_id: string
          created_at: string
          created_by: string
          id: string
          inspection_type: string | null
          lead_technician_id: string | null
          limitations: string | null
          methodology: string | null
          performed_at: string | null
          property_id: string | null
          scheduled_at: string | null
          status: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          created_at?: string
          created_by?: string
          id?: string
          inspection_type?: string | null
          lead_technician_id?: string | null
          limitations?: string | null
          methodology?: string | null
          performed_at?: string | null
          property_id?: string | null
          scheduled_at?: string | null
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          case_id?: string
          created_at?: string
          created_by?: string
          id?: string
          inspection_type?: string | null
          lead_technician_id?: string | null
          limitations?: string | null
          methodology?: string | null
          performed_at?: string | null
          property_id?: string | null
          scheduled_at?: string | null
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perito_inspections_case_workspace_fk"
            columns: ["case_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "perito_cases"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "perito_inspections_property_in_case_fk"
            columns: ["workspace_id", "case_id", "property_id"]
            isOneToOne: false
            referencedRelation: "perito_case_properties"
            referencedColumns: ["workspace_id", "case_id", "property_id"]
          },
          {
            foreignKeyName: "perito_inspections_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      perito_measurements: {
        Row: {
          created_at: string
          id: string
          instrument: string | null
          measured_at: string
          measured_value: number
          method: string | null
          metric: string
          observation_id: string
          recorded_by: string
          unit: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          instrument?: string | null
          measured_at?: string
          measured_value: number
          method?: string | null
          metric: string
          observation_id: string
          recorded_by?: string
          unit: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          instrument?: string | null
          measured_at?: string
          measured_value?: number
          method?: string | null
          metric?: string
          observation_id?: string
          recorded_by?: string
          unit?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perito_measurements_observation_workspace_fk"
            columns: ["observation_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "perito_observations"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "perito_measurements_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      perito_observations: {
        Row: {
          anomaly_type: string | null
          area_id: string | null
          created_at: string
          created_by: string
          description: string
          id: string
          inspection_id: string
          observed_at: string
          severity: string
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          anomaly_type?: string | null
          area_id?: string | null
          created_at?: string
          created_by?: string
          description: string
          id?: string
          inspection_id: string
          observed_at?: string
          severity?: string
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          anomaly_type?: string | null
          area_id?: string | null
          created_at?: string
          created_by?: string
          description?: string
          id?: string
          inspection_id?: string
          observed_at?: string
          severity?: string
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perito_observations_area_same_inspection_fk"
            columns: ["area_id", "workspace_id", "inspection_id"]
            isOneToOne: false
            referencedRelation: "perito_inspection_areas"
            referencedColumns: ["id", "workspace_id", "inspection_id"]
          },
          {
            foreignKeyName: "perito_observations_inspection_workspace_fk"
            columns: ["inspection_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "perito_inspections"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "perito_observations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      perito_properties: {
        Row: {
          address: string
          created_at: string
          created_by: string
          description: string | null
          id: string
          locality: string | null
          postal_code: string | null
          property_type: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          locality?: string | null
          postal_code?: string | null
          property_type?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          address?: string
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          locality?: string | null
          postal_code?: string | null
          property_type?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perito_properties_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      perito_record_amendments: {
        Row: {
          analysis_entry_id: string | null
          change_type: string
          content: string
          created_at: string
          created_by: string
          id: string
          measurement_id: string | null
          observation_id: string | null
          reason: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          analysis_entry_id?: string | null
          change_type: string
          content: string
          created_at?: string
          created_by: string
          id?: string
          measurement_id?: string | null
          observation_id?: string | null
          reason: string
          workspace_id: string
        }
        Update: {
          analysis_entry_id?: string | null
          change_type?: string
          content?: string
          created_at?: string
          created_by?: string
          id?: string
          measurement_id?: string | null
          observation_id?: string | null
          reason?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perito_record_amendments_analysis_fk"
            columns: ["analysis_entry_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "perito_analysis_entries"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "perito_record_amendments_measurement_fk"
            columns: ["measurement_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "perito_measurements"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "perito_record_amendments_observation_fk"
            columns: ["observation_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "perito_observations"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "perito_record_amendments_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      perito_report_versions: {
        Row: {
          checksum_sha256: string | null
          content_snapshot: NonNullable<Json>
          created_at: string
          created_by: string
          id: string
          issued_at: string | null
          issued_by: string | null
          report_id: string
          status: string
          storage_bucket: string | null
          storage_path: string | null
          template_version: string | null
          version_number: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          checksum_sha256?: string | null
          content_snapshot: NonNullable<Json>
          created_at?: string
          created_by?: string
          id?: string
          issued_at?: string | null
          issued_by?: string | null
          report_id: string
          status?: string
          storage_bucket?: string | null
          storage_path?: string | null
          template_version?: string | null
          version_number: number
          workspace_id: string
        }
        Update: {
          checksum_sha256?: string | null
          content_snapshot?: NonNullable<Json>
          created_at?: string
          created_by?: string
          id?: string
          issued_at?: string | null
          issued_by?: string | null
          report_id?: string
          status?: string
          storage_bucket?: string | null
          storage_path?: string | null
          template_version?: string | null
          version_number?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perito_report_versions_report_workspace_fk"
            columns: ["report_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "perito_reports"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "perito_report_versions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      perito_reports: {
        Row: {
          case_id: string
          created_at: string
          created_by: string
          id: string
          status: string
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          created_at?: string
          created_by?: string
          id?: string
          status?: string
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          case_id?: string
          created_at?: string
          created_by?: string
          id?: string
          status?: string
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perito_reports_case_workspace_fk"
            columns: ["case_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "perito_cases"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "perito_reports_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_access_requests: {
        Row: {
          created_at: string
          email: string
          id: string
          last_contact_at: string
          name: string
          privacy_consent: boolean
          privacy_consent_at: string
          retention_due_at: string
          role_company: string
          status: string
          works_count: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          last_contact_at: string
          name: string
          privacy_consent?: boolean
          privacy_consent_at?: string
          retention_due_at: string
          role_company: string
          status?: string
          works_count?: number | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          last_contact_at?: string
          name?: string
          privacy_consent?: boolean
          privacy_consent_at?: string
          retention_due_at?: string
          role_company?: string
          status?: string
          works_count?: number | null
        }
        Relationships: []
      }
      rules: {
        Row: {
          created_at: string | null
          dossier_id: string
          fonte: string | null
          id: string
          referencia: string
          texto: string
          updated_at: string | null
          vigencia_fim: string | null
          vigencia_inicio: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          dossier_id: string
          fonte?: string | null
          id?: string
          referencia: string
          texto: string
          updated_at?: string | null
          vigencia_fim?: string | null
          vigencia_inicio?: string | null
        }
        Update: {
          created_at?: string | null
          dossier_id?: string
          fonte?: string | null
          id?: string
          referencia?: string
          texto?: string
          updated_at?: string | null
          vigencia_fim?: string | null
          vigencia_inicio?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rules_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers"
            referencedColumns: ["id"]
          },
        ]
      }
      topicos: {
        Row: {
          conteudo: string | null
          created_at: string | null
          disciplina_id: string
          id: string
          nome: string
          referencias: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          conteudo?: string | null
          created_at?: string | null
          disciplina_id: string
          id?: string
          nome: string
          referencias?: string | null
          updated_at?: string | null
        }
        Update: {
          conteudo?: string | null
          created_at?: string | null
          disciplina_id?: string
          id?: string
          nome?: string
          referencias?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "topicos_disciplina_id_fkey"
            columns: ["disciplina_id"]
            isOneToOne: false
            referencedRelation: "disciplinas"
            referencedColumns: ["id"]
          },
        ]
      }
      user_oauth_credentials: {
        Row: {
          client_id: string
          client_secret: string
          created_at: string | null
          id: string
          provider: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          client_secret: string
          created_at?: string | null
          id?: string
          provider: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          client_id?: string
          client_secret?: string
          created_at?: string | null
          id?: string
          provider?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_profiles: {
        Row: {
          created_at: string
          display_name: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_services: {
        Row: {
          connected: boolean
          connected_at: string | null
          created_at: string
          id: string
          metadata: NonNullable<Json>
          service: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connected?: boolean
          connected_at?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          service: string
          updated_at?: string
          user_id: string
        }
        Update: {
          connected?: boolean
          connected_at?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          service?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_terms_acceptances: {
        Row: {
          accepted_at: string
          terms_version: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          terms_version: string
          user_id: string
        }
        Update: {
          accepted_at?: string
          terms_version?: string
          user_id?: string
        }
        Relationships: []
      }
      user_workspace_preferences: {
        Row: {
          active_module_slug: string | null
          created_at: string
          updated_at: string
          user_id: string
          work_mode: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          active_module_slug?: string | null
          created_at?: string
          updated_at?: string
          user_id: string
          work_mode?: string
          workspace_id: string
        }
        Update: {
          active_module_slug?: string | null
          created_at?: string
          updated_at?: string
          user_id?: string
          work_mode?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_workspace_preferences_active_module_fk"
            columns: ["workspace_id", "active_module_slug"]
            isOneToOne: false
            referencedRelation: "workspace_modules"
            referencedColumns: ["workspace_id", "module_slug"]
          },
          {
            foreignKeyName: "user_workspace_preferences_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          expires_at: string
          id: string
          invited_by: string
          invited_email: string
          role: string
          status: string
          token_hash: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          expires_at: string
          id?: string
          invited_by: string
          invited_email: string
          role: string
          status?: string
          token_hash?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          invited_by?: string
          invited_email?: string
          role?: string
          status?: string
          token_hash?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_invites_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          created_at: string
          id: string
          role: string
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: string
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_module_activation_requests: {
        Row: {
          created_at: string
          id: string
          module_slug: string
          request_note: string | null
          requested_by: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          module_slug: string
          request_note?: string | null
          requested_by: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          module_slug?: string
          request_note?: string | null
          requested_by?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_module_activation_requests_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_module_onboarding: {
        Row: {
          completed_at: string | null
          current_step: string | null
          module_slug: string
          started_at: string | null
          status: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          current_step?: string | null
          module_slug: string
          started_at?: string | null
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          completed_at?: string | null
          current_step?: string | null
          module_slug?: string
          started_at?: string | null
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_module_onboarding_module_fk"
            columns: ["workspace_id", "module_slug"]
            isOneToOne: true
            referencedRelation: "workspace_modules"
            referencedColumns: ["workspace_id", "module_slug"]
          },
        ]
      }
      workspace_modules: {
        Row: {
          activated_at: string
          activated_by: string | null
          created_at: string
          id: string
          is_active: boolean
          module_slug: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string
          activated_by?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          module_slug: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          activated_at?: string
          activated_by?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          module_slug?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_modules_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_registration_profiles: {
        Row: {
          created_at: string
          legal_representative_name: string | null
          professional_category: string | null
          professional_certification: string | null
          professional_name: string | null
          profile_type: string
          tax_id: string | null
          trial_expires_at: string
          trial_started_at: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          legal_representative_name?: string | null
          professional_category?: string | null
          professional_certification?: string | null
          professional_name?: string | null
          profile_type: string
          tax_id?: string | null
          trial_expires_at: string
          trial_started_at: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          legal_representative_name?: string | null
          professional_category?: string | null
          professional_certification?: string | null
          professional_name?: string | null
          profile_type?: string
          tax_id?: string | null
          trial_expires_at?: string
          trial_started_at?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_registration_profiles_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          created_at: string
          id: string
          modulo: string
          name: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          modulo?: string
          name?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          modulo?: string
          name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      user_oauth_credentials_safe: {
        Row: {
          client_id: string | null
          client_secret: string | null
          created_at: string | null
          id: string | null
          provider: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          client_secret?: never
          created_at?: string | null
          id?: string | null
          provider?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          client_id?: string | null
          client_secret?: never
          created_at?: string | null
          id?: string | null
          provider?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      accept_core_workspace_invite: {
        Args: { _actor_email: string; _actor_id: string; _token_hash: string }
        Returns: string
      }
      accept_current_terms: {
        Args: { _terms_version: string }
        Returns: undefined
      }
      concluir_obras_formulario_resposta: {
        Args: { p_resposta_id: string }
        Returns: {
          completed_at: string | null
          completed_by: string | null
          created_at: string
          created_by: string
          definicao_snapshot: NonNullable<Json>
          estado: string
          formulario_id: string
          id: string
          obra_id: string
          ocorrencia_id: string | null
          respostas: NonNullable<Json>
          updated_at: string
          updated_by: string
          versao_id: string
          visita_id: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "obras_formularios_respostas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_application_with_factos: {
        Args: {
          _argumento: string
          _dossier_id: string
          _facto_ids?: string[]
          _issue_id: string
          _rule_id: string
          _tipo?: string
        }
        Returns: string
      }
      create_fkt_workspace_with_profile: {
        Args: {
          _legal_representative_name?: string
          _name: string
          _professional_category?: string
          _professional_certification?: string
          _professional_name?: string
          _profile_type: string
          _tax_id?: string
        }
        Returns: string
      }
      create_juridico_conclusao_version: {
        Args: {
          _aplicacao_id?: string
          _estado?: string
          _processo_id: string
          _questao_id?: string
          _texto?: string
          _workspace_id: string
        }
        Returns: string
      }
      create_obras_acao_anexo: {
        Args: {
          _acao_id: string
          _actor_id: string
          _documento_id: string
          _mime_type: string
          _nome_ficheiro: string
          _storage_path: string
          _tamanho_bytes: number
          _versao_id: string
        }
        Returns: string
      }
      create_obras_documento_versao: {
        Args: {
          _documento_id: string
          _mime_type: string
          _nome_ficheiro: string
          _notas?: string
          _revisao?: string
          _storage_path: string
          _tamanho_bytes: number
        }
        Returns: string
      }
      create_workspace_with_module: {
        Args: { _module_slug: string; _name: string }
        Returns: string
      }
      criar_obras_formulario_resposta: {
        Args: {
          p_formulario_id: string
          p_obra_id: string
          p_ocorrencia_id?: string
          p_visita_id: string
        }
        Returns: {
          completed_at: string | null
          completed_by: string | null
          created_at: string
          created_by: string
          definicao_snapshot: NonNullable<Json>
          estado: string
          formulario_id: string
          id: string
          obra_id: string
          ocorrencia_id: string | null
          respostas: NonNullable<Json>
          updated_at: string
          updated_by: string
          versao_id: string
          visita_id: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "obras_formularios_respostas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      definir_dependencias_obras_actividade: {
        Args: { p_actividade_id: string; p_dependencias: string[] }
        Returns: undefined
      }
      emitir_relatorio_visita:
        | {
            Args: { p_visita_id: string }
            Returns: {
              created_at: string
              emitido_em: string
              emitido_por: string
              estado: string
              id: string
              numero_versao: number
              obra_id: string
              relatorio_anterior_id: string | null
              snapshot: NonNullable<Json>
              visita_id: string
              workspace_id: string
            }
            SetofOptions: {
              from: "*"
              to: "obras_relatorios_emitidos"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | {
            Args: { p_snapshot: Json; p_visita_id: string }
            Returns: {
              created_at: string
              emitido_em: string
              emitido_por: string
              estado: string
              id: string
              numero_versao: number
              obra_id: string
              relatorio_anterior_id: string | null
              snapshot: NonNullable<Json>
              visita_id: string
              workspace_id: string
            }
            SetofOptions: {
              from: "*"
              to: "obras_relatorios_emitidos"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      fkt_account_access_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          requested_at: string
          review_note: string
          reviewed_at: string
          status: string
        }[]
      }
      fkt_core_access_status: {
        Args: { _workspace_id: string }
        Returns: {
          allowed: boolean
          has_active_operational_module: boolean
          is_legacy_workspace: boolean
          trial_expires_at: string
        }[]
      }
      fkt_core_read_record: {
        Args: { _record_id: string; _record_type: string }
        Returns: Json
      }
      fkt_core_task_assignees: {
        Args: { _workspace_id: string }
        Returns: {
          display_name: string
          user_id: string
          workspace_role: string
        }[]
      }
      fkt_enforce_account_approval: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fkt_finance_bank_permissions: {
        Args: { _workspace_id: string }
        Returns: {
          can_import: boolean
          can_reconcile: boolean
        }[]
      }
      fkt_finance_can: {
        Args: { _capability: string; _workspace_id: string }
        Returns: boolean
      }
      fkt_finance_cancel_import: {
        Args: { _batch_id: string; _workspace_id: string }
        Returns: boolean
      }
      fkt_finance_confirm_import: {
        Args: { _batch_id: string; _workspace_id: string }
        Returns: Json
      }
      fkt_finance_create_transfer: {
        Args: {
          _description?: string
          _exchange_rate?: number
          _fee_amount?: number
          _fee_asset_code?: string
          _from_account_id: string
          _from_amount: number
          _to_account_id: string
          _to_amount: number
          _transfer_date: string
          _workspace_id: string
        }
        Returns: string
      }
      fkt_finance_document_permissions: {
        Args: { _workspace_id: string }
        Returns: {
          can_manage: boolean
          can_view: boolean
        }[]
      }
      fkt_finance_grant_capability: {
        Args: {
          _capability: string
          _note?: string
          _user_id: string
          _workspace_id: string
        }
        Returns: string
      }
      fkt_finance_list_capabilities: {
        Args: { _workspace_id: string }
        Returns: {
          capability: string
          granted_at: string
          note: string
          user_id: string
        }[]
      }
      fkt_finance_reconcile_transaction: {
        Args: {
          _amount: number
          _item_id: string
          _transaction_id: string
          _workspace_id: string
        }
        Returns: string
      }
      fkt_finance_register_document: {
        Args: {
          _checksum_sha256?: string
          _file_size: number
          _media_type: string
          _original_name: string
          _record_id: string
          _record_type: string
          _storage_path: string
          _workspace_id: string
        }
        Returns: string
      }
      fkt_finance_revoke_capability: {
        Args: { _capability: string; _user_id: string; _workspace_id: string }
        Returns: boolean
      }
      fkt_finance_settle_item: {
        Args: {
          _account_id: string
          _amount: number
          _description?: string
          _item_id: string
          _transaction_date: string
          _workspace_id: string
        }
        Returns: string
      }
      fkt_finance_stage_import: {
        Args: {
          _account_id: string
          _invalid_rows?: number
          _rows: Json
          _source_file_name: string
          _workspace_id: string
        }
        Returns: string
      }
      fkt_fleet_calculate_import_row: {
        Args: {
          _batch_id: string
          _component_id: string
          _row_id: string
          _workspace_id: string
        }
        Returns: Json
      }
      fkt_fleet_can: {
        Args: { _capability: string; _workspace_id: string }
        Returns: boolean
      }
      fkt_fleet_event_economics: {
        Args: { _workspace_id: string }
        Returns: {
          amount: number
          currency: string
          event_id: string
        }[]
      }
      fkt_fleet_grant_capability: {
        Args: {
          _capability: string
          _note?: string
          _user_id: string
          _workspace_id: string
        }
        Returns: string
      }
      fkt_fleet_register_import_batch: {
        Args: {
          _actor_id: string
          _declared_currency: string
          _file_name: string
          _file_sha256: string
          _file_size_bytes: number
          _provider_report_type: string
          _rows: Json
          _source_id: string
          _workspace_id: string
        }
        Returns: Json
      }
      fkt_fleet_review_import_calculation: {
        Args: {
          _calculation_id: string
          _decision: string
          _workspace_id: string
        }
        Returns: Json
      }
      fkt_fleet_review_import_row: {
        Args: {
          _batch_id: string
          _decision: string
          _reason?: string
          _row_id: string
          _workspace_id: string
        }
        Returns: Json
      }
      fkt_fleet_revoke_capability: {
        Args: { _capability: string; _user_id: string; _workspace_id: string }
        Returns: boolean
      }
      fkt_global_admin_account_approval_audit_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          action: string
          actor_email: string
          created_at: string
          id: string
          note: string
          target_email: string
        }[]
      }
      fkt_global_admin_account_approvals_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          email_confirmed_at: string
          requested_at: string
          user_id: string
        }[]
      }
      fkt_global_admin_activate_module: {
        Args: { _module_slug: string; _note?: string; _workspace_id: string }
        Returns: undefined
      }
      fkt_global_admin_activate_perito: {
        Args: { _note?: string; _workspace_id: string }
        Returns: undefined
      }
      fkt_global_admin_add: {
        Args: { _email: string; _note?: string }
        Returns: string
      }
      fkt_global_admin_audit_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          action: string
          actor_email: string
          created_at: string
          id: string
          note: string
          target_email: string
        }[]
      }
      fkt_global_admin_directory: {
        Args: {
          _users_limit?: number
          _users_offset?: number
          _users_search?: string
          _workspaces_limit?: number
          _workspaces_offset?: number
          _workspaces_search?: string
        }
        Returns: Json
      }
      fkt_global_admin_entity_detail: {
        Args: { _user_id?: string; _workspace_id?: string }
        Returns: Json
      }
      fkt_global_admin_inactive_core_workspaces_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          access_baseline_at: string
          last_admin_reactivation_at: string
          last_functional_activity_at: string
          owner_email: string
          workspace_id: string
          workspace_name: string
        }[]
      }
      fkt_global_admin_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          created_by: string
          email: string
          note: string
          user_id: string
        }[]
      }
      fkt_global_admin_module_activation_history: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          module_slug: string
          owner_email: string
          request_id: string
          request_note: string
          requested_by_email: string
          review_note: string
          reviewed_at: string
          reviewed_by_email: string
          status: string
          workspace_id: string
          workspace_name: string
        }[]
      }
      fkt_global_admin_module_activation_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          module_slug: string
          owner_email: string
          request_id: string
          request_note: string
          requested_by_email: string
          status: string
          workspace_id: string
          workspace_name: string
        }[]
      }
      fkt_global_admin_module_workspaces: {
        Args: { _module_slug: string }
        Returns: {
          activated_at: string
          activated_by_email: string
          module_active: boolean
          owner_email: string
          workspace_id: string
          workspace_name: string
        }[]
      }
      fkt_global_admin_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fkt_global_admin_perito_workspaces: {
        Args: Record<PropertyKey, never>
        Returns: {
          activated_at: string
          activated_by_email: string
          owner_email: string
          perito_active: boolean
          workspace_id: string
          workspace_name: string
        }[]
      }
      fkt_global_admin_process_module_activation_request: {
        Args: { _decision: string; _request_id: string; _review_note?: string }
        Returns: undefined
      }
      fkt_global_admin_reactivate_core_access: {
        Args: { _reason: string; _workspace_id: string }
        Returns: string
      }
      fkt_global_admin_remove: {
        Args: { _email: string; _note?: string }
        Returns: string
      }
      fkt_global_admin_review_account: {
        Args: { _decision: string; _note?: string; _user_id: string }
        Returns: string
      }
      fkt_global_search: {
        Args: {
          p_date_from?: string
          p_date_to?: string
          p_limit?: number
          p_module?: string
          p_obra_id?: string
          p_query: string
          p_record_type?: string
          p_status?: string
          p_workspace_id?: string
        }
        Returns: {
          created_at: string
          excerpt: string
          href: string
          module: string
          obra_id: string
          record_id: string
          record_type: string
          status: string
          title: string
          workspace_id: string
        }[]
      }
      fkt_has_accepted_current_terms: {
        Args: { _terms_version: string }
        Returns: boolean
      }
      fkt_request_module_activation: {
        Args: {
          _module_slug: string
          _request_note?: string
          _workspace_id: string
        }
        Returns: string
      }
      fkt_vault_fail_document_scan: {
        Args: { _version_id: string }
        Returns: undefined
      }
      fkt_vault_finish_document_scan: {
        Args: {
          _detected_mime_type: string
          _engine: string
          _engine_version: string
          _promoted_storage_bucket: string
          _promoted_storage_path: string
          _scan_sha256: string
          _signature_version: string
          _status: string
          _version_id: string
        }
        Returns: undefined
      }
      fkt_vault_finish_finance_document_scan: {
        Args: {
          _actor_id: string
          _detected_mime_type: string
          _engine: string
          _engine_version: string
          _promoted_storage_path: string
          _scan_sha256: string
          _signature_version: string
          _status: string
          _version_id: string
        }
        Returns: string
      }
      fkt_vault_finish_inspect_evidence_scan: {
        Args: {
          _actor_id: string
          _detected_mime_type: string
          _engine: string
          _engine_version: string
          _promoted_storage_path: string
          _scan_sha256: string
          _signature_version: string
          _status: string
          _version_id: string
        }
        Returns: string
      }
      fkt_vault_finish_lex_document_scan: {
        Args: {
          _actor_id: string
          _detected_mime_type: string
          _engine: string
          _engine_version: string
          _promoted_storage_path: string
          _scan_sha256: string
          _signature_version: string
          _status: string
          _version_id: string
        }
        Returns: string
      }
      fkt_vault_finish_perito_evidence_scan: {
        Args: {
          _actor_id: string
          _detected_mime_type: string
          _engine: string
          _engine_version: string
          _promoted_storage_path: string
          _scan_sha256: string
          _signature_version: string
          _status: string
          _version_id: string
        }
        Returns: string
      }
      fkt_vault_finish_works_attachment_scan: {
        Args: {
          _action_id: string
          _actor_id: string
          _detected_mime_type: string
          _engine: string
          _engine_version: string
          _promoted_storage_bucket: string
          _promoted_storage_path: string
          _scan_sha256: string
          _signature_version: string
          _version_id: string
        }
        Returns: string
      }
      fkt_vault_finish_works_document_scan: {
        Args: {
          _actor_id: string
          _detected_mime_type: string
          _engine: string
          _engine_version: string
          _promoted_storage_path: string
          _scan_sha256: string
          _signature_version: string
          _version_id: string
        }
        Returns: string
      }
      fkt_vault_finish_works_photo_scan: {
        Args: {
          _actor_id: string
          _detected_mime_type: string
          _engine: string
          _engine_version: string
          _promoted_storage_path: string
          _scan_sha256: string
          _signature_version: string
          _version_id: string
        }
        Returns: string
      }
      fkt_vault_get_works_photo_upload_status: {
        Args: { _actor_id: string; _photo_id: string }
        Returns: {
          document_id: string
          ocorrencia_id: string
          security_status: string
          storage_path: string
          version_id: string
          visita_id: string
          workspace_id: string
        }[]
      }
      fkt_vault_list_owner_documents: {
        Args: { _actor_id: string; _workspace_id: string }
        Returns: {
          byte_size: number
          category: string
          created_at: string
          description: string
          detected_mime_type: string
          document_id: string
          original_name: string
          title: string
          updated_at: string
          uploaded_at: string
          version_id: string
          version_number: number
        }[]
      }
      fkt_vault_record_dossier_document_scan: {
        Args: {
          _actor_id: string
          _checksum_sha256: string
          _dossier_id: string
          _file_size: number
          _media_type: string
          _original_name: string
          _scan_engine: string
          _scan_engine_version: string
          _scan_sha256: string
          _scan_signature_version: string
          _scan_status: string
        }
        Returns: string
      }
      fkt_vault_record_owner_download: {
        Args: {
          _actor_id: string
          _document_id: string
          _version_id: string
          _workspace_id: string
        }
        Returns: undefined
      }
      fkt_vault_register_finance_document_quarantine_upload: {
        Args: {
          _actor_id: string
          _checksum_sha256: string
          _document_id: string
          _file_size: number
          _media_type: string
          _original_name: string
          _record_id: string
          _record_type: string
          _storage_path: string
          _version_id: string
          _workspace_id: string
        }
        Returns: string
      }
      fkt_vault_register_inspect_evidence_quarantine_upload: {
        Args: {
          _actor_id: string
          _byte_size: number
          _checksum_sha256: string
          _document_id: string
          _mime_type: string
          _original_name: string
          _record_id: string
          _record_kind: string
          _storage_path: string
          _version_id: string
        }
        Returns: string
      }
      fkt_vault_register_lex_document_quarantine_upload: {
        Args: {
          _actor_id: string
          _byte_size: number
          _categoria: string
          _checksum_sha256: string
          _data_documento: string
          _document_id: string
          _mime_type: string
          _nome: string
          _notas: string
          _original_name: string
          _process_id: string
          _storage_path: string
          _version_id: string
          _workspace_id: string
        }
        Returns: string
      }
      fkt_vault_register_perito_evidence_quarantine_upload: {
        Args: {
          _actor_id: string
          _byte_size: number
          _caption?: string
          _captured_at?: string
          _checksum_sha256: string
          _document_id: string
          _mime_type: string
          _observation_id: string
          _original_name: string
          _storage_path: string
          _version_id: string
          _workspace_id: string
        }
        Returns: string
      }
      fkt_vault_register_works_document_quarantine_upload: {
        Args: {
          _actor_id: string
          _byte_size: number
          _category: string
          _checksum_sha256: string
          _document_date: string
          _document_id: string
          _drawing_code: string
          _entity_origin: string
          _existing_document_id?: string
          _identifier: string
          _mime_type: string
          _notes: string
          _obra_id: string
          _occurrence_id: string
          _original_name: string
          _revision: string
          _storage_path: string
          _title: string
          _version_id: string
          _visit_id: string
          _workspace_id: string
        }
        Returns: string
      }
      fkt_vault_register_works_photo_quarantine_upload: {
        Args: {
          _action_id: string
          _actor_id: string
          _byte_size: number
          _capturada_em?: string
          _checksum_sha256: string
          _document_id: string
          _idempotency_key: string
          _latitude?: number
          _legenda?: string
          _longitude?: number
          _mime_type: string
          _ocorrencia_id: string
          _original_name: string
          _photo_id: string
          _storage_path: string
          _version_id: string
          _visita_id: string
        }
        Returns: string
      }
      fkt_vault_register_works_quarantine_upload: {
        Args: {
          _action_id: string
          _actor_id: string
          _byte_size: number
          _checksum_sha256: string
          _detected_mime_type: string
          _document_id: string
          _original_name: string
          _storage_path: string
          _version_id: string
        }
        Returns: string
      }
      fkt_vault_resolve_owner_download: {
        Args: {
          _actor_id: string
          _document_id: string
          _version_id: string
          _workspace_id: string
        }
        Returns: {
          byte_size: number
          detected_mime_type: string
          document_id: string
          original_name: string
          storage_bucket: string
          storage_path: string
          version_id: string
        }[]
      }
      fkt_vault_resolve_owner_download_integrity: {
        Args: {
          _actor_id: string
          _document_id: string
          _version_id: string
          _workspace_id: string
        }
        Returns: {
          byte_size: number
          checksum_sha256: string
          detected_mime_type: string
          document_id: string
          original_name: string
          scan_sha256: string
          storage_bucket: string
          storage_path: string
          version_id: string
        }[]
      }
      fkt_vault_start_document_scan: {
        Args: { _version_id: string }
        Returns: undefined
      }
      fkt_workspace_active_modules: {
        Args: { _workspace_id: string }
        Returns: {
          module_slug: string
        }[]
      }
      fkt_workspace_module_activation_requests: {
        Args: { _workspace_id: string }
        Returns: {
          created_at: string
          module_slug: string
          request_id: string
          request_note: string
          review_note: string
          reviewed_at: string
          status: string
        }[]
      }
      get_disciplina_user_id: {
        Args: { _disciplina_id: string }
        Returns: string
      }
      get_issue_processo_user_id: {
        Args: { _issue_id: string }
        Returns: string
      }
      get_processo_user_id: { Args: { _processo_id: string }; Returns: string }
      guardar_obras_actividade_com_dependencias: {
        Args: {
          p_actividade_id: string
          p_dados: Json
          p_dependencias: string[]
          p_obra_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      inspect_accept_access_invitation: {
        Args: { _token: string }
        Returns: string
      }
      inspect_add_receipt_item: {
        Args: {
          _condition_status: string
          _food_product_id: string
          _notes: string
          _quantity: number
          _receipt_id: string
          _rejection_reason: string
          _temperature_unit: string
          _temperature_value: number
          _unit_code: string
        }
        Returns: string
      }
      inspect_amend_audit_submission: {
        Args: {
          _audit_id: string
          _expected_previous_submission_id: string
          _items: Json
          _reason: string
        }
        Returns: string
      }
      inspect_approve_publish_haccp_version: {
        Args: { _version_id: string }
        Returns: string
      }
      inspect_assign_audit_role: {
        Args: {
          _assignment_role: string
          _audit_id: string
          _reason?: string
          _user_id: string
          _valid_from?: string
          _valid_until?: string
        }
        Returns: string
      }
      inspect_can_upload_audit_evidence: {
        Args: { _audit_id: string }
        Returns: boolean
      }
      inspect_can_upload_record_evidence: {
        Args: { _record_id: string; _record_kind: string }
        Returns: boolean
      }
      inspect_close_nonconformity: {
        Args: { _closure_reason: string; _nonconformity_id: string }
        Returns: string
      }
      inspect_complete_nonconformity_action: {
        Args: { _action_id: string; _completion_note: string }
        Returns: string
      }
      inspect_correct_cleaning_record: {
        Args: {
          _comment?: string
          _dilution_or_method?: string
          _products_used?: string
          _reason?: string
          _record_id: string
          _result_status: string
        }
        Returns: string
      }
      inspect_correct_monitoring_record: {
        Args: {
          _comment?: string
          _observed_text?: string
          _observed_value?: number
          _reason?: string
          _record_id: string
        }
        Returns: string
      }
      inspect_create_access_invitation: {
        Args: {
          _audit_id: string
          _email: string
          _expires_at: string
          _permissions: string[]
        }
        Returns: Json
      }
      inspect_create_audit_with_initial_assignment: {
        Args: {
          _client_establishment_id?: string
          _establishment_id: string
          _operator_identity_pending_reason: string
          _organisation_id: string
          _planned_at?: string
          _scope_description?: string
          _template_version_id: string
          _title: string
        }
        Returns: string
      }
      inspect_create_haccp_plan: {
        Args: {
          _establishment_id: string
          _organisation_id: string
          _plan_code: string
          _scope_description?: string
          _title: string
        }
        Returns: Json
      }
      inspect_create_haccp_version: {
        Args: { _plan_id: string; _version_note?: string }
        Returns: string
      }
      inspect_create_nonconformity_action: {
        Args: {
          _action_type: string
          _description: string
          _due_at?: string
          _nonconformity_id: string
          _responsible_user_id: string
          _title: string
        }
        Returns: string
      }
      inspect_create_nonconformity_from_source: {
        Args: {
          _description: string
          _due_at: string
          _establishment_id: string
          _inspect_organisation_id: string
          _link_note?: string
          _reference_code: string
          _severity_code: string
          _source_kind: string
          _source_record_id: string
          _title: string
        }
        Returns: string
      }
      inspect_create_receipt: {
        Args: {
          _delivery_reference: string
          _establishment_id: string
          _inspect_organisation_id: string
          _notes: string
          _received_at: string
          _supplier_id: string
        }
        Returns: string
      }
      inspect_finalize_receipt: {
        Args: { _receipt_id: string }
        Returns: string
      }
      inspect_generate_cleaning_tasks: {
        Args: { _establishment_id: string; _from: string; _through: string }
        Returns: number
      }
      inspect_generate_monitoring_tasks: {
        Args: { _establishment_id: string; _from: string; _through: string }
        Returns: number
      }
      inspect_get_audit_submission_chain_metadata: {
        Args: { _audit_id: string }
        Returns: {
          amendment_reason: string
          audit_id: string
          audit_status: string
          created_at: string
          previous_submission_id: string
          snapshot_schema_version: number
          submission_id: string
          submission_kind: string
          submission_number: number
          submitted_at: string
          submitted_by: string
        }[]
      }
      inspect_get_audit_submission_metadata: {
        Args: { _audit_id: string }
        Returns: {
          audit_id: string
          audit_status: string
          created_at: string
          snapshot_schema_version: number
          submission_id: string
          submission_number: number
          submitted_at: string
          submitted_by: string
        }[]
      }
      inspect_get_audit_submission_report_payload: {
        Args: { _submission_id: string }
        Returns: Json
      }
      inspect_get_lot_traceability: { Args: { _lot_id: string }; Returns: Json }
      inspect_has_active_access_grant: {
        Args: { _audit_id: string; _permission?: string }
        Returns: boolean
      }
      inspect_link_nonconformity_evidence: {
        Args: {
          _evidence_id: string
          _link_note?: string
          _nonconformity_id: string
          _source_kind: string
        }
        Returns: string
      }
      inspect_publish_audit_template_version: {
        Args: { _version_id: string }
        Returns: string
      }
      inspect_record_lot_operation: {
        Args: {
          _event_type: string
          _lot_id: string
          _quantity?: number
          _reason: string
          _reference?: string
          _unit_code?: string
        }
        Returns: string
      }
      inspect_record_lot_transformation: {
        Args: {
          _description: string
          _inputs: Json
          _output_expiry_date?: string
          _output_food_product_id: string
          _output_internal_lot_code: string
          _output_quantity?: number
          _output_unit_code?: string
          _performed_at: string
          _procedure_reference?: string
          _procedure_version?: string
        }
        Returns: string
      }
      inspect_record_package_opening: {
        Args: {
          _basis_reference: string
          _basis_type: string
          _lot_id: string
          _notes?: string
          _opened_at: string
          _opened_quantity: number
          _unit_code: string
          _use_by_date: string
        }
        Returns: string
      }
      inspect_register_audit_evidence: {
        Args: {
          _audit_id: string
          _mime_type: string
          _original_name: string
          _size_bytes: number
          _storage_path: string
        }
        Returns: string
      }
      inspect_register_audit_report: {
        Args: {
          _file_sha256: string
          _generator_version: string
          _size_bytes: number
          _storage_path: string
          _submission_id: string
        }
        Returns: string
      }
      inspect_register_record_evidence: {
        Args: {
          _mime_type: string
          _original_name: string
          _record_id: string
          _record_kind: string
          _size_bytes: number
          _storage_path: string
        }
        Returns: string
      }
      inspect_register_supplier_lot: {
        Args: {
          _expiry_date: string
          _internal_lot_code: string
          _notes?: string
          _quantity: number
          _receipt_item_id: string
          _supplier_lot_code: string
          _unit_code: string
        }
        Returns: string
      }
      inspect_retire_audit_template_version: {
        Args: { _version_id: string }
        Returns: string
      }
      inspect_return_audit_template_version: {
        Args: { _reason: string; _version_id: string }
        Returns: string
      }
      inspect_revoke_access_grant: {
        Args: { _grant_id: string; _reason: string }
        Returns: string
      }
      inspect_revoke_access_invitation: {
        Args: { _invitation_id: string; _reason: string }
        Returns: string
      }
      inspect_revoke_audit_assignment: {
        Args: { _assignment_id: string; _reason: string }
        Returns: string
      }
      inspect_submit_audit: { Args: { _audit_id: string }; Returns: string }
      inspect_submit_audit_template_version: {
        Args: { _version_id: string }
        Returns: string
      }
      inspect_submit_cleaning_record: {
        Args: {
          _comment?: string
          _dilution_or_method?: string
          _is_retroactive?: boolean
          _performed_at?: string
          _products_used?: string
          _result_status: string
          _retroactive_reason?: string
          _task_id: string
        }
        Returns: string
      }
      inspect_submit_haccp_version: {
        Args: { _version_id: string }
        Returns: string
      }
      inspect_submit_monitoring_record: {
        Args: {
          _comment?: string
          _is_retroactive?: boolean
          _observed_at?: string
          _observed_text?: string
          _observed_value?: number
          _result_override?: string
          _retroactive_reason?: string
          _task_id: string
        }
        Returns: string
      }
      inspect_transition_audit: {
        Args: { _audit_id: string; _reason?: string; _target_status: string }
        Returns: string
      }
      inspect_update_access_grant_permissions: {
        Args: { _grant_id: string; _permissions: string[]; _reason?: string }
        Returns: string
      }
      inspect_verify_nonconformity_action: {
        Args: { _action_id: string; _justification: string; _outcome: string }
        Returns: string
      }
      is_fkt_global_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      manage_core_workspace_admin_operation: {
        Args: { _action: string; _payload?: Json; _workspace_id: string }
        Returns: Json
      }
      obras_campo_conceder_acesso: {
        Args: { p_user_id: string; p_workspace_id: string }
        Returns: string
      }
      obras_campo_contexto_acao: {
        Args: { p_acao_id: string }
        Returns: {
          acao_id: string
          descricao: string
          estado: string
          obra_codigo: string
          obra_id: string
          obra_morada: string
          obra_nome: string
          prazo: string
          prioridade: string
          workspace_id: string
        }[]
      }
      obras_campo_minhas_acoes: {
        Args: Record<PropertyKey, never>
        Returns: {
          acao_id: string
          descricao: string
          estado: string
          obra_id: string
          obra_nome: string
          prazo: string
          prioridade: string
        }[]
      }
      obras_campo_registar_fotografia: {
        Args: {
          p_acao_id: string
          p_capturada_em?: string
          p_idempotency_key: string
          p_latitude?: number
          p_legenda?: string
          p_longitude?: number
          p_ocorrencia_id: string
          p_photo_id: string
          p_storage_path: string
          p_visita_id: string
        }
        Returns: string
      }
      obras_campo_registar_ocorrencia: {
        Args: {
          p_acao_id: string
          p_idempotency_key: string
          p_payload: Json
          p_visita_id: string
        }
        Returns: string
      }
      obras_campo_registar_visita: {
        Args: { p_acao_id: string; p_idempotency_key: string; p_payload: Json }
        Returns: string
      }
      obras_campo_revogar_acesso: {
        Args: { p_user_id: string; p_workspace_id: string }
        Returns: boolean
      }
      obras_can_write: { Args: { _ws: string }; Returns: boolean }
      perito_add_case_participant: {
        Args: {
          _case_id: string
          _display_name: string
          _email?: string
          _notes?: string
          _organisation?: string
          _participant_role: string
          _phone?: string
          _workspace_id: string
        }
        Returns: string
      }
      perito_assign_inspection: {
        Args: {
          _inspection_id: string
          _technician_id: string
          _workspace_id: string
        }
        Returns: string
      }
      perito_assign_inspection_property: {
        Args: {
          _inspection_id: string
          _property_id: string
          _workspace_id: string
        }
        Returns: string
      }
      perito_create_analysis_entry: {
        Args: {
          _content: string
          _entry_type: string
          _limitations?: string
          _observation_id: string
          _rationale?: string
          _workspace_id: string
        }
        Returns: string
      }
      perito_create_case: {
        Args: {
          _due_at?: string
          _received_at?: string
          _reference: string
          _scope?: string
          _title: string
          _workspace_id: string
        }
        Returns: string
      }
      perito_create_case_property: {
        Args: {
          _address: string
          _case_id: string
          _description?: string
          _locality?: string
          _postal_code?: string
          _property_type?: string
          _workspace_id: string
        }
        Returns: string
      }
      perito_create_inspection:
        | {
            Args: {
              _case_id: string
              _limitations?: string
              _methodology?: string
              _scheduled_at?: string
              _workspace_id: string
            }
            Returns: string
          }
        | {
            Args: {
              _case_id: string
              _limitations: string
              _methodology: string
              _property_id: string
              _scheduled_at: string
              _workspace_id: string
            }
            Returns: string
          }
      perito_create_inspection_area: {
        Args: {
          _area_type?: string
          _description?: string
          _inspection_id: string
          _name: string
          _parent_area_id?: string
          _sort_order?: number
          _workspace_id: string
        }
        Returns: string
      }
      perito_create_inspection_with_type: {
        Args: {
          _case_id: string
          _inspection_type: string
          _limitations: string
          _methodology: string
          _property_id: string
          _scheduled_at: string
          _workspace_id: string
        }
        Returns: string
      }
      perito_create_measurement: {
        Args: {
          _instrument?: string
          _measured_at?: string
          _measured_value: number
          _method?: string
          _metric: string
          _observation_id: string
          _unit: string
          _workspace_id: string
        }
        Returns: string
      }
      perito_create_observation: {
        Args: {
          _anomaly_type?: string
          _area_id?: string
          _description: string
          _inspection_id: string
          _observed_at?: string
          _severity?: string
          _title: string
          _workspace_id: string
        }
        Returns: string
      }
      perito_create_property: {
        Args: {
          _address: string
          _description?: string
          _locality?: string
          _postal_code?: string
          _property_type?: string
          _workspace_id: string
        }
        Returns: string
      }
      perito_create_record_amendment: {
        Args: {
          _change_type: string
          _content: string
          _reason: string
          _record_id: string
          _record_type: string
          _workspace_id: string
        }
        Returns: string
      }
      perito_field_create_measurement: {
        Args: {
          _instrument?: string
          _measured_at?: string
          _measured_value: number
          _method?: string
          _metric: string
          _observation_id: string
          _unit: string
          _workspace_id: string
        }
        Returns: string
      }
      perito_field_create_observation: {
        Args: {
          _anomaly_type?: string
          _description: string
          _inspection_id: string
          _observed_at?: string
          _severity?: string
          _title: string
          _workspace_id: string
        }
        Returns: string
      }
      perito_field_register_evidence: {
        Args: {
          _caption?: string
          _captured_at?: string
          _checksum_sha256?: string
          _media_type: string
          _observation_id: string
          _storage_path: string
          _workspace_id: string
        }
        Returns: string
      }
      perito_link_case_property: {
        Args: {
          _case_id: string
          _is_primary?: boolean
          _property_id: string
          _workspace_id: string
        }
        Returns: string
      }
      perito_register_evidence: {
        Args: {
          _caption?: string
          _captured_at?: string
          _checksum_sha256?: string
          _media_type: string
          _observation_id: string
          _storage_path: string
          _workspace_id: string
        }
        Returns: string
      }
      perito_unassign_inspection: {
        Args: { _inspection_id: string; _workspace_id: string }
        Returns: string
      }
      publicar_obras_formulario: {
        Args: { p_formulario_id: string }
        Returns: {
          created_at: string
          criado_por: string
          definicao: NonNullable<Json>
          formulario_id: string
          id: string
          numero_versao: number
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "obras_formularios_versoes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reabrir_obras_ocorrencia: {
        Args: { _motivo: string; _ocorrencia_id: string }
        Returns: string
      }
      remove_core_workspace_member: {
        Args: { _member_user_id: string; _workspace_id: string }
        Returns: string
      }
      save_core_project_with_entities: {
        Args: {
          p_description: string
          p_due_date: string
          p_entity_ids?: string[]
          p_name: string
          p_project_id: string
          p_start_date: string
          p_status: string
          p_workspace_id: string
        }
        Returns: string
      }
      save_core_subject_with_links: {
        Args: {
          p_description: string
          p_entity_ids?: string[]
          p_project_ids?: string[]
          p_reference_code: string
          p_status: string
          p_subject_id: string
          p_subject_type: string
          p_task_ids?: string[]
          p_title: string
          p_workspace_id: string
        }
        Returns: string
      }
      save_core_subject_with_links_and_dates: {
        Args: {
          p_description: string
          p_due_date: string
          p_entity_ids?: string[]
          p_project_ids?: string[]
          p_reference_code: string
          p_start_date: string
          p_status: string
          p_subject_id: string
          p_subject_type: string
          p_task_ids?: string[]
          p_title: string
          p_workspace_id: string
        }
        Returns: string
      }
      save_core_task_projects: {
        Args: {
          p_project_ids?: string[]
          p_task_id: string
          p_workspace_id: string
        }
        Returns: undefined
      }
      create_fkt_lex_dossier: {
        Args: {
          p_cliente_id: string | null
          p_decisao: string
          p_nota_revisao: string | null
          p_novo_cliente: Json | null
          p_resultados: Json
          p_termo_pesquisa: string
          p_tipo: string | null
          p_titulo: string
          p_tribunal: string | null
          p_workspace_id: string
        }
        Returns: {
          processo_id: string
          cliente_id: string
          core_entity_id: string
        }[]
      }
      save_fkt_lex_client_entity: {
        Args: {
          p_cliente_id: string
          p_contacto: string
          p_email: string
          p_entity_type: string
          p_nif: string
          p_nome: string
          p_notas: string
          p_workspace_id: string
        }
        Returns: {
          cliente_id: string
          core_entity_id: string
        }[]
      }
      select_workspace_module: {
        Args: { _module_slug: string; _workspace_id: string }
        Returns: undefined
      }
      sincronizar_alertas_inspect: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      sincronizar_alertas_obras_acoes: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      sincronizar_alertas_prazos_juridicos: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      transition_juridico_conclusao: {
        Args: { _conclusao_id: string; _notas?: string; _novo_estado: string }
        Returns: string
      }
      works_assign_budget_approver: {
        Args: { p_obra_id: string; p_user_id: string; p_workspace_id: string }
        Returns: undefined
      }
      works_confirm_budget_import: {
        Args: {
          p_confirmacao_humana: boolean
          p_dados_extraidos: Json
          p_entidade_proponente: string
          p_importacao_id: string
          p_linhas: Json
          p_modo_preco: string
          p_obra_id: string
          p_relatorio_validacao: Json
          p_taxa_iva_predefinida_id: string
          p_tipo: string
          p_titulo: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_create_budget: {
        Args: {
          p_entidade_proponente: string
          p_linhas: Json
          p_modo_preco: string
          p_obra_id: string
          p_taxa_iva_predefinida_id: string
          p_tipo: string
          p_titulo: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_create_budget_variation: {
        Args: {
          p_documento_versao_ids: string[]
          p_entidade_proponente: string
          p_justificacao: string
          p_linhas: Json
          p_modo_preco: string
          p_obra_id: string
          p_taxa_iva_predefinida_id: string
          p_tipo: string
          p_titulo: string
          p_versao_contratual_base_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_create_execution: {
        Args: {
          p_data_execucao: string
          p_linhas: Json
          p_obra_id: string
          p_observacao: string
          p_orcamento_id: string
          p_periodo_fim: string
          p_periodo_inicio: string
          p_versao_contratual_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_create_measurement: {
        Args: {
          p_data_medicao: string
          p_linhas: Json
          p_obra_id: string
          p_observacao: string
          p_orcamento_id: string
          p_periodo_fim: string
          p_periodo_inicio: string
          p_referencias: Json
          p_versao_contratual_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_create_measurement_execution_reconciliation: {
        Args: {
          p_documento_versao_id: string
          p_execucao_linha_id: string
          p_justificacao: string
          p_medicao_linha_id: string
          p_obra_id: string
          p_quantidade_delta: number
          p_reconciliacao_origem_id?: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_create_no_overlap_measurement_execution_reconciliation: {
        Args: {
          p_documento_versao_id: string
          p_execucao_linha_id: string
          p_justificacao: string
          p_medicao_linha_id: string
          p_obra_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_decide_budget: {
        Args: {
          p_decisao: string
          p_obra_id: string
          p_observacao?: string
          p_orcamento_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_decide_execution: {
        Args: {
          p_decisao: string
          p_execucao_id: string
          p_obra_id: string
          p_observacao?: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_decide_measurement: {
        Args: {
          p_decisao: string
          p_medicao_id: string
          p_obra_id: string
          p_observacao?: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_decide_measurement_execution_reconciliation: {
        Args: {
          p_decisao: string
          p_obra_id: string
          p_observacao?: string
          p_reconciliacao_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_get_budget_approver_context: {
        Args: { p_obra_id: string; p_workspace_id: string }
        Returns: Json
      }
      works_get_contract_line_reconciliation_summary: {
        Args: {
          p_obra_id: string
          p_versao_contratual_id: string
          p_workspace_id: string
        }
        Returns: {
          fontes_sem_linhagem: number
          linha_orcamento_id: string
          pares_pendentes: number
          quantidade_executada: number
          quantidade_fisica_total: number
          quantidade_medida: number
          quantidade_sobreposta: number
          reconciliacao_completa: boolean
        }[]
      }
      works_list_document_version_authors: {
        Args: { _obra_id: string; _workspace_id: string }
        Returns: {
          display_name: string
          version_id: string
        }[]
      }
      works_mark_budget_notification_read: {
        Args: { p_notification_id: string }
        Returns: string
      }
      works_register_budget_variation: {
        Args: {
          p_documento_versao_ids: string[]
          p_justificacao: string
          p_obra_id: string
          p_orcamento_id: string
          p_versao_contratual_base_id: string
          p_versao_orcamento_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_remove_photo: {
        Args: { p_foto_id: string; p_motivo: string }
        Returns: string
      }
      works_save_budget_version: {
        Args: {
          p_entidade_proponente: string
          p_linhas: Json
          p_modo_preco: string
          p_obra_id: string
          p_orcamento_id: string
          p_taxa_iva_predefinida_id: string
          p_titulo: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_submit_budget: {
        Args: {
          p_obra_id: string
          p_orcamento_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_submit_execution: {
        Args: {
          p_execucao_id: string
          p_obra_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_submit_measurement: {
        Args: {
          p_medicao_id: string
          p_obra_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_submit_measurement_execution_reconciliation: {
        Args: {
          p_obra_id: string
          p_reconciliacao_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_update_execution_draft: {
        Args: {
          p_data_execucao: string
          p_execucao_id: string
          p_linhas: Json
          p_obra_id: string
          p_observacao: string
          p_periodo_fim: string
          p_periodo_inicio: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_update_measurement_draft: {
        Args: {
          p_data_medicao: string
          p_linhas: Json
          p_medicao_id: string
          p_obra_id: string
          p_observacao: string
          p_periodo_fim: string
          p_periodo_inicio: string
          p_referencias: Json
          p_workspace_id: string
        }
        Returns: string
      }
      workspace_can_manage_members: {
        Args: { _uid: string; _ws: string }
        Returns: boolean
      }
      workspace_can_read: {
        Args: { _uid: string; _ws: string }
        Returns: boolean
      }
      workspace_can_write: {
        Args: { _uid: string; _ws: string }
        Returns: boolean
      }
      workspace_is_owner: {
        Args: { _uid: string; _ws: string }
        Returns: boolean
      }
      workspace_member_email_exists: {
        Args: { _email: string; _workspace_id: string }
        Returns: boolean
      }
      workspace_owner_id: { Args: { _ws: string }; Returns: string }
      workspace_role_for_user: {
        Args: { _uid: string; _ws: string }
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
