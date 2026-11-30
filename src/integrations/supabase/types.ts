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
    PostgrestVersion: "14.1"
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
          data_proxima: string | null
          data_registo: string
          descricao: string | null
          id: string
          produto: string | null
          tipo: string
          veterinario: string | null
          workspace_id: string
        }
        Insert: {
          animal_id: string
          created_at?: string
          custo?: number | null
          data_proxima?: string | null
          data_registo: string
          descricao?: string | null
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
          data_proxima?: string | null
          data_registo?: string
          descricao?: string | null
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
      core_tasks: {
        Row: {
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
        Insert: {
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
      countdown_events: {
        Row: {
          created_at: string | null
          id: string
          settings: Json
          target_date: string
          title: string
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          settings?: Json
          target_date: string
          title: string
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          settings?: Json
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
          created_at: string | null
          data_documento: string | null
          descricao: string | null
          dossier_id: string
          entidade_origem: string | null
          id: string
          localizacao: string | null
          storage_path: string | null
          tipo: string | null
          titulo: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          data_documento?: string | null
          descricao?: string | null
          dossier_id: string
          entidade_origem?: string | null
          id?: string
          localizacao?: string | null
          storage_path?: string | null
          tipo?: string | null
          titulo: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          data_documento?: string | null
          descricao?: string | null
          dossier_id?: string
          entidade_origem?: string | null
          id?: string
          localizacao?: string | null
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
      fkt_global_admins: {
        Row: {
          created_at: string
          created_by: string | null
          note: string | null
          user_id: string
        }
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
          content_type: string | null
          created_at: string
          file_name: string
          file_size: number
          id: string
          storage_path: string
          ticket_id: string
          uploaded_by: string
        }
        Insert: {
          content_type?: string | null
          created_at?: string
          file_name: string
          file_size: number
          id?: string
          storage_path: string
          ticket_id: string
          uploaded_by: string
        }
        Update: {
          content_type?: string | null
          created_at?: string
          file_name?: string
          file_size?: number
          id?: string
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
          updated_at: string
          updated_by: string | null
        }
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
          snapshot: Json
          status: string
          submitted_at: string | null
          submitted_by: string | null
          valid_from: string | null
          valid_until: string | null
          version_note: string | null
          version_number: number
        }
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
          snapshot?: Json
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
          snapshot?: Json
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
          dados_anteriores: Json
          dados_novos: Json | null
          id: string
          operacao: string
          processo_id: string
          workspace_id: string
        }
        Insert: {
          acto_id?: string | null
          actor_id?: string | null
          created_at?: string
          dados_anteriores: Json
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
          dados_anteriores?: Json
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
          factos_aplicacao: Json
          factos_questao: Json
          fontes_aplicacao: Json
          fontes_questao: Json
          id: string
          processo_id: string
          questao_id: string | null
          workspace_id: string
        }
        Insert: {
          aplicacao?: Json | null
          aplicacao_id?: string | null
          captured_at?: string
          captured_by?: string | null
          conclusao_id: string
          factos_aplicacao?: Json
          factos_questao?: Json
          fontes_aplicacao?: Json
          fontes_questao?: Json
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
          factos_aplicacao?: Json
          factos_questao?: Json
          fontes_aplicacao?: Json
          fontes_questao?: Json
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
      juridico_documentos: {
        Row: {
          categoria: string | null
          created_at: string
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
        Insert: {
          categoria?: string | null
          created_at?: string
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
          notas: string | null
          origem: string | null
          processo_id: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          data_facto?: string | null
          descricao: string
          estado?: string
          id?: string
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
          contacto: string | null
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
        Insert: {
          contacto?: string | null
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
          contacto?: string | null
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
          workspace_id: string
        }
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
          workspace_id?: string
        }
        Relationships: [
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
          service: string
          service_email: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          nonce: string
          provider?: string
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
          storage_path: string
          tamanho_bytes: number
          uploaded_by: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          documento_id: string
          id?: string
          mime_type: string
          nome_ficheiro: string
          notas?: string | null
          numero_versao: number
          obra_id: string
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
        Insert: {
          categoria?: string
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
          definicao_snapshot: Json
          estado: string
          formulario_id: string
          id: string
          obra_id: string
          ocorrencia_id: string | null
          respostas: Json
          updated_at: string
          updated_by: string
          versao_id: string
          visita_id: string
          workspace_id: string
        }
        Insert: {
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by: string
          definicao_snapshot: Json
          estado?: string
          formulario_id: string
          id?: string
          obra_id: string
          ocorrencia_id?: string | null
          respostas?: Json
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
          definicao_snapshot?: Json
          estado?: string
          formulario_id?: string
          id?: string
          obra_id?: string
          ocorrencia_id?: string | null
          respostas?: Json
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
          definicao: Json
          formulario_id: string
          id: string
          numero_versao: number
          workspace_id: string
        }
        Insert: {
          created_at?: string
          criado_por?: string
          definicao: Json
          formulario_id: string
          id?: string
          numero_versao: number
          workspace_id: string
        }
        Update: {
          created_at?: string
          criado_por?: string
          definicao?: Json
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
          storage_path: string
          visita_id: string | null
          workspace_id: string
        }
        Insert: {
          capturada_em?: string | null
          created_at?: string
          id?: string
          latitude?: number | null
          legenda?: string | null
          longitude?: number | null
          ocorrencia_id?: string | null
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
          dados_extraidos: Json
          documento_versao_id: string
          estado: string
          formato_origem: string
          id: string
          imported_at: string
          imported_by: string
          obra_id: string
          orcamento_id: string | null
          orcamento_versao_id: string | null
          relatorio_validacao: Json
          workspace_id: string
        }
        Insert: {
          confirmed_at?: string | null
          dados_extraidos?: Json
          documento_versao_id: string
          estado?: string
          formato_origem: string
          id?: string
          imported_at?: string
          imported_by?: string
          obra_id: string
          orcamento_id?: string | null
          orcamento_versao_id?: string | null
          relatorio_validacao?: Json
          workspace_id: string
        }
        Update: {
          confirmed_at?: string | null
          dados_extraidos?: Json
          documento_versao_id?: string
          estado?: string
          formato_origem?: string
          id?: string
          imported_at?: string
          imported_by?: string
          obra_id?: string
          orcamento_id?: string | null
          orcamento_versao_id?: string | null
          relatorio_validacao?: Json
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
        Insert: {
          base_tributavel?: number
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
      obras_recepcoes: {
        Row: {
          created_at: string
          created_by: string
          documentos_ids: string[]
          estado: string
          id: string
          notas: string | null
          obra_id: string
          pendencias: Json
          recebido_em: string | null
          recebido_por: string | null
          reservas: string | null
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string
          documentos_ids?: string[]
          estado?: string
          id?: string
          notas?: string | null
          obra_id: string
          pendencias?: Json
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
          pendencias?: Json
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
          snapshot: Json
          visita_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          emitido_em?: string
          emitido_por: string
          estado?: string
          id?: string
          numero_versao: number
          obra_id: string
          relatorio_anterior_id?: string | null
          snapshot: Json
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
          snapshot?: Json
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
      pilot_access_requests: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string
          privacy_consent: boolean
          privacy_consent_at: string
          role_company: string
          status: string
          works_count: number | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          name: string
          privacy_consent?: boolean
          privacy_consent_at?: string
          role_company: string
          status?: string
          works_count?: number | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string
          privacy_consent?: boolean
          privacy_consent_at?: string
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
      user_services: {
        Row: {
          connected: boolean
          connected_at: string | null
          created_at: string
          id: string
          metadata: Json
          service: string
          updated_at: string
          user_id: string
        }
        Insert: {
          connected?: boolean
          connected_at?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          service: string
          updated_at?: string
          user_id: string
        }
        Update: {
          connected?: boolean
          connected_at?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          service?: string
          updated_at?: string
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
          workspace_id: string
        }
        Insert: {
          active_module_slug?: string | null
          created_at?: string
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          active_module_slug?: string | null
          created_at?: string
          updated_at?: string
          user_id?: string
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
      workspace_members: {
        Row: {
          created_at: string
          id: string
          role: string
          updated_at: string
          user_id: string
          workspace_id: string
        }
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
      workspaces: {
        Row: {
          created_at: string
          id: string
          modulo: string
          name: string | null
          updated_at: string
          user_id: string
        }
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
      concluir_obras_formulario_resposta: {
        Args: { p_resposta_id: string }
        Returns: {
          completed_at: string | null
          completed_by: string | null
          created_at: string
          created_by: string
          definicao_snapshot: Json
          estado: string
          formulario_id: string
          id: string
          obra_id: string
          ocorrencia_id: string | null
          respostas: Json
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
          definicao_snapshot: Json
          estado: string
          formulario_id: string
          id: string
          obra_id: string
          ocorrencia_id: string | null
          respostas: Json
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
              snapshot: Json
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
              snapshot: Json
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
      emitir_relatorio_visita: {
        Args: { p_snapshot?: Json; p_visita_id: string }
        Returns: {
          created_at: string
          emitido_em: string
          emitido_por: string
          estado: string
          id: string
          numero_versao: number
          obra_id: string
          relatorio_anterior_id: string | null
          snapshot: Json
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
      get_disciplina_user_id: {
        Args: { _disciplina_id: string }
        Returns: string
      }
      get_issue_processo_user_id: {
        Args: { _issue_id: string }
        Returns: string
      }
      get_processo_user_id: { Args: { _processo_id: string }; Returns: string }
      inspect_approve_publish_haccp_version: {
        Args: { _version_id: string }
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
      inspect_submit_haccp_version: {
        Args: { _version_id: string }
        Returns: string
      }
      is_fkt_global_admin: { Args: never; Returns: boolean }
      publicar_obras_formulario: {
        Args: { p_formulario_id: string }
        Returns: {
          created_at: string
          criado_por: string
          definicao: Json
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
      select_workspace_module: {
        Args: { _module_slug: string; _workspace_id: string }
        Returns: undefined
      }
      sincronizar_alertas_obras_acoes: { Args: never; Returns: number }
      sincronizar_alertas_prazos_juridicos: { Args: never; Returns: number }
      transition_juridico_conclusao: {
        Args: { _conclusao_id: string; _notas?: string; _novo_estado: string }
        Returns: string
      }
      works_create_measurement: {
        Args: {
          p_data_medicao: string
          p_linhas: Json
          p_observacao: string
          p_obra_id: string
          p_orcamento_id: string
          p_periodo_fim: string
          p_periodo_inicio: string
          p_referencias: Json
          p_versao_contratual_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_create_execution: {
        Args: {
          p_data_execucao: string
          p_linhas: Json
          p_observacao: string
          p_obra_id: string
          p_orcamento_id: string
          p_periodo_fim: string
          p_periodo_inicio: string
          p_versao_contratual_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_decide_measurement: {
        Args: {
          p_decisao: string
          p_medicao_id: string
          p_observacao?: string
          p_obra_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_decide_execution: {
        Args: {
          p_decisao: string
          p_execucao_id: string
          p_observacao?: string
          p_obra_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      works_submit_measurement: {
        Args: { p_medicao_id: string; p_obra_id: string; p_workspace_id: string }
        Returns: string
      }
      works_submit_execution: {
        Args: { p_execucao_id: string; p_obra_id: string; p_workspace_id: string }
        Returns: string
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
      works_mark_budget_notification_read: {
        Args: { p_notification_id: string }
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
