export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      almacen_movimientos_semana: {
        Row: {
          created_at: string
          id: string
          insumo_id: string
          inv_inicial: number
          precio_unitario: number
          recibido: number
          semana_id: string
          updated_at: string
          utilizado: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          insumo_id: string
          inv_inicial?: number
          precio_unitario?: number
          recibido?: number
          semana_id: string
          updated_at?: string
          utilizado?: number
        }
        Update: {
          created_at?: string
          id?: string
          insumo_id?: string
          inv_inicial?: number
          precio_unitario?: number
          recibido?: number
          semana_id?: string
          updated_at?: string
          utilizado?: number
        }
        Relationships: [
          {
            foreignKeyName: "almacen_movimientos_semana_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "almacen_movimientos_semana_semana_id_fkey"
            columns: ["semana_id"]
            isOneToOne: false
            referencedRelation: "almacen_semanas"
            referencedColumns: ["id"]
          },
        ]
      }
      almacen_recepcion_partidas: {
        Row: {
          cantidad: number
          created_at: string
          id: string
          insumo_id: string
          precio_unitario: number
          recepcion_id: string
        }
        ComputedFields: never
        Insert: {
          cantidad: number
          created_at?: string
          id?: string
          insumo_id: string
          precio_unitario?: number
          recepcion_id: string
        }
        Update: {
          cantidad?: number
          created_at?: string
          id?: string
          insumo_id?: string
          precio_unitario?: number
          recepcion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "almacen_recepcion_partidas_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "almacen_recepcion_partidas_recepcion_id_fkey"
            columns: ["recepcion_id"]
            isOneToOne: false
            referencedRelation: "almacen_recepciones"
            referencedColumns: ["id"]
          },
        ]
      }
      almacen_recepciones: {
        Row: {
          company_id: string
          created_at: string
          evidencia_path: string | null
          fecha: string
          folio_remision: string | null
          id: string
          motivo_sin_remision: string | null
          notas: string | null
          obra_id: string
          oc_id: string
          recibido_por: string
          sin_remision: boolean
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          evidencia_path?: string | null
          fecha?: string
          folio_remision?: string | null
          id?: string
          motivo_sin_remision?: string | null
          notas?: string | null
          obra_id: string
          oc_id: string
          recibido_por: string
          sin_remision?: boolean
        }
        Update: {
          company_id?: string
          created_at?: string
          evidencia_path?: string | null
          fecha?: string
          folio_remision?: string | null
          id?: string
          motivo_sin_remision?: string | null
          notas?: string | null
          obra_id?: string
          oc_id?: string
          recibido_por?: string
          sin_remision?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "almacen_recepciones_oc_id_fkey"
            columns: ["oc_id"]
            isOneToOne: false
            referencedRelation: "ordenes_compra"
            referencedColumns: ["id"]
          },
        ]
      }
      almacen_semana_desbloqueo_solicitudes: {
        Row: {
          company_id: string
          created_at: string
          estatus: string
          id: string
          motivo: string
          obra_id: string
          respuesta: string | null
          resuelto_at: string | null
          resuelto_por: string | null
          semana_id: string
          solicitado_por: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          estatus?: string
          id?: string
          motivo: string
          obra_id: string
          respuesta?: string | null
          resuelto_at?: string | null
          resuelto_por?: string | null
          semana_id: string
          solicitado_por: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          estatus?: string
          id?: string
          motivo?: string
          obra_id?: string
          respuesta?: string | null
          resuelto_at?: string | null
          resuelto_por?: string | null
          semana_id?: string
          solicitado_por?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "almacen_semana_desbloqueo_solicitudes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "almacen_semana_desbloqueo_solicitudes_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "almacen_semana_desbloqueo_solicitudes_semana_id_fkey"
            columns: ["semana_id"]
            isOneToOne: false
            referencedRelation: "almacen_semanas"
            referencedColumns: ["id"]
          },
        ]
      }
      almacen_semanas: {
        Row: {
          cerrada_at: string | null
          cerrada_por: string | null
          company_id: string
          created_at: string
          estatus: Database["public"]["Enums"]["almacen_semana_estatus"]
          id: string
          obra_id: string
          semana_fin: string
          semana_inicio: string
        }
        ComputedFields: never
        Insert: {
          cerrada_at?: string | null
          cerrada_por?: string | null
          company_id: string
          created_at?: string
          estatus?: Database["public"]["Enums"]["almacen_semana_estatus"]
          id?: string
          obra_id: string
          semana_fin: string
          semana_inicio: string
        }
        Update: {
          cerrada_at?: string | null
          cerrada_por?: string | null
          company_id?: string
          created_at?: string
          estatus?: Database["public"]["Enums"]["almacen_semana_estatus"]
          id?: string
          obra_id?: string
          semana_fin?: string
          semana_inicio?: string
        }
        Relationships: []
      }
      asientos_contables: {
        Row: {
          asiento_id: string
          company_id: string
          concepto: string
          creado_por: string
          created_at: string
          cuenta_contable: string
          fecha: string
          id: string
          monto: number
          origen_id: string | null
          origen_tipo: string
          referencia: string | null
          tipo_movimiento: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asiento_id: string
          company_id: string
          concepto: string
          creado_por: string
          created_at?: string
          cuenta_contable: string
          fecha: string
          id?: string
          monto: number
          origen_id?: string | null
          origen_tipo: string
          referencia?: string | null
          tipo_movimiento: string
          updated_at?: string
        }
        Update: {
          asiento_id?: string
          company_id?: string
          concepto?: string
          creado_por?: string
          created_at?: string
          cuenta_contable?: string
          fecha?: string
          id?: string
          monto?: number
          origen_id?: string | null
          origen_tipo?: string
          referencia?: string | null
          tipo_movimiento?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "asientos_contables_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          actor_user_id: string | null
          company_id: string | null
          id: number
          new_data: Json | null
          occurred_at: string
          old_data: Json | null
          operation: string
          record_id: Json | null
          schema_name: string
          table_name: string
          transaction_id: number
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          company_id?: string | null
          id?: never
          new_data?: Json | null
          occurred_at?: string
          old_data?: Json | null
          operation: string
          record_id?: Json | null
          schema_name: string
          table_name: string
          transaction_id?: number
        }
        Update: {
          actor_user_id?: string | null
          company_id?: string | null
          id?: never
          new_data?: Json | null
          occurred_at?: string
          old_data?: Json | null
          operation?: string
          record_id?: Json | null
          schema_name?: string
          table_name?: string
          transaction_id?: number
        }
        Relationships: []
      }
      caja_chica_asignaciones: {
        Row: {
          activo: boolean
          asignado_por: string
          company_id: string
          created_at: string
          id: string
          monto_base: number
          notas: string | null
          obra_id: string
          residente_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          asignado_por: string
          company_id: string
          created_at?: string
          id?: string
          monto_base?: number
          notas?: string | null
          obra_id: string
          residente_id: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          asignado_por?: string
          company_id?: string
          created_at?: string
          id?: string
          monto_base?: number
          notas?: string | null
          obra_id?: string
          residente_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      caja_chica_fondos: {
        Row: {
          autorizado_at: string | null
          autorizado_por: string | null
          cancelado_at: string | null
          cancelado_por: string | null
          company_id: string
          created_at: string
          cxp_id: string | null
          entregado_at: string | null
          entregado_por: string | null
          estatus: Database["public"]["Enums"]["caja_chica_fondo_estatus"]
          id: string
          monto_entregado: number | null
          monto_solicitado: number
          motivo_rechazo: string | null
          notas: string | null
          obra_id: string
          rechazado_at: string | null
          rechazado_por: string | null
          residente_id: string
          solicitado_at: string
          solicitado_por: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          cancelado_at?: string | null
          cancelado_por?: string | null
          company_id: string
          created_at?: string
          cxp_id?: string | null
          entregado_at?: string | null
          entregado_por?: string | null
          estatus?: Database["public"]["Enums"]["caja_chica_fondo_estatus"]
          id?: string
          monto_entregado?: number | null
          monto_solicitado: number
          motivo_rechazo?: string | null
          notas?: string | null
          obra_id: string
          rechazado_at?: string | null
          rechazado_por?: string | null
          residente_id: string
          solicitado_at?: string
          solicitado_por: string
          updated_at?: string
        }
        Update: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          cancelado_at?: string | null
          cancelado_por?: string | null
          company_id?: string
          created_at?: string
          cxp_id?: string | null
          entregado_at?: string | null
          entregado_por?: string | null
          estatus?: Database["public"]["Enums"]["caja_chica_fondo_estatus"]
          id?: string
          monto_entregado?: number | null
          monto_solicitado?: number
          motivo_rechazo?: string | null
          notas?: string | null
          obra_id?: string
          rechazado_at?: string | null
          rechazado_por?: string | null
          residente_id?: string
          solicitado_at?: string
          solicitado_por?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "caja_chica_fondos_cxp_id_fkey"
            columns: ["cxp_id"]
            isOneToOne: false
            referencedRelation: "cuentas_por_pagar"
            referencedColumns: ["id"]
          },
        ]
      }
      caja_chica_gastos: {
        Row: {
          company_id: string
          comprobante_reclasificado_at: string | null
          comprobante_reclasificado_de: string | null
          comprobante_reclasificado_motivo: string | null
          comprobante_reclasificado_por: string | null
          concepto: string
          created_at: string
          descripcion: string | null
          estatus: Database["public"]["Enums"]["caja_chica_gasto_estatus"]
          evidencia_url: string | null
          fecha: string
          id: string
          monto: number
          motivo_rechazo: string | null
          obra_id: string
          reembolso_id: string | null
          residente_id: string
          revisado_at: string | null
          revisado_por: string | null
          tipo_comprobante: Database["public"]["Enums"]["caja_chica_gasto_tipo_comprobante"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          comprobante_reclasificado_at?: string | null
          comprobante_reclasificado_de?: string | null
          comprobante_reclasificado_motivo?: string | null
          comprobante_reclasificado_por?: string | null
          concepto: string
          created_at?: string
          descripcion?: string | null
          estatus?: Database["public"]["Enums"]["caja_chica_gasto_estatus"]
          evidencia_url?: string | null
          fecha: string
          id?: string
          monto: number
          motivo_rechazo?: string | null
          obra_id: string
          reembolso_id?: string | null
          residente_id: string
          revisado_at?: string | null
          revisado_por?: string | null
          tipo_comprobante?: Database["public"]["Enums"]["caja_chica_gasto_tipo_comprobante"]
          updated_at?: string
        }
        Update: {
          company_id?: string
          comprobante_reclasificado_at?: string | null
          comprobante_reclasificado_de?: string | null
          comprobante_reclasificado_motivo?: string | null
          comprobante_reclasificado_por?: string | null
          concepto?: string
          created_at?: string
          descripcion?: string | null
          estatus?: Database["public"]["Enums"]["caja_chica_gasto_estatus"]
          evidencia_url?: string | null
          fecha?: string
          id?: string
          monto?: number
          motivo_rechazo?: string | null
          obra_id?: string
          reembolso_id?: string | null
          residente_id?: string
          revisado_at?: string | null
          revisado_por?: string | null
          tipo_comprobante?: Database["public"]["Enums"]["caja_chica_gasto_tipo_comprobante"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "caja_chica_gastos_reembolso_id_fkey"
            columns: ["reembolso_id"]
            isOneToOne: false
            referencedRelation: "caja_chica_reembolsos"
            referencedColumns: ["id"]
          },
        ]
      }
      caja_chica_reembolsos: {
        Row: {
          company_id: string
          created_at: string
          enviado_admin_at: string | null
          enviado_admin_por: string | null
          estatus: Database["public"]["Enums"]["caja_chica_reembolso_estatus"]
          folio: string
          id: string
          monto_aprobado: number
          monto_reembolsado: number | null
          monto_solicitado: number
          motivo_rechazo: string | null
          obra_id: string
          rechazado_at: string | null
          rechazado_por: string | null
          repuesto_at: string | null
          repuesto_por: string | null
          residente_id: string
          revisado_at: string | null
          revisado_por: string | null
          semana_fin: string
          semana_inicio: string
          solicitado_at: string
          solicitado_por: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          enviado_admin_at?: string | null
          enviado_admin_por?: string | null
          estatus?: Database["public"]["Enums"]["caja_chica_reembolso_estatus"]
          folio: string
          id?: string
          monto_aprobado?: number
          monto_reembolsado?: number | null
          monto_solicitado?: number
          motivo_rechazo?: string | null
          obra_id: string
          rechazado_at?: string | null
          rechazado_por?: string | null
          repuesto_at?: string | null
          repuesto_por?: string | null
          residente_id: string
          revisado_at?: string | null
          revisado_por?: string | null
          semana_fin: string
          semana_inicio: string
          solicitado_at?: string
          solicitado_por: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          enviado_admin_at?: string | null
          enviado_admin_por?: string | null
          estatus?: Database["public"]["Enums"]["caja_chica_reembolso_estatus"]
          folio?: string
          id?: string
          monto_aprobado?: number
          monto_reembolsado?: number | null
          monto_solicitado?: number
          motivo_rechazo?: string | null
          obra_id?: string
          rechazado_at?: string | null
          rechazado_por?: string | null
          repuesto_at?: string | null
          repuesto_por?: string | null
          residente_id?: string
          revisado_at?: string | null
          revisado_por?: string | null
          semana_fin?: string
          semana_inicio?: string
          solicitado_at?: string
          solicitado_por?: string
          updated_at?: string
        }
        Relationships: []
      }
      clientes: {
        Row: {
          banco: string | null
          beneficiario: string | null
          calle: string | null
          clabe: string | null
          codigo_postal: string | null
          colonia: string | null
          company_id: string
          condiciones_pago: number | null
          constancia_fiscal_url: string | null
          constancia_fiscal_vencimiento: string | null
          contacto_nombre: string | null
          contacto_telefono: string | null
          correo: string | null
          creado_por: string | null
          created_at: string
          curp: string | null
          datos_contacto: NonNullable<Json>
          direccion_fiscal: string | null
          estado: string | null
          estatus_autorizacion: string
          id: string
          limite_credito: number | null
          municipio: string | null
          numero_exterior: string | null
          numero_interior: string | null
          opinion_sat_url: string | null
          opinion_sat_vencimiento: string | null
          razon_social: string
          regimen_fiscal: string | null
          rfc: string
          telefono: string | null
          tipo_persona: Database["public"]["Enums"]["tipo_persona"]
        }
        ComputedFields: never
        Insert: {
          banco?: string | null
          beneficiario?: string | null
          calle?: string | null
          clabe?: string | null
          codigo_postal?: string | null
          colonia?: string | null
          company_id: string
          condiciones_pago?: number | null
          constancia_fiscal_url?: string | null
          constancia_fiscal_vencimiento?: string | null
          contacto_nombre?: string | null
          contacto_telefono?: string | null
          correo?: string | null
          creado_por?: string | null
          created_at?: string
          curp?: string | null
          datos_contacto?: NonNullable<Json>
          direccion_fiscal?: string | null
          estado?: string | null
          estatus_autorizacion?: string
          id?: string
          limite_credito?: number | null
          municipio?: string | null
          numero_exterior?: string | null
          numero_interior?: string | null
          opinion_sat_url?: string | null
          opinion_sat_vencimiento?: string | null
          razon_social: string
          regimen_fiscal?: string | null
          rfc: string
          telefono?: string | null
          tipo_persona: Database["public"]["Enums"]["tipo_persona"]
        }
        Update: {
          banco?: string | null
          beneficiario?: string | null
          calle?: string | null
          clabe?: string | null
          codigo_postal?: string | null
          colonia?: string | null
          company_id?: string
          condiciones_pago?: number | null
          constancia_fiscal_url?: string | null
          constancia_fiscal_vencimiento?: string | null
          contacto_nombre?: string | null
          contacto_telefono?: string | null
          correo?: string | null
          creado_por?: string | null
          created_at?: string
          curp?: string | null
          datos_contacto?: NonNullable<Json>
          direccion_fiscal?: string | null
          estado?: string | null
          estatus_autorizacion?: string
          id?: string
          limite_credito?: number | null
          municipio?: string | null
          numero_exterior?: string | null
          numero_interior?: string | null
          opinion_sat_url?: string | null
          opinion_sat_vencimiento?: string | null
          razon_social?: string
          regimen_fiscal?: string | null
          rfc?: string
          telefono?: string | null
          tipo_persona?: Database["public"]["Enums"]["tipo_persona"]
        }
        Relationships: [
          {
            foreignKeyName: "clientes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          calle: string | null
          capital_social: number
          codigo_postal: string | null
          colonia: string | null
          created_at: string
          curp: string | null
          datos_facturacion: NonNullable<Json>
          director_user_id: string | null
          estado: string | null
          id: string
          logo_url: string | null
          moneda: string
          municipio: string | null
          nombre_completo: string | null
          numero_exterior: string | null
          numero_interior: string | null
          razon_social: string
          regimen_fiscal: string | null
          registro_imss: string | null
          registro_infonavit: string | null
          rfc: string
          tipo_persona: Database["public"]["Enums"]["tipo_persona"]
          updated_at: string
          zona_horaria: string
        }
        ComputedFields: never
        Insert: {
          calle?: string | null
          capital_social?: number
          codigo_postal?: string | null
          colonia?: string | null
          created_at?: string
          curp?: string | null
          datos_facturacion?: NonNullable<Json>
          director_user_id?: string | null
          estado?: string | null
          id?: string
          logo_url?: string | null
          moneda?: string
          municipio?: string | null
          nombre_completo?: string | null
          numero_exterior?: string | null
          numero_interior?: string | null
          razon_social: string
          regimen_fiscal?: string | null
          registro_imss?: string | null
          registro_infonavit?: string | null
          rfc: string
          tipo_persona: Database["public"]["Enums"]["tipo_persona"]
          updated_at?: string
          zona_horaria?: string
        }
        Update: {
          calle?: string | null
          capital_social?: number
          codigo_postal?: string | null
          colonia?: string | null
          created_at?: string
          curp?: string | null
          datos_facturacion?: NonNullable<Json>
          director_user_id?: string | null
          estado?: string | null
          id?: string
          logo_url?: string | null
          moneda?: string
          municipio?: string | null
          nombre_completo?: string | null
          numero_exterior?: string | null
          numero_interior?: string | null
          razon_social?: string
          regimen_fiscal?: string | null
          registro_imss?: string | null
          registro_infonavit?: string | null
          rfc?: string
          tipo_persona?: Database["public"]["Enums"]["tipo_persona"]
          updated_at?: string
          zona_horaria?: string
        }
        Relationships: []
      }
      company_documentos: {
        Row: {
          company_id: string
          created_at: string
          fecha_vencimiento: string | null
          id: string
          nombre_archivo: string
          tipo: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          fecha_vencimiento?: string | null
          id?: string
          nombre_archivo: string
          tipo: string
          updated_at?: string
          url: string
        }
        Update: {
          company_id?: string
          created_at?: string
          fecha_vencimiento?: string | null
          id?: string
          nombre_archivo?: string
          tipo?: string
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_documentos_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_roles: {
        Row: {
          base_role: Database["public"]["Enums"]["app_role"]
          company_id: string
          color: string
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          base_role: Database["public"]["Enums"]["app_role"]
          company_id: string
          color?: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          base_role?: Database["public"]["Enums"]["app_role"]
          company_id?: string
          color?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      cotizacion_paquete_insumos: {
        Row: {
          cantidad: number
          created_at: string
          id: string
          insumo_id: string
          paquete_id: string
          precio_unitario: number
          subtotal: number | null
        }
        ComputedFields: never
        Insert: {
          cantidad: number
          created_at?: string
          id?: string
          insumo_id: string
          paquete_id: string
          precio_unitario?: number
          subtotal?: never
        }
        Update: {
          cantidad?: number
          created_at?: string
          id?: string
          insumo_id?: string
          paquete_id?: string
          precio_unitario?: number
          subtotal?: never
        }
        Relationships: [
          {
            foreignKeyName: "cotizacion_paquete_insumos_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotizacion_paquete_insumos_paquete_id_fkey"
            columns: ["paquete_id"]
            isOneToOne: false
            referencedRelation: "cotizacion_paquetes"
            referencedColumns: ["id"]
          },
        ]
      }
      cotizacion_paquetes: {
        Row: {
          company_id: string
          created_at: string
          id: string
          numero: number
          proveedor_id: string | null
          requisicion_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          numero: number
          proveedor_id?: string | null
          requisicion_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          numero?: number
          proveedor_id?: string | null
          requisicion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cotizacion_paquetes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotizacion_paquetes_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "terceros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotizacion_paquetes_requisicion_id_fkey"
            columns: ["requisicion_id"]
            isOneToOne: false
            referencedRelation: "requisiciones"
            referencedColumns: ["id"]
          },
        ]
      }
      cotizacion_solicitud_insumos: {
        Row: {
          cantidad: number
          created_at: string
          disponible: boolean
          id: string
          insumo_id: string
          nota: string | null
          precio_unitario: number | null
          solicitud_id: string
          subtotal: number | null
        }
        ComputedFields: never
        Insert: {
          cantidad: number
          created_at?: string
          disponible?: boolean
          id?: string
          insumo_id: string
          nota?: string | null
          precio_unitario?: number | null
          solicitud_id: string
          subtotal?: never
        }
        Update: {
          cantidad?: number
          created_at?: string
          disponible?: boolean
          id?: string
          insumo_id?: string
          nota?: string | null
          precio_unitario?: number | null
          solicitud_id?: string
          subtotal?: never
        }
        Relationships: [
          {
            foreignKeyName: "cotizacion_solicitud_insumos_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotizacion_solicitud_insumos_solicitud_id_fkey"
            columns: ["solicitud_id"]
            isOneToOne: false
            referencedRelation: "cotizacion_solicitudes"
            referencedColumns: ["id"]
          },
        ]
      }
      cotizacion_solicitudes: {
        Row: {
          cargos: Json
          company_id: string
          creado_por: string
          created_at: string
          enviada_at: string | null
          estatus: Database["public"]["Enums"]["sc_estatus"]
          folio: string
          id: string
          notas: string | null
          pdf_nombre: string | null
          pdf_path: string | null
          proveedor_id: string
          recibida_at: string | null
          requisicion_id: string
        }
        ComputedFields: never
        Insert: {
          cargos?: Json
          company_id: string
          creado_por: string
          created_at?: string
          enviada_at?: string | null
          estatus?: Database["public"]["Enums"]["sc_estatus"]
          folio: string
          id?: string
          notas?: string | null
          pdf_nombre?: string | null
          pdf_path?: string | null
          proveedor_id: string
          recibida_at?: string | null
          requisicion_id: string
        }
        Update: {
          cargos?: Json
          company_id?: string
          creado_por?: string
          created_at?: string
          enviada_at?: string | null
          estatus?: Database["public"]["Enums"]["sc_estatus"]
          folio?: string
          id?: string
          notas?: string | null
          pdf_nombre?: string | null
          pdf_path?: string | null
          proveedor_id?: string
          recibida_at?: string | null
          requisicion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cotizacion_solicitudes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotizacion_solicitudes_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "terceros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotizacion_solicitudes_requisicion_id_fkey"
            columns: ["requisicion_id"]
            isOneToOne: false
            referencedRelation: "requisiciones"
            referencedColumns: ["id"]
          },
        ]
      }
      cuenta_movimientos: {
        Row: {
          company_id: string
          concepto: string | null
          creado_por: string | null
          created_at: string
          cuenta_id: string
          fecha: string
          id: string
          monto: number
          origen: string
          origen_id: string | null
          referencia: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          concepto?: string | null
          creado_por?: string | null
          created_at?: string
          cuenta_id: string
          fecha?: string
          id?: string
          monto: number
          origen: string
          origen_id?: string | null
          referencia?: string | null
          tipo: string
        }
        Update: {
          company_id?: string
          concepto?: string | null
          creado_por?: string | null
          created_at?: string
          cuenta_id?: string
          fecha?: string
          id?: string
          monto?: number
          origen?: string
          origen_id?: string | null
          referencia?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "cuenta_movimientos_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuenta_movimientos_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
        ]
      }
      cuentas: {
        Row: {
          activa: boolean
          banco: string | null
          clabe: string | null
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          moneda: string
          nombre: string
          notas: string | null
          numero_cuenta: string | null
          saldo_actual: number
          saldo_inicial: number
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          banco?: string | null
          clabe?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          moneda?: string
          nombre: string
          notas?: string | null
          numero_cuenta?: string | null
          saldo_actual?: number
          saldo_inicial?: number
          tipo: string
          updated_at?: string
        }
        Update: {
          activa?: boolean
          banco?: string | null
          clabe?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          moneda?: string
          nombre?: string
          notas?: string | null
          numero_cuenta?: string | null
          saldo_actual?: number
          saldo_inicial?: number
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cuentas_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      cuentas_por_pagar: {
        Row: {
          beneficiario_id: string
          beneficiario_nombre: string
          beneficiario_tipo: Database["public"]["Enums"]["cxp_beneficiario_tipo"]
          cancelacion_motivo: string | null
          cancelado_at: string | null
          cancelado_por: string | null
          company_id: string
          concepto: string
          creado_por: string
          created_at: string
          estatus: Database["public"]["Enums"]["cxp_estatus"]
          fecha_emision: string
          fecha_vencimiento: string | null
          folio: string
          id: string
          monto_pagado: number
          monto_total: number
          obra_id: string | null
          origen_id: string | null
          origen_tipo: string
          saldo: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          beneficiario_id: string
          beneficiario_nombre: string
          beneficiario_tipo: Database["public"]["Enums"]["cxp_beneficiario_tipo"]
          cancelacion_motivo?: string | null
          cancelado_at?: string | null
          cancelado_por?: string | null
          company_id: string
          concepto: string
          creado_por: string
          created_at?: string
          estatus?: Database["public"]["Enums"]["cxp_estatus"]
          fecha_emision?: string
          fecha_vencimiento?: string | null
          folio: string
          id?: string
          monto_pagado?: number
          monto_total: number
          obra_id?: string | null
          origen_id?: string | null
          origen_tipo: string
          saldo?: never
          updated_at?: string
        }
        Update: {
          beneficiario_id?: string
          beneficiario_nombre?: string
          beneficiario_tipo?: Database["public"]["Enums"]["cxp_beneficiario_tipo"]
          cancelacion_motivo?: string | null
          cancelado_at?: string | null
          cancelado_por?: string | null
          company_id?: string
          concepto?: string
          creado_por?: string
          created_at?: string
          estatus?: Database["public"]["Enums"]["cxp_estatus"]
          fecha_emision?: string
          fecha_vencimiento?: string | null
          folio?: string
          id?: string
          monto_pagado?: number
          monto_total?: number
          obra_id?: string | null
          origen_id?: string | null
          origen_tipo?: string
          saldo?: never
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cuentas_por_pagar_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuentas_por_pagar_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      factura_complemento_documentos: {
        Row: {
          company_id: string
          complemento_id: string
          factura_uuid: string
          id: string
          importe_pagado: number
          parcialidad: number | null
          saldo_insoluto: number | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          complemento_id: string
          factura_uuid: string
          id?: string
          importe_pagado: number
          parcialidad?: number | null
          saldo_insoluto?: number | null
        }
        Update: {
          company_id?: string
          complemento_id?: string
          factura_uuid?: string
          id?: string
          importe_pagado?: number
          parcialidad?: number | null
          saldo_insoluto?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "factura_complemento_documentos_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "factura_complemento_documentos_complemento_id_fkey"
            columns: ["complemento_id"]
            isOneToOne: false
            referencedRelation: "factura_complementos"
            referencedColumns: ["id"]
          },
        ]
      }
      factura_complementos: {
        Row: {
          company_id: string
          creado_por: string
          created_at: string
          fecha_pago: string
          id: string
          nombre_emisor: string | null
          pdf_nombre: string | null
          pdf_path: string | null
          rfc_emisor: string
          serie_folio: string | null
          uuid_fiscal: string
          xml_nombre: string
          xml_path: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          creado_por: string
          created_at?: string
          fecha_pago: string
          id?: string
          nombre_emisor?: string | null
          pdf_nombre?: string | null
          pdf_path?: string | null
          rfc_emisor: string
          serie_folio?: string | null
          uuid_fiscal: string
          xml_nombre: string
          xml_path: string
        }
        Update: {
          company_id?: string
          creado_por?: string
          created_at?: string
          fecha_pago?: string
          id?: string
          nombre_emisor?: string | null
          pdf_nombre?: string | null
          pdf_path?: string | null
          rfc_emisor?: string
          serie_folio?: string | null
          uuid_fiscal?: string
          xml_nombre?: string
          xml_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "factura_complementos_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      factura_conceptos: {
        Row: {
          cantidad: number
          company_id: string
          descripcion: string
          factura_id: string
          id: string
          importe: number
          insumo_id: string | null
          orden: number
          unidad: string | null
          valor_unitario: number
        }
        ComputedFields: never
        Insert: {
          cantidad: number
          company_id: string
          descripcion: string
          factura_id: string
          id?: string
          importe: number
          insumo_id?: string | null
          orden: number
          unidad?: string | null
          valor_unitario: number
        }
        Update: {
          cantidad?: number
          company_id?: string
          descripcion?: string
          factura_id?: string
          id?: string
          importe?: number
          insumo_id?: string | null
          orden?: number
          unidad?: string | null
          valor_unitario?: number
        }
        Relationships: [
          {
            foreignKeyName: "factura_conceptos_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "factura_conceptos_factura_id_fkey"
            columns: ["factura_id"]
            isOneToOne: false
            referencedRelation: "pago_facturas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "factura_conceptos_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
        ]
      }
      gastos_oficina: {
        Row: {
          aprobado_at: string | null
          aprobado_por: string | null
          beneficiario_trabajador_id: string | null
          company_id: string
          concepto: string
          created_at: string
          cxp_id: string | null
          estatus: Database["public"]["Enums"]["gasto_oficina_estatus"]
          evidencia_url: string | null
          fecha_gasto: string
          fecha_requerida_pago: string | null
          folio: string
          id: string
          monto: number
          motivo_rechazo: string | null
          notas: string | null
          periodo_fin: string | null
          periodo_inicio: string | null
          proveedor_id: string | null
          solicitado_por: string
          tipo: Database["public"]["Enums"]["gasto_oficina_tipo"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aprobado_at?: string | null
          aprobado_por?: string | null
          beneficiario_trabajador_id?: string | null
          company_id: string
          concepto: string
          created_at?: string
          cxp_id?: string | null
          estatus?: Database["public"]["Enums"]["gasto_oficina_estatus"]
          evidencia_url?: string | null
          fecha_gasto?: string
          fecha_requerida_pago?: string | null
          folio: string
          id?: string
          monto: number
          motivo_rechazo?: string | null
          notas?: string | null
          periodo_fin?: string | null
          periodo_inicio?: string | null
          proveedor_id?: string | null
          solicitado_por: string
          tipo: Database["public"]["Enums"]["gasto_oficina_tipo"]
          updated_at?: string
        }
        Update: {
          aprobado_at?: string | null
          aprobado_por?: string | null
          beneficiario_trabajador_id?: string | null
          company_id?: string
          concepto?: string
          created_at?: string
          cxp_id?: string | null
          estatus?: Database["public"]["Enums"]["gasto_oficina_estatus"]
          evidencia_url?: string | null
          fecha_gasto?: string
          fecha_requerida_pago?: string | null
          folio?: string
          id?: string
          monto?: number
          motivo_rechazo?: string | null
          notas?: string | null
          periodo_fin?: string | null
          periodo_inicio?: string | null
          proveedor_id?: string | null
          solicitado_por?: string
          tipo?: Database["public"]["Enums"]["gasto_oficina_tipo"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gastos_oficina_beneficiario_trabajador_id_fkey"
            columns: ["beneficiario_trabajador_id"]
            isOneToOne: false
            referencedRelation: "trabajadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gastos_oficina_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gastos_oficina_cxp_id_fkey"
            columns: ["cxp_id"]
            isOneToOne: false
            referencedRelation: "cuentas_por_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gastos_oficina_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "terceros"
            referencedColumns: ["id"]
          },
        ]
      }
      insumo_categorias: {
        Row: {
          autorizado_at: string | null
          autorizado_por: string | null
          company_id: string
          created_at: string
          estatus: string
          id: string
          nombre: string
          prefijo: string
          solicitado_por: string | null
        }
        ComputedFields: never
        Insert: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          company_id: string
          created_at?: string
          estatus?: string
          id?: string
          nombre: string
          prefijo: string
          solicitado_por?: string | null
        }
        Update: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          company_id?: string
          created_at?: string
          estatus?: string
          id?: string
          nombre?: string
          prefijo?: string
          solicitado_por?: string | null
        }
        Relationships: []
      }
      insumo_unidades: {
        Row: {
          autorizado_at: string | null
          autorizado_por: string | null
          codigo: string
          company_id: string
          created_at: string
          estatus: string
          id: string
          nombre: string | null
          solicitado_por: string | null
        }
        ComputedFields: never
        Insert: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          codigo: string
          company_id: string
          created_at?: string
          estatus?: string
          id?: string
          nombre?: string | null
          solicitado_por?: string | null
        }
        Update: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          codigo?: string
          company_id?: string
          created_at?: string
          estatus?: string
          id?: string
          nombre?: string | null
          solicitado_por?: string | null
        }
        Relationships: []
      }
      insumos: {
        Row: {
          autorizado_at: string | null
          autorizado_por: string | null
          categoria_id: string | null
          codigo: string | null
          company_id: string
          created_at: string
          disponible_renta: boolean
          estatus: Database["public"]["Enums"]["insumo_estatus"]
          id: string
          nombre: string
          solicitado_por: string | null
          unidad: string
        }
        ComputedFields: never
        Insert: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          categoria_id?: string | null
          codigo?: string | null
          company_id: string
          created_at?: string
          disponible_renta?: boolean
          estatus?: Database["public"]["Enums"]["insumo_estatus"]
          id?: string
          nombre: string
          solicitado_por?: string | null
          unidad: string
        }
        Update: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          categoria_id?: string | null
          codigo?: string | null
          company_id?: string
          created_at?: string
          disponible_renta?: boolean
          estatus?: Database["public"]["Enums"]["insumo_estatus"]
          id?: string
          nombre?: string
          solicitado_por?: string | null
          unidad?: string
        }
        Relationships: [
          {
            foreignKeyName: "insumos_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "insumo_categorias"
            referencedColumns: ["id"]
          },
        ]
      }
      insumos_historial_precios: {
        Row: {
          cantidad: number | null
          created_at: string
          fecha: string
          id: string
          insumo_id: string
          obra_id: string | null
          precio_unitario: number
          proveedor: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad?: number | null
          created_at?: string
          fecha?: string
          id?: string
          insumo_id: string
          obra_id?: string | null
          precio_unitario: number
          proveedor?: string | null
        }
        Update: {
          cantidad?: number | null
          created_at?: string
          fecha?: string
          id?: string
          insumo_id?: string
          obra_id?: string | null
          precio_unitario?: number
          proveedor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "insumos_historial_precios_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
        ]
      }
      nomina_pagos_cheque: {
        Row: {
          company_id: string
          created_at: string
          cuenta_id: string
          folio_cheque: string
          id: string
          monto: number
          pago_id: string | null
          pago_semana_id: string
          trabajador_id: string | null
          trabajador_nombre: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          cuenta_id: string
          folio_cheque: string
          id?: string
          monto: number
          pago_id?: string | null
          pago_semana_id: string
          trabajador_id?: string | null
          trabajador_nombre: string
        }
        Update: {
          company_id?: string
          created_at?: string
          cuenta_id?: string
          folio_cheque?: string
          id?: string
          monto?: number
          pago_id?: string | null
          pago_semana_id?: string
          trabajador_id?: string | null
          trabajador_nombre?: string
        }
        Relationships: [
          {
            foreignKeyName: "nomina_pagos_cheque_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nomina_pagos_cheque_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nomina_pagos_cheque_pago_semana_id_fkey"
            columns: ["pago_semana_id"]
            isOneToOne: false
            referencedRelation: "nomina_pagos_semana"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nomina_pagos_cheque_trabajador_id_fkey"
            columns: ["trabajador_id"]
            isOneToOne: false
            referencedRelation: "trabajadores"
            referencedColumns: ["id"]
          },
        ]
      }
      nomina_pagos_semana: {
        Row: {
          company_id: string
          creado_por: string
          created_at: string
          fecha_pago: string
          id: string
          notas: string | null
          semana_fin: string
          semana_inicio: string
          total_cheques: number
          total_nomina: number
          total_vales: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          creado_por: string
          created_at?: string
          fecha_pago: string
          id?: string
          notas?: string | null
          semana_fin: string
          semana_inicio: string
          total_cheques?: number
          total_nomina: number
          total_vales?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          creado_por?: string
          created_at?: string
          fecha_pago?: string
          id?: string
          notas?: string | null
          semana_fin?: string
          semana_inicio?: string
          total_cheques?: number
          total_nomina?: number
          total_vales?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nomina_pagos_semana_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      nomina_pagos_vale: {
        Row: {
          company_id: string
          created_at: string
          cuenta_id: string
          id: string
          monto: number
          nomina_id: string | null
          obra_id: string
          obra_nombre: string
          pago_id: string | null
          pago_semana_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          cuenta_id: string
          id?: string
          monto: number
          nomina_id?: string | null
          obra_id: string
          obra_nombre: string
          pago_id?: string | null
          pago_semana_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          cuenta_id?: string
          id?: string
          monto?: number
          nomina_id?: string | null
          obra_id?: string
          obra_nombre?: string
          pago_id?: string | null
          pago_semana_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nomina_pagos_vale_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nomina_pagos_vale_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nomina_pagos_vale_nomina_id_fkey"
            columns: ["nomina_id"]
            isOneToOne: false
            referencedRelation: "obra_nominas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nomina_pagos_vale_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nomina_pagos_vale_pago_semana_id_fkey"
            columns: ["pago_semana_id"]
            isOneToOne: false
            referencedRelation: "nomina_pagos_semana"
            referencedColumns: ["id"]
          },
        ]
      }
      notificacion_preferencias: {
        Row: {
          company_id: string
          created_at: string
          habilitado: boolean
          role: Database["public"]["Enums"]["app_role"]
          tipo: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          habilitado?: boolean
          role: Database["public"]["Enums"]["app_role"]
          tipo: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          habilitado?: boolean
          role?: Database["public"]["Enums"]["app_role"]
          tipo?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notificacion_preferencias_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      notificaciones: {
        Row: {
          company_id: string
          created_at: string
          id: string
          leida_at: string | null
          link: string | null
          mensaje: string
          obra_id: string | null
          oc_id: string | null
          requisicion_id: string | null
          tipo: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          leida_at?: string | null
          link?: string | null
          mensaje: string
          obra_id?: string | null
          oc_id?: string | null
          requisicion_id?: string | null
          tipo: string
          titulo: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          leida_at?: string | null
          link?: string | null
          mensaje?: string
          obra_id?: string | null
          oc_id?: string | null
          requisicion_id?: string | null
          tipo?: string
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      obra_comisiones: {
        Row: {
          base_calculo: string
          created_at: string
          id: string
          obra_id: string
          porcentaje: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          base_calculo?: string
          created_at?: string
          id?: string
          obra_id: string
          porcentaje?: number
          user_id: string
        }
        Update: {
          base_calculo?: string
          created_at?: string
          id?: string
          obra_id?: string
          porcentaje?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_comisiones_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_destajo_anticipos: {
        Row: {
          company_id: string
          creado_por: string
          created_at: string
          destajo_id: string
          fecha: string
          folio: string | null
          id: string
          metodo_pago: string | null
          monto: number
          pagado: boolean
          pagado_at: string | null
          pagado_por: string | null
          referencia: string | null
          solicitado_at: string | null
          solicitado_por: string | null
          solicitud_notas: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          creado_por: string
          created_at?: string
          destajo_id: string
          fecha?: string
          folio?: string | null
          id?: string
          metodo_pago?: string | null
          monto?: number
          pagado?: boolean
          pagado_at?: string | null
          pagado_por?: string | null
          referencia?: string | null
          solicitado_at?: string | null
          solicitado_por?: string | null
          solicitud_notas?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          creado_por?: string
          created_at?: string
          destajo_id?: string
          fecha?: string
          folio?: string | null
          id?: string
          metodo_pago?: string | null
          monto?: number
          pagado?: boolean
          pagado_at?: string | null
          pagado_por?: string | null
          referencia?: string | null
          solicitado_at?: string | null
          solicitado_por?: string | null
          solicitud_notas?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_destajo_anticipos_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_destajo_anticipos_destajo_id_fkey"
            columns: ["destajo_id"]
            isOneToOne: true
            referencedRelation: "obra_destajos"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_destajo_estimacion_renglones: {
        Row: {
          cantidad_ejecutada: number
          cantidad_vigente: number
          concepto: string
          created_at: string
          estimacion_id: string
          id: string
          importe_ejecutado: number
          pu_vigente: number
          renglon_clave: string
          unidad: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad_ejecutada?: number
          cantidad_vigente?: number
          concepto: string
          created_at?: string
          estimacion_id: string
          id?: string
          importe_ejecutado?: number
          pu_vigente?: number
          renglon_clave: string
          unidad?: string | null
        }
        Update: {
          cantidad_ejecutada?: number
          cantidad_vigente?: number
          concepto?: string
          created_at?: string
          estimacion_id?: string
          id?: string
          importe_ejecutado?: number
          pu_vigente?: number
          renglon_clave?: string
          unidad?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "obra_destajo_estimacion_renglones_estimacion_id_fkey"
            columns: ["estimacion_id"]
            isOneToOne: false
            referencedRelation: "obra_destajo_estimaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_destajo_estimaciones: {
        Row: {
          amortizacion_anticipo: number
          autorizada_at: string | null
          autorizada_por: string | null
          cerrada_at: string | null
          cerrada_por: string | null
          company_id: string
          creado_por: string
          created_at: string
          cxp_id: string | null
          destajo_id: string
          estatus: Database["public"]["Enums"]["destajo_estimacion_estatus"]
          id: string
          liberacion_fondo: number
          monto_neto: number
          monto_total: number
          numero: number
          rechazada_at: string | null
          rechazada_por: string | null
          rechazo_motivo: string | null
          retencion_fondo: number
          semana_fin: string
          semana_inicio: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amortizacion_anticipo?: number
          autorizada_at?: string | null
          autorizada_por?: string | null
          cerrada_at?: string | null
          cerrada_por?: string | null
          company_id: string
          creado_por: string
          created_at?: string
          cxp_id?: string | null
          destajo_id: string
          estatus?: Database["public"]["Enums"]["destajo_estimacion_estatus"]
          id?: string
          liberacion_fondo?: number
          monto_neto?: number
          monto_total?: number
          numero?: number
          rechazada_at?: string | null
          rechazada_por?: string | null
          rechazo_motivo?: string | null
          retencion_fondo?: number
          semana_fin: string
          semana_inicio: string
          updated_at?: string
        }
        Update: {
          amortizacion_anticipo?: number
          autorizada_at?: string | null
          autorizada_por?: string | null
          cerrada_at?: string | null
          cerrada_por?: string | null
          company_id?: string
          creado_por?: string
          created_at?: string
          cxp_id?: string | null
          destajo_id?: string
          estatus?: Database["public"]["Enums"]["destajo_estimacion_estatus"]
          id?: string
          liberacion_fondo?: number
          monto_neto?: number
          monto_total?: number
          numero?: number
          rechazada_at?: string | null
          rechazada_por?: string | null
          rechazo_motivo?: string | null
          retencion_fondo?: number
          semana_fin?: string
          semana_inicio?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_destajo_estimaciones_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_destajo_estimaciones_cxp_id_fkey"
            columns: ["cxp_id"]
            isOneToOne: false
            referencedRelation: "cuentas_por_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_destajo_estimaciones_destajo_id_fkey"
            columns: ["destajo_id"]
            isOneToOne: false
            referencedRelation: "obra_destajos"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_destajo_presupuestos: {
        Row: {
          autorizado_at: string | null
          autorizado_por: string | null
          creado_por: string
          created_at: string
          descripcion: string | null
          destajo_id: string
          enviado_at: string | null
          enviado_por: string | null
          estatus: Database["public"]["Enums"]["destajo_doc_estatus"]
          id: string
          monto_total: number
          nombre: string
          numero: number
          rechazado_at: string | null
          rechazado_por: string | null
          rechazo_motivo: string | null
          tipo: Database["public"]["Enums"]["destajo_presupuesto_tipo"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          creado_por: string
          created_at?: string
          descripcion?: string | null
          destajo_id: string
          enviado_at?: string | null
          enviado_por?: string | null
          estatus?: Database["public"]["Enums"]["destajo_doc_estatus"]
          id?: string
          monto_total?: number
          nombre: string
          numero?: number
          rechazado_at?: string | null
          rechazado_por?: string | null
          rechazo_motivo?: string | null
          tipo: Database["public"]["Enums"]["destajo_presupuesto_tipo"]
          updated_at?: string
        }
        Update: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          creado_por?: string
          created_at?: string
          descripcion?: string | null
          destajo_id?: string
          enviado_at?: string | null
          enviado_por?: string | null
          estatus?: Database["public"]["Enums"]["destajo_doc_estatus"]
          id?: string
          monto_total?: number
          nombre?: string
          numero?: number
          rechazado_at?: string | null
          rechazado_por?: string | null
          rechazo_motivo?: string | null
          tipo?: Database["public"]["Enums"]["destajo_presupuesto_tipo"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_destajo_presupuestos_destajo_id_fkey"
            columns: ["destajo_id"]
            isOneToOne: false
            referencedRelation: "obra_destajos"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_destajo_renglones: {
        Row: {
          cantidad: number | null
          clave: string
          concepto: string
          created_at: string
          es_grupo: boolean
          id: string
          importe: number
          importe_delta: number
          nivel: number
          orden: number
          parent_clave: string | null
          precio_unitario: number | null
          presupuesto_destajo_id: string
          tipo_movimiento: Database["public"]["Enums"]["presupuesto_movimiento"]
          unidad: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad?: number | null
          clave: string
          concepto: string
          created_at?: string
          es_grupo?: boolean
          id?: string
          importe?: number
          importe_delta?: number
          nivel: number
          orden?: number
          parent_clave?: string | null
          precio_unitario?: number | null
          presupuesto_destajo_id: string
          tipo_movimiento?: Database["public"]["Enums"]["presupuesto_movimiento"]
          unidad?: string | null
        }
        Update: {
          cantidad?: number | null
          clave?: string
          concepto?: string
          created_at?: string
          es_grupo?: boolean
          id?: string
          importe?: number
          importe_delta?: number
          nivel?: number
          orden?: number
          parent_clave?: string | null
          precio_unitario?: number | null
          presupuesto_destajo_id?: string
          tipo_movimiento?: Database["public"]["Enums"]["presupuesto_movimiento"]
          unidad?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "obra_destajo_renglones_presupuesto_destajo_id_fkey"
            columns: ["presupuesto_destajo_id"]
            isOneToOne: false
            referencedRelation: "obra_destajo_presupuestos"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_destajo_trabajadores: {
        Row: {
          asignado_at: string
          asignado_por: string
          desasignado_at: string | null
          desasignado_por: string | null
          destajo_id: string
          id: string
          trabajador_id: string
        }
        ComputedFields: never
        Insert: {
          asignado_at?: string
          asignado_por: string
          desasignado_at?: string | null
          desasignado_por?: string | null
          destajo_id: string
          id?: string
          trabajador_id: string
        }
        Update: {
          asignado_at?: string
          asignado_por?: string
          desasignado_at?: string | null
          desasignado_por?: string | null
          destajo_id?: string
          id?: string
          trabajador_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_destajo_trabajadores_destajo_id_fkey"
            columns: ["destajo_id"]
            isOneToOne: false
            referencedRelation: "obra_destajos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_destajo_trabajadores_trabajador_id_fkey"
            columns: ["trabajador_id"]
            isOneToOne: false
            referencedRelation: "trabajadores"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_destajos: {
        Row: {
          anticipo_monto: number
          anticipo_pct: number
          company_id: string
          creado_por: string
          created_at: string
          descripcion: string | null
          destajista_id: string
          estatus: Database["public"]["Enums"]["destajo_doc_estatus"]
          fondo_garantia_pct: number
          id: string
          monto_total: number
          nombre: string
          numero: number
          obra_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anticipo_monto?: number
          anticipo_pct?: number
          company_id: string
          creado_por: string
          created_at?: string
          descripcion?: string | null
          destajista_id: string
          estatus?: Database["public"]["Enums"]["destajo_doc_estatus"]
          fondo_garantia_pct?: number
          id?: string
          monto_total?: number
          nombre: string
          numero?: number
          obra_id: string
          updated_at?: string
        }
        Update: {
          anticipo_monto?: number
          anticipo_pct?: number
          company_id?: string
          creado_por?: string
          created_at?: string
          descripcion?: string | null
          destajista_id?: string
          estatus?: Database["public"]["Enums"]["destajo_doc_estatus"]
          fondo_garantia_pct?: number
          id?: string
          monto_total?: number
          nombre?: string
          numero?: number
          obra_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_destajos_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_destajos_destajista_id_fkey"
            columns: ["destajista_id"]
            isOneToOne: false
            referencedRelation: "trabajadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_destajos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_estimacion_renglones: {
        Row: {
          cantidad_ejecutada: number
          cantidad_vigente: number
          concepto: string
          created_at: string
          estimacion_id: string
          id: string
          importe_ejecutado: number
          pu_vigente: number
          renglon_clave: string
          unidad: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad_ejecutada?: number
          cantidad_vigente?: number
          concepto: string
          created_at?: string
          estimacion_id: string
          id?: string
          importe_ejecutado?: number
          pu_vigente?: number
          renglon_clave: string
          unidad?: string | null
        }
        Update: {
          cantidad_ejecutada?: number
          cantidad_vigente?: number
          concepto?: string
          created_at?: string
          estimacion_id?: string
          id?: string
          importe_ejecutado?: number
          pu_vigente?: number
          renglon_clave?: string
          unidad?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "obra_estimacion_renglones_estimacion_id_fkey"
            columns: ["estimacion_id"]
            isOneToOne: false
            referencedRelation: "obra_estimaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_estimaciones: {
        Row: {
          cerrada_at: string | null
          cerrada_por: string | null
          company_id: string
          creado_por: string
          created_at: string
          estatus: Database["public"]["Enums"]["estimacion_estatus"]
          id: string
          monto_total: number
          numero: number
          obra_id: string
          semana_fin: string
          semana_inicio: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cerrada_at?: string | null
          cerrada_por?: string | null
          company_id: string
          creado_por: string
          created_at?: string
          estatus?: Database["public"]["Enums"]["estimacion_estatus"]
          id?: string
          monto_total?: number
          numero?: number
          obra_id: string
          semana_fin: string
          semana_inicio: string
          updated_at?: string
        }
        Update: {
          cerrada_at?: string | null
          cerrada_por?: string | null
          company_id?: string
          creado_por?: string
          created_at?: string
          estatus?: Database["public"]["Enums"]["estimacion_estatus"]
          id?: string
          monto_total?: number
          numero?: number
          obra_id?: string
          semana_fin?: string
          semana_inicio?: string
          updated_at?: string
        }
        Relationships: []
      }
      obra_gasto_directo_partidas: {
        Row: {
          cantidad: number
          created_at: string
          gasto_id: string
          id: string
          insumo_id: string
          precio_unitario: number
        }
        ComputedFields: never
        Insert: {
          cantidad: number
          created_at?: string
          gasto_id: string
          id?: string
          insumo_id: string
          precio_unitario?: number
        }
        Update: {
          cantidad?: number
          created_at?: string
          gasto_id?: string
          id?: string
          insumo_id?: string
          precio_unitario?: number
        }
        Relationships: [
          {
            foreignKeyName: "obra_gasto_directo_partidas_gasto_id_fkey"
            columns: ["gasto_id"]
            isOneToOne: false
            referencedRelation: "obra_gastos_directos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_gasto_directo_partidas_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_gastos_directos: {
        Row: {
          autorizado_at: string | null
          autorizado_por: string | null
          company_id: string
          comprobante_path: string | null
          concepto: string
          creado_por: string
          created_at: string
          cxp_id: string | null
          estatus: Database["public"]["Enums"]["gasto_obra_estatus"]
          fecha: string
          folio: string
          id: string
          monto_total: number
          motivo_rechazo: string | null
          notas: string | null
          obra_id: string
          proveedor_id: string | null
          recepcion_id: string | null
          solicitado_at: string | null
          solicitado_por: string | null
          tipo: Database["public"]["Enums"]["gasto_obra_tipo"]
          tipo_comprobante: Database["public"]["Enums"]["gasto_obra_comprobante"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          company_id: string
          comprobante_path?: string | null
          concepto: string
          creado_por: string
          created_at?: string
          cxp_id?: string | null
          estatus?: Database["public"]["Enums"]["gasto_obra_estatus"]
          fecha?: string
          folio: string
          id?: string
          monto_total?: number
          motivo_rechazo?: string | null
          notas?: string | null
          obra_id: string
          proveedor_id?: string | null
          recepcion_id?: string | null
          solicitado_at?: string | null
          solicitado_por?: string | null
          tipo?: Database["public"]["Enums"]["gasto_obra_tipo"]
          tipo_comprobante?: Database["public"]["Enums"]["gasto_obra_comprobante"]
          updated_at?: string
        }
        Update: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          company_id?: string
          comprobante_path?: string | null
          concepto?: string
          creado_por?: string
          created_at?: string
          cxp_id?: string | null
          estatus?: Database["public"]["Enums"]["gasto_obra_estatus"]
          fecha?: string
          folio?: string
          id?: string
          monto_total?: number
          motivo_rechazo?: string | null
          notas?: string | null
          obra_id?: string
          proveedor_id?: string | null
          recepcion_id?: string | null
          solicitado_at?: string | null
          solicitado_por?: string | null
          tipo?: Database["public"]["Enums"]["gasto_obra_tipo"]
          tipo_comprobante?: Database["public"]["Enums"]["gasto_obra_comprobante"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_gastos_directos_cxp_id_fkey"
            columns: ["cxp_id"]
            isOneToOne: false
            referencedRelation: "cuentas_por_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_gastos_directos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_gastos_directos_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "terceros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_gastos_directos_recepcion_id_fkey"
            columns: ["recepcion_id"]
            isOneToOne: false
            referencedRelation: "almacen_recepciones"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_nomina_asistencias: {
        Row: {
          ajustado_at: string | null
          ajustado_por: string | null
          ajuste_motivo: string | null
          created_at: string
          fecha: string
          horas_extras: number
          horas_extras_original: number | null
          id: string
          jornada: number
          jornada_original: number | null
          nota_extras: string | null
          renglon_id: string
        }
        ComputedFields: never
        Insert: {
          ajustado_at?: string | null
          ajustado_por?: string | null
          ajuste_motivo?: string | null
          created_at?: string
          fecha: string
          horas_extras?: number
          horas_extras_original?: number | null
          id?: string
          jornada?: number
          jornada_original?: number | null
          nota_extras?: string | null
          renglon_id: string
        }
        Update: {
          ajustado_at?: string | null
          ajustado_por?: string | null
          ajuste_motivo?: string | null
          created_at?: string
          fecha?: string
          horas_extras?: number
          horas_extras_original?: number | null
          id?: string
          jornada?: number
          jornada_original?: number | null
          nota_extras?: string | null
          renglon_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_nomina_asistencias_renglon_id_fkey"
            columns: ["renglon_id"]
            isOneToOne: false
            referencedRelation: "obra_nomina_renglones"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_nomina_renglones: {
        Row: {
          created_at: string
          dias_trabajados: number
          horas_extras_total: number
          id: string
          importe_extras: number
          importe_jornadas: number
          importe_total: number
          multiplicador_extras: number
          nomina_id: string
          sueldo_diario_snapshot: number
          trabajador_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dias_trabajados?: number
          horas_extras_total?: number
          id?: string
          importe_extras?: number
          importe_jornadas?: number
          importe_total?: number
          multiplicador_extras?: number
          nomina_id: string
          sueldo_diario_snapshot?: number
          trabajador_id: string
        }
        Update: {
          created_at?: string
          dias_trabajados?: number
          horas_extras_total?: number
          id?: string
          importe_extras?: number
          importe_jornadas?: number
          importe_total?: number
          multiplicador_extras?: number
          nomina_id?: string
          sueldo_diario_snapshot?: number
          trabajador_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_nomina_renglones_nomina_id_fkey"
            columns: ["nomina_id"]
            isOneToOne: false
            referencedRelation: "obra_nominas"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_nominas: {
        Row: {
          cerrada_at: string | null
          cerrada_por: string | null
          company_id: string
          creado_por: string
          created_at: string
          estatus: Database["public"]["Enums"]["nomina_estatus"]
          id: string
          monto_total: number
          numero: number
          obra_id: string
          semana_fin: string
          semana_inicio: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cerrada_at?: string | null
          cerrada_por?: string | null
          company_id: string
          creado_por: string
          created_at?: string
          estatus?: Database["public"]["Enums"]["nomina_estatus"]
          id?: string
          monto_total?: number
          numero?: number
          obra_id: string
          semana_fin: string
          semana_inicio: string
          updated_at?: string
        }
        Update: {
          cerrada_at?: string | null
          cerrada_por?: string | null
          company_id?: string
          creado_por?: string
          created_at?: string
          estatus?: Database["public"]["Enums"]["nomina_estatus"]
          id?: string
          monto_total?: number
          numero?: number
          obra_id?: string
          semana_fin?: string
          semana_inicio?: string
          updated_at?: string
        }
        Relationships: []
      }
      obra_presupuesto_renglones: {
        Row: {
          cantidad: number | null
          clave: string
          concepto: string
          created_at: string
          es_grupo: boolean
          id: string
          importe: number
          importe_delta: number
          nivel: number
          orden: number
          parent_clave: string | null
          precio_unitario: number | null
          presupuesto_id: string
          tipo_movimiento: Database["public"]["Enums"]["presupuesto_movimiento"]
          unidad: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad?: number | null
          clave: string
          concepto: string
          created_at?: string
          es_grupo?: boolean
          id?: string
          importe?: number
          importe_delta?: number
          nivel: number
          orden?: number
          parent_clave?: string | null
          precio_unitario?: number | null
          presupuesto_id: string
          tipo_movimiento?: Database["public"]["Enums"]["presupuesto_movimiento"]
          unidad?: string | null
        }
        Update: {
          cantidad?: number | null
          clave?: string
          concepto?: string
          created_at?: string
          es_grupo?: boolean
          id?: string
          importe?: number
          importe_delta?: number
          nivel?: number
          orden?: number
          parent_clave?: string | null
          precio_unitario?: number | null
          presupuesto_id?: string
          tipo_movimiento?: Database["public"]["Enums"]["presupuesto_movimiento"]
          unidad?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "obra_presupuesto_renglones_presupuesto_id_fkey"
            columns: ["presupuesto_id"]
            isOneToOne: false
            referencedRelation: "obra_presupuestos"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_presupuestos: {
        Row: {
          autorizado_at: string | null
          autorizado_por: string | null
          company_id: string
          created_at: string
          created_by: string
          descripcion: string | null
          enviado_at: string | null
          enviado_por: string | null
          estatus: Database["public"]["Enums"]["presupuesto_estatus"]
          id: string
          monto_total: number
          nombre: string
          numero: number
          obra_id: string
          rechazado_at: string | null
          rechazado_por: string | null
          rechazo_motivo: string | null
          tipo: Database["public"]["Enums"]["presupuesto_tipo"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          company_id: string
          created_at?: string
          created_by: string
          descripcion?: string | null
          enviado_at?: string | null
          enviado_por?: string | null
          estatus?: Database["public"]["Enums"]["presupuesto_estatus"]
          id?: string
          monto_total?: number
          nombre: string
          numero?: number
          obra_id: string
          rechazado_at?: string | null
          rechazado_por?: string | null
          rechazo_motivo?: string | null
          tipo: Database["public"]["Enums"]["presupuesto_tipo"]
          updated_at?: string
        }
        Update: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          company_id?: string
          created_at?: string
          created_by?: string
          descripcion?: string | null
          enviado_at?: string | null
          enviado_por?: string | null
          estatus?: Database["public"]["Enums"]["presupuesto_estatus"]
          id?: string
          monto_total?: number
          nombre?: string
          numero?: number
          obra_id?: string
          rechazado_at?: string | null
          rechazado_por?: string | null
          rechazo_motivo?: string | null
          tipo?: Database["public"]["Enums"]["presupuesto_tipo"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_presupuestos_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_presupuestos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_renta_eventos: {
        Row: {
          creado_por: string
          created_at: string
          descripcion: string
          evidencia_url: string | null
          fecha_fin: string | null
          fecha_inicio: string
          id: string
          renta_id: string
          tipo: Database["public"]["Enums"]["renta_evento_tipo"]
        }
        ComputedFields: never
        Insert: {
          creado_por: string
          created_at?: string
          descripcion: string
          evidencia_url?: string | null
          fecha_fin?: string | null
          fecha_inicio: string
          id?: string
          renta_id: string
          tipo: Database["public"]["Enums"]["renta_evento_tipo"]
        }
        Update: {
          creado_por?: string
          created_at?: string
          descripcion?: string
          evidencia_url?: string | null
          fecha_fin?: string | null
          fecha_inicio?: string
          id?: string
          renta_id?: string
          tipo?: Database["public"]["Enums"]["renta_evento_tipo"]
        }
        Relationships: [
          {
            foreignKeyName: "obra_renta_eventos_renta_id_fkey"
            columns: ["renta_id"]
            isOneToOne: false
            referencedRelation: "obra_rentas"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_renta_pagos: {
        Row: {
          creado_por: string
          created_at: string
          cxp_id: string | null
          dias_vencimiento: number
          estatus: string
          fecha_vencimiento: string | null
          id: string
          monto: number
          notas: string | null
          pagado_at: string | null
          periodo_fin: string
          periodo_inicio: string
          referencia: string | null
          renta_id: string
        }
        ComputedFields: never
        Insert: {
          creado_por: string
          created_at?: string
          cxp_id?: string | null
          dias_vencimiento?: number
          estatus?: string
          fecha_vencimiento?: string | null
          id?: string
          monto?: number
          notas?: string | null
          pagado_at?: string | null
          periodo_fin: string
          periodo_inicio: string
          referencia?: string | null
          renta_id: string
        }
        Update: {
          creado_por?: string
          created_at?: string
          cxp_id?: string | null
          dias_vencimiento?: number
          estatus?: string
          fecha_vencimiento?: string | null
          id?: string
          monto?: number
          notas?: string | null
          pagado_at?: string | null
          periodo_fin?: string
          periodo_inicio?: string
          referencia?: string | null
          renta_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_renta_pagos_cxp_id_fkey"
            columns: ["cxp_id"]
            isOneToOne: false
            referencedRelation: "cuentas_por_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_renta_pagos_renta_id_fkey"
            columns: ["renta_id"]
            isOneToOne: false
            referencedRelation: "obra_rentas"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_renta_renovaciones: {
        Row: {
          autorizado_at: string | null
          autorizado_por: string | null
          created_at: string
          estatus: Database["public"]["Enums"]["renta_renovacion_estatus"]
          fecha_fin_anterior: string
          fecha_fin_nueva: string
          id: string
          motivo: string | null
          numero: number
          rechazado_at: string | null
          rechazado_por: string | null
          rechazo_motivo: string | null
          renta_id: string
          solicitado_por: string
          tarifa_nueva: number | null
        }
        ComputedFields: never
        Insert: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          created_at?: string
          estatus?: Database["public"]["Enums"]["renta_renovacion_estatus"]
          fecha_fin_anterior: string
          fecha_fin_nueva: string
          id?: string
          motivo?: string | null
          numero?: number
          rechazado_at?: string | null
          rechazado_por?: string | null
          rechazo_motivo?: string | null
          renta_id: string
          solicitado_por: string
          tarifa_nueva?: number | null
        }
        Update: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          created_at?: string
          estatus?: Database["public"]["Enums"]["renta_renovacion_estatus"]
          fecha_fin_anterior?: string
          fecha_fin_nueva?: string
          id?: string
          motivo?: string | null
          numero?: number
          rechazado_at?: string | null
          rechazado_por?: string | null
          rechazo_motivo?: string | null
          renta_id?: string
          solicitado_por?: string
          tarifa_nueva?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "obra_renta_renovaciones_renta_id_fkey"
            columns: ["renta_id"]
            isOneToOne: false
            referencedRelation: "obra_rentas"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_rentas: {
        Row: {
          autorizado_at: string | null
          autorizado_por: string | null
          cantidad: number
          company_id: string
          condiciones: string | null
          cotizado_at: string | null
          cotizado_por: string | null
          creado_por: string
          created_at: string
          deposito: number
          descripcion: string | null
          dias_aviso_vencimiento: number
          equipo: string
          estatus: Database["public"]["Enums"]["renta_estatus"]
          fecha_devolucion_real: string | null
          fecha_estimada_inicio: string | null
          fecha_fin_programada: string | null
          fecha_llegada_real: string | null
          id: string
          insumo_id: string | null
          numero: number
          obra_id: string
          periodicidad: Database["public"]["Enums"]["renta_periodicidad"] | null
          periodos_estimados: number | null
          proveedor_id: string | null
          rechazado_at: string | null
          rechazado_por: string | null
          rechazo_motivo: string | null
          tarifa_unitaria: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          cantidad?: number
          company_id: string
          condiciones?: string | null
          cotizado_at?: string | null
          cotizado_por?: string | null
          creado_por: string
          created_at?: string
          deposito?: number
          descripcion?: string | null
          dias_aviso_vencimiento?: number
          equipo: string
          estatus?: Database["public"]["Enums"]["renta_estatus"]
          fecha_devolucion_real?: string | null
          fecha_estimada_inicio?: string | null
          fecha_fin_programada?: string | null
          fecha_llegada_real?: string | null
          id?: string
          insumo_id?: string | null
          numero?: number
          obra_id: string
          periodicidad?:
            Database["public"]["Enums"]["renta_periodicidad"] | null
          periodos_estimados?: number | null
          proveedor_id?: string | null
          rechazado_at?: string | null
          rechazado_por?: string | null
          rechazo_motivo?: string | null
          tarifa_unitaria?: number
          updated_at?: string
        }
        Update: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          cantidad?: number
          company_id?: string
          condiciones?: string | null
          cotizado_at?: string | null
          cotizado_por?: string | null
          creado_por?: string
          created_at?: string
          deposito?: number
          descripcion?: string | null
          dias_aviso_vencimiento?: number
          equipo?: string
          estatus?: Database["public"]["Enums"]["renta_estatus"]
          fecha_devolucion_real?: string | null
          fecha_estimada_inicio?: string | null
          fecha_fin_programada?: string | null
          fecha_llegada_real?: string | null
          id?: string
          insumo_id?: string | null
          numero?: number
          obra_id?: string
          periodicidad?:
            Database["public"]["Enums"]["renta_periodicidad"] | null
          periodos_estimados?: number | null
          proveedor_id?: string | null
          rechazado_at?: string | null
          rechazado_por?: string | null
          rechazo_motivo?: string | null
          tarifa_unitaria?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_rentas_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_rentas_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_rentas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_rentas_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "terceros"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_role_permissions: {
        Row: {
          action_key: string
          allowed: boolean
          company_id: string
          id: string
          obra_id: string
          role: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          action_key: string
          allowed: boolean
          company_id: string
          id?: string
          obra_id: string
          role: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          action_key?: string
          allowed?: boolean
          company_id?: string
          id?: string
          obra_id?: string
          role?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "obra_role_permissions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_role_permissions_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_subcontrato_anticipos: {
        Row: {
          company_id: string
          creado_por: string
          created_at: string
          fecha: string
          folio: string | null
          id: string
          metodo_pago: string | null
          monto: number
          pagado: boolean
          pagado_at: string | null
          pagado_por: string | null
          referencia: string | null
          solicitado_at: string | null
          solicitado_por: string | null
          solicitud_notas: string | null
          subcontrato_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          creado_por: string
          created_at?: string
          fecha?: string
          folio?: string | null
          id?: string
          metodo_pago?: string | null
          monto?: number
          pagado?: boolean
          pagado_at?: string | null
          pagado_por?: string | null
          referencia?: string | null
          solicitado_at?: string | null
          solicitado_por?: string | null
          solicitud_notas?: string | null
          subcontrato_id: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          creado_por?: string
          created_at?: string
          fecha?: string
          folio?: string | null
          id?: string
          metodo_pago?: string | null
          monto?: number
          pagado?: boolean
          pagado_at?: string | null
          pagado_por?: string | null
          referencia?: string | null
          solicitado_at?: string | null
          solicitado_por?: string | null
          solicitud_notas?: string | null
          subcontrato_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_subcontrato_anticipos_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_subcontrato_anticipos_subcontrato_id_fkey"
            columns: ["subcontrato_id"]
            isOneToOne: true
            referencedRelation: "obra_subcontratos"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_subcontrato_estimacion_renglones: {
        Row: {
          cantidad_ejecutada: number
          cantidad_vigente: number
          concepto: string
          created_at: string
          estimacion_id: string
          id: string
          importe_ejecutado: number
          pu_vigente: number
          renglon_clave: string
          unidad: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad_ejecutada?: number
          cantidad_vigente?: number
          concepto: string
          created_at?: string
          estimacion_id: string
          id?: string
          importe_ejecutado?: number
          pu_vigente?: number
          renglon_clave: string
          unidad?: string | null
        }
        Update: {
          cantidad_ejecutada?: number
          cantidad_vigente?: number
          concepto?: string
          created_at?: string
          estimacion_id?: string
          id?: string
          importe_ejecutado?: number
          pu_vigente?: number
          renglon_clave?: string
          unidad?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "obra_subcontrato_estimacion_renglones_estimacion_fkey"
            columns: ["estimacion_id"]
            isOneToOne: false
            referencedRelation: "obra_subcontrato_estimaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_subcontrato_estimaciones: {
        Row: {
          amortizacion_anticipo: number
          autorizada_at: string | null
          autorizada_por: string | null
          cerrada_at: string | null
          cerrada_por: string | null
          company_id: string
          creado_por: string
          created_at: string
          cxp_id: string | null
          estatus: Database["public"]["Enums"]["destajo_estimacion_estatus"]
          id: string
          liberacion_fondo: number
          monto_neto: number
          monto_total: number
          numero: number
          rechazada_at: string | null
          rechazada_por: string | null
          rechazo_motivo: string | null
          retencion_fondo: number
          semana_fin: string
          semana_inicio: string
          subcontrato_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amortizacion_anticipo?: number
          autorizada_at?: string | null
          autorizada_por?: string | null
          cerrada_at?: string | null
          cerrada_por?: string | null
          company_id: string
          creado_por: string
          created_at?: string
          cxp_id?: string | null
          estatus?: Database["public"]["Enums"]["destajo_estimacion_estatus"]
          id?: string
          liberacion_fondo?: number
          monto_neto?: number
          monto_total?: number
          numero?: number
          rechazada_at?: string | null
          rechazada_por?: string | null
          rechazo_motivo?: string | null
          retencion_fondo?: number
          semana_fin: string
          semana_inicio: string
          subcontrato_id: string
          updated_at?: string
        }
        Update: {
          amortizacion_anticipo?: number
          autorizada_at?: string | null
          autorizada_por?: string | null
          cerrada_at?: string | null
          cerrada_por?: string | null
          company_id?: string
          creado_por?: string
          created_at?: string
          cxp_id?: string | null
          estatus?: Database["public"]["Enums"]["destajo_estimacion_estatus"]
          id?: string
          liberacion_fondo?: number
          monto_neto?: number
          monto_total?: number
          numero?: number
          rechazada_at?: string | null
          rechazada_por?: string | null
          rechazo_motivo?: string | null
          retencion_fondo?: number
          semana_fin?: string
          semana_inicio?: string
          subcontrato_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_subcontrato_estimaciones_cxp_id_fkey"
            columns: ["cxp_id"]
            isOneToOne: false
            referencedRelation: "cuentas_por_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_subcontrato_estimaciones_subcontrato_id_fkey"
            columns: ["subcontrato_id"]
            isOneToOne: false
            referencedRelation: "obra_subcontratos"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_subcontrato_presupuestos: {
        Row: {
          autorizado_at: string | null
          autorizado_por: string | null
          creado_por: string
          created_at: string
          descripcion: string | null
          enviado_at: string | null
          enviado_por: string | null
          estatus: Database["public"]["Enums"]["destajo_doc_estatus"]
          id: string
          monto_total: number
          nombre: string
          numero: number
          rechazado_at: string | null
          rechazado_por: string | null
          rechazo_motivo: string | null
          subcontrato_id: string
          tipo: Database["public"]["Enums"]["destajo_presupuesto_tipo"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          creado_por: string
          created_at?: string
          descripcion?: string | null
          enviado_at?: string | null
          enviado_por?: string | null
          estatus?: Database["public"]["Enums"]["destajo_doc_estatus"]
          id?: string
          monto_total?: number
          nombre: string
          numero?: number
          rechazado_at?: string | null
          rechazado_por?: string | null
          rechazo_motivo?: string | null
          subcontrato_id: string
          tipo: Database["public"]["Enums"]["destajo_presupuesto_tipo"]
          updated_at?: string
        }
        Update: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          creado_por?: string
          created_at?: string
          descripcion?: string | null
          enviado_at?: string | null
          enviado_por?: string | null
          estatus?: Database["public"]["Enums"]["destajo_doc_estatus"]
          id?: string
          monto_total?: number
          nombre?: string
          numero?: number
          rechazado_at?: string | null
          rechazado_por?: string | null
          rechazo_motivo?: string | null
          subcontrato_id?: string
          tipo?: Database["public"]["Enums"]["destajo_presupuesto_tipo"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_subcontrato_presupuestos_subcontrato_id_fkey"
            columns: ["subcontrato_id"]
            isOneToOne: false
            referencedRelation: "obra_subcontratos"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_subcontrato_renglones: {
        Row: {
          cantidad: number | null
          clave: string
          concepto: string
          created_at: string
          es_grupo: boolean
          id: string
          importe: number
          importe_delta: number
          nivel: number
          orden: number
          parent_clave: string | null
          precio_unitario: number | null
          presupuesto_subcontrato_id: string
          tipo_movimiento: Database["public"]["Enums"]["presupuesto_movimiento"]
          unidad: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad?: number | null
          clave: string
          concepto: string
          created_at?: string
          es_grupo?: boolean
          id?: string
          importe?: number
          importe_delta?: number
          nivel: number
          orden?: number
          parent_clave?: string | null
          precio_unitario?: number | null
          presupuesto_subcontrato_id: string
          tipo_movimiento?: Database["public"]["Enums"]["presupuesto_movimiento"]
          unidad?: string | null
        }
        Update: {
          cantidad?: number | null
          clave?: string
          concepto?: string
          created_at?: string
          es_grupo?: boolean
          id?: string
          importe?: number
          importe_delta?: number
          nivel?: number
          orden?: number
          parent_clave?: string | null
          precio_unitario?: number | null
          presupuesto_subcontrato_id?: string
          tipo_movimiento?: Database["public"]["Enums"]["presupuesto_movimiento"]
          unidad?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "obra_subcontrato_renglones_presupuesto_fkey"
            columns: ["presupuesto_subcontrato_id"]
            isOneToOne: false
            referencedRelation: "obra_subcontrato_presupuestos"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_subcontratos: {
        Row: {
          anticipo_monto: number
          anticipo_pct: number
          company_id: string
          contratista_id: string
          creado_por: string
          created_at: string
          descripcion: string | null
          estatus: Database["public"]["Enums"]["destajo_doc_estatus"]
          fondo_garantia_pct: number
          id: string
          monto_total: number
          nombre: string
          numero: number
          obra_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anticipo_monto?: number
          anticipo_pct?: number
          company_id: string
          contratista_id: string
          creado_por: string
          created_at?: string
          descripcion?: string | null
          estatus?: Database["public"]["Enums"]["destajo_doc_estatus"]
          fondo_garantia_pct?: number
          id?: string
          monto_total?: number
          nombre: string
          numero?: number
          obra_id: string
          updated_at?: string
        }
        Update: {
          anticipo_monto?: number
          anticipo_pct?: number
          company_id?: string
          contratista_id?: string
          creado_por?: string
          created_at?: string
          descripcion?: string | null
          estatus?: Database["public"]["Enums"]["destajo_doc_estatus"]
          fondo_garantia_pct?: number
          id?: string
          monto_total?: number
          nombre?: string
          numero?: number
          obra_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_subcontratos_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_subcontratos_contratista_id_fkey"
            columns: ["contratista_id"]
            isOneToOne: false
            referencedRelation: "terceros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_subcontratos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      tarea_historial: {
        Row: {
          accion: string
          actor_id: string
          actor_nombre: string
          fecha: string
          foto: string | null
          id: string
          nota: string | null
          tarea_id: string
          tiene_foto: boolean | null
        }
        ComputedFields: never
        Insert: {
          accion: string
          actor_id: string
          actor_nombre: string
          fecha?: string
          foto?: string | null
          id?: string
          nota?: string | null
          tarea_id: string
          tiene_foto?: never
        }
        Update: {
          accion?: string
          actor_id?: string
          actor_nombre?: string
          fecha?: string
          foto?: string | null
          id?: string
          nota?: string | null
          tarea_id?: string
          tiene_foto?: never
        }
        Relationships: [
          {
            foreignKeyName: "tarea_historial_tarea_id_fkey"
            columns: ["tarea_id"]
            isOneToOne: false
            referencedRelation: "obra_tareas"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_tarea_adjuntos: {
        Row: {
          company_id: string
          creado_por: string
          created_at: string
          id: string
          nombre: string
          path: string
          tamano: number
          tarea_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          creado_por?: string
          created_at?: string
          id?: string
          nombre: string
          path: string
          tamano: number
          tarea_id: string
        }
        Update: {
          company_id?: string
          creado_por?: string
          created_at?: string
          id?: string
          nombre?: string
          path?: string
          tamano?: number
          tarea_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_tarea_adjuntos_tarea_id_fkey"
            columns: ["tarea_id"]
            isOneToOne: false
            referencedRelation: "obra_tareas"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_tarea_comentarios: {
        Row: {
          autor_id: string
          autor_nombre: string
          comentario: string
          company_id: string
          created_at: string
          id: string
          tarea_id: string
        }
        ComputedFields: never
        Insert: {
          autor_id: string
          autor_nombre: string
          comentario: string
          company_id: string
          created_at?: string
          id?: string
          tarea_id: string
        }
        Update: {
          autor_id?: string
          autor_nombre?: string
          comentario?: string
          company_id?: string
          created_at?: string
          id?: string
          tarea_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_tarea_comentarios_tarea_id_fkey"
            columns: ["tarea_id"]
            isOneToOne: false
            referencedRelation: "obra_tareas"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_tareas: {
        Row: {
          prioridad: Database["public"]["Enums"]["tarea_prioridad"] | null
          asignado_a: string
          company_id: string
          completada_at: string | null
          creado_por: string
          created_at: string
          descripcion: string | null
          estatus: string
          fecha_limite: string | null
          id: string
          obra_id: string
          padre_id: string | null
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          prioridad?: Database["public"]["Enums"]["tarea_prioridad"] | null
          asignado_a: string
          company_id: string
          completada_at?: string | null
          creado_por: string
          created_at?: string
          descripcion?: string | null
          estatus?: string
          fecha_limite?: string | null
          id?: string
          obra_id: string
          padre_id?: string | null
          titulo: string
          updated_at?: string
        }
        Update: {
          prioridad?: Database["public"]["Enums"]["tarea_prioridad"] | null
          asignado_a?: string
          company_id?: string
          completada_at?: string | null
          creado_por?: string
          created_at?: string
          descripcion?: string | null
          estatus?: string
          fecha_limite?: string | null
          id?: string
          obra_id?: string
          padre_id?: string | null
          titulo?: string
          updated_at?: string
        }
        Relationships: []
      }
      obra_team: {
        Row: {
          created_at: string
          id: string
          obra_id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          obra_id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          obra_id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_team_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      obras: {
        Row: {
          cliente_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          fecha_inicio: string | null
          fecha_terminacion: string | null
          id: string
          monto_contratado: number | null
          nombre: string
          numero_contrato: string | null
          presupuesto_url: string | null
          ubicacion: string | null
          unidad_negocio_id: string | null
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          fecha_inicio?: string | null
          fecha_terminacion?: string | null
          id?: string
          monto_contratado?: number | null
          nombre: string
          numero_contrato?: string | null
          presupuesto_url?: string | null
          ubicacion?: string | null
          unidad_negocio_id?: string | null
        }
        Update: {
          cliente_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          fecha_inicio?: string | null
          fecha_terminacion?: string | null
          id?: string
          monto_contratado?: number | null
          nombre?: string
          numero_contrato?: string | null
          presupuesto_url?: string | null
          ubicacion?: string | null
          unidad_negocio_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "obras_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obras_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obras_unidad_negocio_id_fkey"
            columns: ["unidad_negocio_id"]
            isOneToOne: false
            referencedRelation: "unidades_negocio"
            referencedColumns: ["id"]
          },
        ]
      }
      ordenes_compra: {
        Row: {
          autorizada_at: string | null
          autorizada_por: string | null
          cargos: Json
          company_id: string
          creado_por: string
          created_at: string
          enviada_proveedor_at: string | null
          enviada_proveedor_por: string | null
          enviada_supervisor_at: string | null
          estado_pago: string
          estatus: Database["public"]["Enums"]["oc_estatus"]
          folio: string
          id: string
          iva: number
          monto_pagado: number
          notas_supervisor: string | null
          obra_id: string
          pagada_at: string | null
          paquete_id: string
          proveedor_id: string
          rechazada_at: string | null
          rechazada_por: string | null
          requisicion_id: string
          total: number
        }
        ComputedFields: never
        Insert: {
          autorizada_at?: string | null
          autorizada_por?: string | null
          cargos?: Json
          company_id: string
          creado_por: string
          created_at?: string
          enviada_proveedor_at?: string | null
          enviada_proveedor_por?: string | null
          enviada_supervisor_at?: string | null
          estado_pago?: string
          estatus?: Database["public"]["Enums"]["oc_estatus"]
          folio: string
          id?: string
          iva?: number
          monto_pagado?: number
          notas_supervisor?: string | null
          obra_id: string
          pagada_at?: string | null
          paquete_id: string
          proveedor_id: string
          rechazada_at?: string | null
          rechazada_por?: string | null
          requisicion_id: string
          total?: number
        }
        Update: {
          autorizada_at?: string | null
          autorizada_por?: string | null
          cargos?: Json
          company_id?: string
          creado_por?: string
          created_at?: string
          enviada_proveedor_at?: string | null
          enviada_proveedor_por?: string | null
          enviada_supervisor_at?: string | null
          estado_pago?: string
          estatus?: Database["public"]["Enums"]["oc_estatus"]
          folio?: string
          id?: string
          iva?: number
          monto_pagado?: number
          notas_supervisor?: string | null
          obra_id?: string
          pagada_at?: string | null
          paquete_id?: string
          proveedor_id?: string
          rechazada_at?: string | null
          rechazada_por?: string | null
          requisicion_id?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "ordenes_compra_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ordenes_compra_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ordenes_compra_paquete_id_fkey"
            columns: ["paquete_id"]
            isOneToOne: false
            referencedRelation: "cotizacion_paquetes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ordenes_compra_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "terceros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ordenes_compra_requisicion_id_fkey"
            columns: ["requisicion_id"]
            isOneToOne: false
            referencedRelation: "requisiciones"
            referencedColumns: ["id"]
          },
        ]
      }
      pago_facturas: {
        Row: {
          company_id: string
          creado_por: string
          created_at: string
          id: string
          metodo_pago: string | null
          moneda: string
          nombre_emisor: string | null
          oc_id: string | null
          pago_id: string | null
          pdf_nombre: string
          pdf_path: string
          rfc_emisor: string
          serie_folio: string | null
          subtotal: number | null
          total: number
          uuid_fiscal: string
          xml_nombre: string
          xml_path: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          creado_por: string
          created_at?: string
          id?: string
          metodo_pago?: string | null
          moneda?: string
          nombre_emisor?: string | null
          oc_id?: string | null
          pago_id?: string | null
          pdf_nombre: string
          pdf_path: string
          rfc_emisor: string
          serie_folio?: string | null
          subtotal?: number | null
          total: number
          uuid_fiscal: string
          xml_nombre: string
          xml_path: string
        }
        Update: {
          company_id?: string
          creado_por?: string
          created_at?: string
          id?: string
          metodo_pago?: string | null
          moneda?: string
          nombre_emisor?: string | null
          oc_id?: string | null
          pago_id?: string | null
          pdf_nombre?: string
          pdf_path?: string
          rfc_emisor?: string
          serie_folio?: string | null
          subtotal?: number | null
          total?: number
          uuid_fiscal?: string
          xml_nombre?: string
          xml_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "pago_facturas_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pago_facturas_oc_id_fkey"
            columns: ["oc_id"]
            isOneToOne: false
            referencedRelation: "ordenes_compra"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pago_facturas_pago_id_fkey"
            columns: ["pago_id"]
            isOneToOne: false
            referencedRelation: "pagos"
            referencedColumns: ["id"]
          },
        ]
      }
      pagos: {
        Row: {
          cancelado_at: string | null
          cancelado_por: string | null
          company_id: string
          concepto: string | null
          creado_por: string | null
          created_at: string
          cuenta_id: string
          cuenta_movimiento_id: string | null
          cxp_id: string | null
          factura_estatus: string | null
          factura_recordada_at: string | null
          fecha: string
          id: string
          metodo: string
          monto: number
          notas: string | null
          origen_id: string
          origen_tipo: string
          referencia: string | null
        }
        ComputedFields: never
        Insert: {
          cancelado_at?: string | null
          cancelado_por?: string | null
          company_id: string
          concepto?: string | null
          creado_por?: string | null
          created_at?: string
          cuenta_id: string
          cuenta_movimiento_id?: string | null
          cxp_id?: string | null
          factura_estatus?: string | null
          factura_recordada_at?: string | null
          fecha?: string
          id?: string
          metodo: string
          monto: number
          notas?: string | null
          origen_id: string
          origen_tipo: string
          referencia?: string | null
        }
        Update: {
          cancelado_at?: string | null
          cancelado_por?: string | null
          company_id?: string
          concepto?: string | null
          creado_por?: string | null
          created_at?: string
          cuenta_id?: string
          cuenta_movimiento_id?: string | null
          cxp_id?: string | null
          factura_estatus?: string | null
          factura_recordada_at?: string | null
          fecha?: string
          id?: string
          metodo?: string
          monto?: number
          notas?: string | null
          origen_id?: string
          origen_tipo?: string
          referencia?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pagos_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagos_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagos_cuenta_movimiento_id_fkey"
            columns: ["cuenta_movimiento_id"]
            isOneToOne: false
            referencedRelation: "cuenta_movimientos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagos_cxp_id_fkey"
            columns: ["cxp_id"]
            isOneToOne: false
            referencedRelation: "cuentas_por_pagar"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          company_id: string | null
          created_at: string
          email: string
          id: string
          is_active: boolean
          nombre_completo: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          company_id?: string | null
          created_at?: string
          email?: string
          id: string
          is_active?: boolean
          nombre_completo?: string
        }
        Update: {
          avatar_url?: string | null
          company_id?: string | null
          created_at?: string
          email?: string
          id?: string
          is_active?: boolean
          nombre_completo?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      requisicion_insumos: {
        Row: {
          cantidad: number | null
          created_at: string
          fecha_requerida: string | null
          id: string
          insumo_id: string | null
          nota: string | null
          requisicion_id: string
        }
        ComputedFields: never
        Insert: {
          cantidad?: number | null
          created_at?: string
          fecha_requerida?: string | null
          id?: string
          insumo_id?: string | null
          nota?: string | null
          requisicion_id: string
        }
        Update: {
          cantidad?: number | null
          created_at?: string
          fecha_requerida?: string | null
          id?: string
          insumo_id?: string | null
          nota?: string | null
          requisicion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "requisicion_insumos_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requisicion_insumos_requisicion_id_fkey"
            columns: ["requisicion_id"]
            isOneToOne: false
            referencedRelation: "requisiciones"
            referencedColumns: ["id"]
          },
        ]
      }
      requisiciones: {
        Row: {
          autorizacion_at: string | null
          autorizacion_por: string | null
          company_id: string
          completada_at: string | null
          completada_por: string | null
          cotizacion_at: string | null
          cotizacion_por: string | null
          creado_por: string
          created_at: string
          enviada_at: string | null
          estatus: Database["public"]["Enums"]["requisicion_estatus"]
          folio: string
          id: string
          notas: string | null
          obra_id: string
          oc_at: string | null
          oc_por: string | null
          rechazada_at: string | null
          rechazada_por: string | null
          rechazo_motivo: string | null
        }
        ComputedFields: never
        Insert: {
          autorizacion_at?: string | null
          autorizacion_por?: string | null
          company_id: string
          completada_at?: string | null
          completada_por?: string | null
          cotizacion_at?: string | null
          cotizacion_por?: string | null
          creado_por: string
          created_at?: string
          enviada_at?: string | null
          estatus?: Database["public"]["Enums"]["requisicion_estatus"]
          folio: string
          id?: string
          notas?: string | null
          obra_id: string
          oc_at?: string | null
          oc_por?: string | null
          rechazada_at?: string | null
          rechazada_por?: string | null
          rechazo_motivo?: string | null
        }
        Update: {
          autorizacion_at?: string | null
          autorizacion_por?: string | null
          company_id?: string
          completada_at?: string | null
          completada_por?: string | null
          cotizacion_at?: string | null
          cotizacion_por?: string | null
          creado_por?: string
          created_at?: string
          enviada_at?: string | null
          estatus?: Database["public"]["Enums"]["requisicion_estatus"]
          folio?: string
          id?: string
          notas?: string | null
          obra_id?: string
          oc_at?: string | null
          oc_por?: string | null
          rechazada_at?: string | null
          rechazada_por?: string | null
          rechazo_motivo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "requisiciones_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requisiciones_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          action_key: string
          allowed: boolean
          company_id: string
          role: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          action_key: string
          allowed: boolean
          company_id: string
          role: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          action_key?: string
          allowed?: boolean
          company_id?: string
          role?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      terceros: {
        Row: {
          banco: string | null
          beneficiario: string | null
          calle: string | null
          categoria: Database["public"]["Enums"]["tercero_categoria"]
          categoria_productos: string | null
          clabe: string | null
          codigo_postal: string | null
          colonia: string | null
          company_id: string
          contacto_nombre: string | null
          contacto_telefono: string | null
          correo: string | null
          creado_por: string | null
          created_at: string
          credito_disponible: number | null
          curp: string | null
          dias_credito: number | null
          direccion_fiscal: string | null
          disponible_renta: boolean
          estado: string | null
          estatus_autorizacion: string
          fondo_garantia: boolean
          fondo_garantia_pct: number | null
          id: string
          municipio: string | null
          nombre_comercial: string | null
          numero_exterior: string | null
          numero_interior: string | null
          razon_social: string
          regimen_fiscal: string | null
          requiere_factura: boolean
          retencion_isr: boolean
          retencion_isr_pct: number | null
          retencion_iva: boolean
          retencion_iva_pct: number | null
          rfc: string
          telefono: string | null
          tipo_persona: Database["public"]["Enums"]["tercero_tipo_persona"]
          tipo_trabajos: string | null
        }
        ComputedFields: never
        Insert: {
          banco?: string | null
          beneficiario?: string | null
          calle?: string | null
          categoria?: Database["public"]["Enums"]["tercero_categoria"]
          categoria_productos?: string | null
          clabe?: string | null
          codigo_postal?: string | null
          colonia?: string | null
          company_id: string
          contacto_nombre?: string | null
          contacto_telefono?: string | null
          correo?: string | null
          creado_por?: string | null
          created_at?: string
          credito_disponible?: number | null
          curp?: string | null
          dias_credito?: number | null
          direccion_fiscal?: string | null
          disponible_renta?: boolean
          estado?: string | null
          estatus_autorizacion?: string
          fondo_garantia?: boolean
          fondo_garantia_pct?: number | null
          id?: string
          municipio?: string | null
          nombre_comercial?: string | null
          numero_exterior?: string | null
          numero_interior?: string | null
          razon_social: string
          regimen_fiscal?: string | null
          requiere_factura?: boolean
          retencion_isr?: boolean
          retencion_isr_pct?: number | null
          retencion_iva?: boolean
          retencion_iva_pct?: number | null
          rfc: string
          telefono?: string | null
          tipo_persona: Database["public"]["Enums"]["tercero_tipo_persona"]
          tipo_trabajos?: string | null
        }
        Update: {
          banco?: string | null
          beneficiario?: string | null
          calle?: string | null
          categoria?: Database["public"]["Enums"]["tercero_categoria"]
          categoria_productos?: string | null
          clabe?: string | null
          codigo_postal?: string | null
          colonia?: string | null
          company_id?: string
          contacto_nombre?: string | null
          contacto_telefono?: string | null
          correo?: string | null
          creado_por?: string | null
          created_at?: string
          credito_disponible?: number | null
          curp?: string | null
          dias_credito?: number | null
          direccion_fiscal?: string | null
          disponible_renta?: boolean
          estado?: string | null
          estatus_autorizacion?: string
          fondo_garantia?: boolean
          fondo_garantia_pct?: number | null
          id?: string
          municipio?: string | null
          nombre_comercial?: string | null
          numero_exterior?: string | null
          numero_interior?: string | null
          razon_social?: string
          regimen_fiscal?: string | null
          requiere_factura?: boolean
          retencion_isr?: boolean
          retencion_isr_pct?: number | null
          retencion_iva?: boolean
          retencion_iva_pct?: number | null
          rfc?: string
          telefono?: string | null
          tipo_persona?: Database["public"]["Enums"]["tercero_tipo_persona"]
          tipo_trabajos?: string | null
        }
        Relationships: []
      }
      terceros_documentos: {
        Row: {
          created_at: string
          fecha_vencimiento: string | null
          id: string
          tercero_id: string
          tipo: Database["public"]["Enums"]["tercero_documento_tipo"]
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fecha_vencimiento?: string | null
          id?: string
          tercero_id: string
          tipo: Database["public"]["Enums"]["tercero_documento_tipo"]
          url: string
        }
        Update: {
          created_at?: string
          fecha_vencimiento?: string | null
          id?: string
          tercero_id?: string
          tipo?: Database["public"]["Enums"]["tercero_documento_tipo"]
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "terceros_documentos_tercero_id_fkey"
            columns: ["tercero_id"]
            isOneToOne: false
            referencedRelation: "terceros"
            referencedColumns: ["id"]
          },
        ]
      }
      trabajadores: {
        Row: {
          apellido_materno: string | null
          apellido_paterno: string | null
          company_id: string
          correo: string | null
          creado_por: string | null
          created_at: string
          curp: string | null
          direccion: string | null
          es_personal_oficina: boolean
          estado_civil: string | null
          estatus_autorizacion: Database["public"]["Enums"]["trabajador_autorizacion"]
          fecha_baja: string | null
          fecha_ingreso: string | null
          fecha_nacimiento: string | null
          id: string
          imss_estatus: Database["public"]["Enums"]["trabajador_imss_estatus"]
          imss_fecha_alta: string | null
          imss_nss: string | null
          imss_sbc: number | null
          imss_tipo_trabajador: string | null
          nombre_completo: string
          nombres: string | null
          nss: string | null
          periodicidad_pago:
            Database["public"]["Enums"]["nomina_oficina_periodicidad"] | null
          puesto: Database["public"]["Enums"]["trabajador_puesto"] | null
          rfc: string | null
          sexo: Database["public"]["Enums"]["trabajador_sexo"] | null
          sueldo_diario: number | null
          sueldo_periodo: number | null
          telefono: string | null
          tipo_contrato:
            Database["public"]["Enums"]["trabajador_tipo_contrato"] | null
        }
        ComputedFields: never
        Insert: {
          apellido_materno?: string | null
          apellido_paterno?: string | null
          company_id: string
          correo?: string | null
          creado_por?: string | null
          created_at?: string
          curp?: string | null
          direccion?: string | null
          es_personal_oficina?: boolean
          estado_civil?: string | null
          estatus_autorizacion?: Database["public"]["Enums"]["trabajador_autorizacion"]
          fecha_baja?: string | null
          fecha_ingreso?: string | null
          fecha_nacimiento?: string | null
          id?: string
          imss_estatus?: Database["public"]["Enums"]["trabajador_imss_estatus"]
          imss_fecha_alta?: string | null
          imss_nss?: string | null
          imss_sbc?: number | null
          imss_tipo_trabajador?: string | null
          nombre_completo: string
          nombres?: string | null
          nss?: string | null
          periodicidad_pago?:
            Database["public"]["Enums"]["nomina_oficina_periodicidad"] | null
          puesto?: Database["public"]["Enums"]["trabajador_puesto"] | null
          rfc?: string | null
          sexo?: Database["public"]["Enums"]["trabajador_sexo"] | null
          sueldo_diario?: number | null
          sueldo_periodo?: number | null
          telefono?: string | null
          tipo_contrato?:
            Database["public"]["Enums"]["trabajador_tipo_contrato"] | null
        }
        Update: {
          apellido_materno?: string | null
          apellido_paterno?: string | null
          company_id?: string
          correo?: string | null
          creado_por?: string | null
          created_at?: string
          curp?: string | null
          direccion?: string | null
          es_personal_oficina?: boolean
          estado_civil?: string | null
          estatus_autorizacion?: Database["public"]["Enums"]["trabajador_autorizacion"]
          fecha_baja?: string | null
          fecha_ingreso?: string | null
          fecha_nacimiento?: string | null
          id?: string
          imss_estatus?: Database["public"]["Enums"]["trabajador_imss_estatus"]
          imss_fecha_alta?: string | null
          imss_nss?: string | null
          imss_sbc?: number | null
          imss_tipo_trabajador?: string | null
          nombre_completo?: string
          nombres?: string | null
          nss?: string | null
          periodicidad_pago?:
            Database["public"]["Enums"]["nomina_oficina_periodicidad"] | null
          puesto?: Database["public"]["Enums"]["trabajador_puesto"] | null
          rfc?: string | null
          sexo?: Database["public"]["Enums"]["trabajador_sexo"] | null
          sueldo_diario?: number | null
          sueldo_periodo?: number | null
          telefono?: string | null
          tipo_contrato?:
            Database["public"]["Enums"]["trabajador_tipo_contrato"] | null
        }
        Relationships: []
      }
      trabajadores_documentos: {
        Row: {
          created_at: string
          fecha_vencimiento: string | null
          id: string
          tipo: Database["public"]["Enums"]["trabajador_doc_tipo"]
          trabajador_id: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fecha_vencimiento?: string | null
          id?: string
          tipo: Database["public"]["Enums"]["trabajador_doc_tipo"]
          trabajador_id: string
          url: string
        }
        Update: {
          created_at?: string
          fecha_vencimiento?: string | null
          id?: string
          tipo?: Database["public"]["Enums"]["trabajador_doc_tipo"]
          trabajador_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "trabajadores_documentos_trabajador_id_fkey"
            columns: ["trabajador_id"]
            isOneToOne: false
            referencedRelation: "trabajadores"
            referencedColumns: ["id"]
          },
        ]
      }
      unidades_negocio: {
        Row: {
          company_id: string
          created_at: string
          id: string
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          nombre: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unidades_negocio_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          company_id: string
          created_at: string
          custom_role_id: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          custom_role_id?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          custom_role_id?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_custom_role_company_fk"
            columns: ["company_id", "custom_role_id", "role"]
            isOneToOne: false
            referencedRelation: "company_roles"
            referencedColumns: ["company_id", "id", "base_role"]
          },
        ]
      }
      vales_gasolina: {
        Row: {
          autorizado_at: string | null
          autorizado_por: string | null
          cancelado_at: string | null
          cancelado_por: string | null
          codigo_vale: string | null
          company_id: string
          confirmado_at: string | null
          confirmado_por: string | null
          created_at: string
          descripcion: string
          estatus: Database["public"]["Enums"]["vale_gasolina_estatus"]
          folio: string
          id: string
          ligado_at: string | null
          ligado_por: string | null
          monto_autorizado: number | null
          monto_solicitado: number
          motivo_rechazo: string | null
          obra_id: string | null
          rechazado_at: string | null
          rechazado_por: string | null
          solicitado_at: string
          solicitado_por: string
          tipo_combustible: Database["public"]["Enums"]["vale_gasolina_tipo"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          cancelado_at?: string | null
          cancelado_por?: string | null
          codigo_vale?: string | null
          company_id: string
          confirmado_at?: string | null
          confirmado_por?: string | null
          created_at?: string
          descripcion: string
          estatus?: Database["public"]["Enums"]["vale_gasolina_estatus"]
          folio: string
          id?: string
          ligado_at?: string | null
          ligado_por?: string | null
          monto_autorizado?: number | null
          monto_solicitado: number
          motivo_rechazo?: string | null
          obra_id?: string | null
          rechazado_at?: string | null
          rechazado_por?: string | null
          solicitado_at?: string
          solicitado_por: string
          tipo_combustible: Database["public"]["Enums"]["vale_gasolina_tipo"]
          updated_at?: string
        }
        Update: {
          autorizado_at?: string | null
          autorizado_por?: string | null
          cancelado_at?: string | null
          cancelado_por?: string | null
          codigo_vale?: string | null
          company_id?: string
          confirmado_at?: string | null
          confirmado_por?: string | null
          created_at?: string
          descripcion?: string
          estatus?: Database["public"]["Enums"]["vale_gasolina_estatus"]
          folio?: string
          id?: string
          ligado_at?: string | null
          ligado_por?: string | null
          monto_autorizado?: number | null
          monto_solicitado?: number
          motivo_rechazo?: string | null
          obra_id?: string | null
          rechazado_at?: string | null
          rechazado_por?: string | null
          solicitado_at?: string
          solicitado_por?: string
          tipo_combustible?: Database["public"]["Enums"]["vale_gasolina_tipo"]
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      tarea_guardar: {
        Args: {
          _prioridad?: string | null
          _obra: string
          _titulo: string
          _asignado: string
          _descripcion?: string
          _fecha?: string
          _id?: string
          _version?: string
        }
        Returns: string
      }
      tarea_responsables: {
        Args: { _obra: string }
        Returns: {
          id: string
          nombre: string
          roles: string
        }[]
      }
      tarea_adjunto_empresa: {
        Args: { _tarea: string }
        Returns: string | null
      }
      tarea_cambiar_estatus: {
        Args: {
          _estatus: string
          _foto?: string
          _id: string
          _nota?: string
          _version: string
        }
        Returns: undefined
      }
      tarea_comentar: {
        Args: { _comentario: string; _tarea: string }
        Returns: string
      }
      can_access_obra: { Args: { _obra_id: string }; Returns: boolean }
      create_company_role: {
        Args: {
          _base_role: Database["public"]["Enums"]["app_role"]
          _color: string
          _defaults: Json
          _name: string
        }
        Returns: string
      }
      current_company_id: { Args: Record<PropertyKey, never>; Returns: string }
      devengar_asientos_renta: { Args: { _renta_id: string }; Returns: number }
      devengar_asientos_rentas_activas: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      generar_periodos_renta: { Args: { _renta_id: string }; Returns: number }
      generar_periodos_rentas_activas: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      has_company_permission: {
        Args: { _action_key: string; _company_id: string }
        Returns: boolean
      }
      has_obra_permission: {
        Args: { _action: string; _obra_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _company_id: string
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_director_of: { Args: { _company_id: string }; Returns: boolean }
      is_member_of_obra: { Args: { _obra_id: string }; Returns: boolean }
      is_obra_permission_action: { Args: { _action: string }; Returns: boolean }
      is_residente_de_obra: { Args: { _obra_id: string }; Returns: boolean }
      is_supervisor_de_obra: { Args: { _obra_id: string }; Returns: boolean }
      obra_permission_defaults: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      obra_permission_override_allows: {
        Args: { _action: string; _obra_id: string }
        Returns: boolean
      }
      recompute_requisicion_estatus: {
        Args: { _req_id: string }
        Returns: undefined
      }
      replace_obra_team: {
        Args: { _obra_id: string; _team: Json }
        Returns: undefined
      }
      resolve_obra_permission_row: {
        Args: { _path: Json; _row: Json }
        Returns: string
      }
      siguiente_codigo_insumo: {
        Args: { _categoria_id: string; _company_id: string }
        Returns: string
      }
      siguiente_folio_anticipo_destajo: {
        Args: { _company_id: string }
        Returns: string
      }
      siguiente_folio_anticipo_subcontrato: {
        Args: { _company_id: string }
        Returns: string
      }
      siguiente_folio_caja_chica: {
        Args: { _company_id: string }
        Returns: string
      }
      siguiente_folio_cxp: { Args: { _company_id: string }; Returns: string }
      siguiente_folio_gasto_obra: {
        Args: { _company_id: string }
        Returns: string
      }
      siguiente_folio_gasto_oficina: {
        Args: { _company_id: string }
        Returns: string
      }
      siguiente_folio_oc: { Args: { _company_id: string }; Returns: string }
      siguiente_folio_requisicion: {
        Args: { _company_id: string }
        Returns: string
      }
      siguiente_folio_sc: { Args: { _company_id: string }; Returns: string }
      siguiente_folio_vale_gasolina: {
        Args: { _company_id: string }
        Returns: string
      }
    }
    Enums: {
      almacen_semana_estatus: "abierta" | "cerrada" | "bloqueada"
      app_role:
        "director" | "residente" | "auxiliar" | "administrativo" | "supervisor"
      caja_chica_fondo_estatus:
        | "pendiente"
        | "entregado"
        | "cancelado"
        | "pendiente_autorizacion"
        | "autorizado"
        | "rechazado"
      caja_chica_gasto_estatus:
        "borrador" | "solicitado" | "aprobado" | "rechazado" | "reembolsado"
      caja_chica_gasto_tipo_comprobante: "factura" | "nota" | "ninguno"
      caja_chica_reembolso_estatus:
        | "solicitado"
        | "en_revision"
        | "enviado_admin"
        | "repuesto"
        | "rechazado"
      cxp_beneficiario_tipo: "trabajador" | "tercero" | "residente"
      cxp_estatus: "pendiente" | "parcial" | "pagada" | "cancelada"
      destajo_doc_estatus: "borrador" | "enviado" | "autorizado" | "rechazado"
      destajo_estimacion_estatus:
        "borrador" | "cerrada" | "autorizada" | "rechazada" | "pagada"
      destajo_presupuesto_tipo: "base" | "adenda"
      estimacion_estatus: "borrador" | "cerrada"
      gasto_obra_comprobante: "factura" | "nota" | "ninguno"
      gasto_obra_estatus:
        | "borrador"
        | "solicitado"
        | "autorizado"
        | "rechazado"
        | "cancelado"
        | "pagado"
      gasto_obra_tipo: "servicio" | "material"
      gasto_oficina_estatus:
        | "pendiente_aprobacion"
        | "aprobada"
        | "rechazada"
        | "pagada"
        | "cancelada"
      gasto_oficina_tipo: "nomina_oficina" | "servicio" | "papeleria" | "otro"
      insumo_estatus: "autorizado" | "pendiente" | "rechazado"
      nomina_estatus: "borrador" | "cerrada" | "pagada"
      nomina_oficina_periodicidad: "semanal" | "quincenal" | "mensual"
      oc_estatus:
        | "borrador"
        | "pendiente_autorizacion"
        | "autorizada"
        | "enviada"
        | "rechazada"
        | "pagada"
        | "recibida_parcial"
        | "recibida"
      presupuesto_estatus:
        "borrador" | "autorizado" | "solicitada" | "rechazada"
      presupuesto_movimiento:
        "renglon" | "modificacion" | "adicion" | "eliminacion"
      presupuesto_tipo: "base" | "adenda"
      renta_estatus:
        | "borrador"
        | "cotizada"
        | "autorizada"
        | "rechazada"
        | "activa"
        | "devuelta"
        | "solicitada"
      renta_evento_tipo: "averia" | "inactividad" | "nota"
      renta_periodicidad: "diaria" | "semanal" | "quincenal" | "mensual"
      renta_renovacion_estatus: "pendiente" | "autorizada" | "rechazada"
      requisicion_estatus:
        | "borrador"
        | "enviada"
        | "en_cotizacion"
        | "pendiente_autorizacion"
        | "oc_generada"
        | "completada"
        | "rechazada"
      sc_estatus: "borrador" | "enviada" | "recibida" | "descartada"
      tarea_prioridad: "Baja" | "Media" | "Alta"
      tercero_categoria: "proveedor" | "contratista" | "ambos"
      tercero_documento_tipo:
        "constancia_fiscal" | "opinion_sat" | "domicilio_fiscal" | "repse"
      tercero_tipo_persona: "moral" | "fisica"
      tipo_persona: "moral" | "fisica"
      trabajador_autorizacion: "autorizado" | "pendiente"
      trabajador_doc_tipo: "ine" | "curp" | "domicilio" | "contrato"
      trabajador_imss_estatus:
        "alta_activa" | "sin_alta" | "en_tramite" | "baja"
      trabajador_puesto:
        | "oficial"
        | "ayudante"
        | "operador_maquinaria"
        | "sobrestante"
        | "residente"
        | "auxiliar"
        | "administrativo"
      trabajador_sexo: "masculino" | "femenino"
      trabajador_tipo_contrato:
        "eventual_urbano" | "eventual_campo" | "permanente"
      vale_gasolina_estatus:
        | "pendiente_autorizacion"
        | "autorizado"
        | "rechazado"
        | "cancelado"
        | "entregado"
        | "confirmado"
      vale_gasolina_tipo: "magna" | "premium" | "diesel"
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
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
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      almacen_semana_estatus: ["abierta", "cerrada", "bloqueada"],
      app_role: [
        "director",
        "residente",
        "auxiliar",
        "administrativo",
        "supervisor",
      ],
      caja_chica_fondo_estatus: [
        "pendiente",
        "entregado",
        "cancelado",
        "pendiente_autorizacion",
        "autorizado",
        "rechazado",
      ],
      caja_chica_gasto_estatus: [
        "borrador",
        "solicitado",
        "aprobado",
        "rechazado",
        "reembolsado",
      ],
      caja_chica_gasto_tipo_comprobante: ["factura", "nota", "ninguno"],
      caja_chica_reembolso_estatus: [
        "solicitado",
        "en_revision",
        "enviado_admin",
        "repuesto",
        "rechazado",
      ],
      cxp_beneficiario_tipo: ["trabajador", "tercero", "residente"],
      cxp_estatus: ["pendiente", "parcial", "pagada", "cancelada"],
      destajo_doc_estatus: ["borrador", "enviado", "autorizado", "rechazado"],
      destajo_estimacion_estatus: [
        "borrador",
        "cerrada",
        "autorizada",
        "rechazada",
        "pagada",
      ],
      destajo_presupuesto_tipo: ["base", "adenda"],
      estimacion_estatus: ["borrador", "cerrada"],
      gasto_obra_comprobante: ["factura", "nota", "ninguno"],
      gasto_obra_estatus: [
        "borrador",
        "solicitado",
        "autorizado",
        "rechazado",
        "cancelado",
        "pagado",
      ],
      gasto_obra_tipo: ["servicio", "material"],
      gasto_oficina_estatus: [
        "pendiente_aprobacion",
        "aprobada",
        "rechazada",
        "pagada",
        "cancelada",
      ],
      gasto_oficina_tipo: ["nomina_oficina", "servicio", "papeleria", "otro"],
      insumo_estatus: ["autorizado", "pendiente", "rechazado"],
      nomina_estatus: ["borrador", "cerrada", "pagada"],
      nomina_oficina_periodicidad: ["semanal", "quincenal", "mensual"],
      oc_estatus: [
        "borrador",
        "pendiente_autorizacion",
        "autorizada",
        "enviada",
        "rechazada",
        "pagada",
        "recibida_parcial",
        "recibida",
      ],
      presupuesto_estatus: [
        "borrador",
        "autorizado",
        "solicitada",
        "rechazada",
      ],
      presupuesto_movimiento: [
        "renglon",
        "modificacion",
        "adicion",
        "eliminacion",
      ],
      presupuesto_tipo: ["base", "adenda"],
      renta_estatus: [
        "borrador",
        "cotizada",
        "autorizada",
        "rechazada",
        "activa",
        "devuelta",
        "solicitada",
      ],
      renta_evento_tipo: ["averia", "inactividad", "nota"],
      renta_periodicidad: ["diaria", "semanal", "quincenal", "mensual"],
      renta_renovacion_estatus: ["pendiente", "autorizada", "rechazada"],
      requisicion_estatus: [
        "borrador",
        "enviada",
        "en_cotizacion",
        "pendiente_autorizacion",
        "oc_generada",
        "completada",
        "rechazada",
      ],
      sc_estatus: ["borrador", "enviada", "recibida", "descartada"],
      tarea_prioridad: ["Baja", "Media", "Alta"],
      tercero_categoria: ["proveedor", "contratista", "ambos"],
      tercero_documento_tipo: [
        "constancia_fiscal",
        "opinion_sat",
        "domicilio_fiscal",
        "repse",
      ],
      tercero_tipo_persona: ["moral", "fisica"],
      tipo_persona: ["moral", "fisica"],
      trabajador_autorizacion: ["autorizado", "pendiente"],
      trabajador_doc_tipo: ["ine", "curp", "domicilio", "contrato"],
      trabajador_imss_estatus: [
        "alta_activa",
        "sin_alta",
        "en_tramite",
        "baja",
      ],
      trabajador_puesto: [
        "oficial",
        "ayudante",
        "operador_maquinaria",
        "sobrestante",
        "residente",
        "auxiliar",
        "administrativo",
      ],
      trabajador_sexo: ["masculino", "femenino"],
      trabajador_tipo_contrato: [
        "eventual_urbano",
        "eventual_campo",
        "permanente",
      ],
      vale_gasolina_estatus: [
        "pendiente_autorizacion",
        "autorizado",
        "rechazado",
        "cancelado",
        "entregado",
        "confirmado",
      ],
      vale_gasolina_tipo: ["magna", "premium", "diesel"],
    },
  },
} as const
