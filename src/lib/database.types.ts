
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "bouquet_recipe_items": {
                  Row: {
                    "bouquet_id": string,"florist_id": string,"flower_id": string,"qty": number
                  }
                  ComputedFields: never
                  Insert: {
                    "bouquet_id": string,"florist_id": string,"flower_id": string,"qty": number
                  }
                  Update: {
                    "bouquet_id"?: string,"florist_id"?: string,"flower_id"?: string,"qty"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "bouquet_recipe_items_bouquet_id_florist_id_fkey"
      columns: ["bouquet_id","florist_id"]
isOneToOne: false
      referencedRelation: "bouquets"
      referencedColumns: ["id","florist_id"]
    },{
      foreignKeyName: "bouquet_recipe_items_flower_id_florist_id_fkey"
      columns: ["flower_id","florist_id"]
isOneToOne: false
      referencedRelation: "flowers"
      referencedColumns: ["id","florist_id"]
    }
                  ]
                },"bouquets": {
                  Row: {
                    "active": boolean,"created_at": string,"description": string | null,"enabled_today": boolean,"florist_id": string,"id": string,"name": string,"photo_url": string | null,"price": number,"sort": number,"track_stock": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"description"?: string | null,"enabled_today"?: boolean,"florist_id": string,"id"?: string,"name": string,"photo_url"?: string | null,"price": number,"sort"?: number,"track_stock"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"description"?: string | null,"enabled_today"?: boolean,"florist_id"?: string,"id"?: string,"name"?: string,"photo_url"?: string | null,"price"?: number,"sort"?: number,"track_stock"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bouquets_florist_id_fkey"
      columns: ["florist_id"]
isOneToOne: false
      referencedRelation: "florists"
      referencedColumns: ["id"]
    }
                  ]
                },"closures": {
                  Row: {
                    "date": string,"florist_id": string,"id": string,"reason": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "date": string,"florist_id": string,"id"?: string,"reason"?: string | null
                  }
                  Update: {
                    "date"?: string,"florist_id"?: string,"id"?: string,"reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "closures_florist_id_fkey"
      columns: ["florist_id"]
isOneToOne: false
      referencedRelation: "florists"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "created_at": string,"email": string | null,"florist_id": string,"id": string,"name": string,"phone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string | null,"florist_id": string,"id"?: string,"name": string,"phone": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string | null,"florist_id"?: string,"id"?: string,"name"?: string,"phone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_florist_id_fkey"
      columns: ["florist_id"]
isOneToOne: false
      referencedRelation: "florists"
      referencedColumns: ["id"]
    }
                  ]
                },"daily_stock": {
                  Row: {
                    "created_at": string,"date": string,"florist_id": string,"flower_id": string,"id": string,"price": number,"qty_available": number,"qty_loaded": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date": string,"florist_id": string,"flower_id": string,"id"?: string,"price": number,"qty_available"?: number,"qty_loaded"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"date"?: string,"florist_id"?: string,"flower_id"?: string,"id"?: string,"price"?: number,"qty_available"?: number,"qty_loaded"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "daily_stock_flower_id_florist_id_fkey"
      columns: ["flower_id","florist_id"]
isOneToOne: false
      referencedRelation: "flowers"
      referencedColumns: ["id","florist_id"]
    }
                  ]
                },"delivery_zones": {
                  Row: {
                    "active": boolean,"cost": number,"created_at": string,"florist_id": string,"id": string,"name": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"cost": number,"created_at"?: string,"florist_id": string,"id"?: string,"name": string,"sort"?: number
                  }
                  Update: {
                    "active"?: boolean,"cost"?: number,"created_at"?: string,"florist_id"?: string,"id"?: string,"name"?: string,"sort"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "delivery_zones_florist_id_fkey"
      columns: ["florist_id"]
isOneToOne: false
      referencedRelation: "florists"
      referencedColumns: ["id"]
    }
                  ]
                },"extras": {
                  Row: {
                    "active": boolean,"category": Database["public"]['Enums']["extra_category"],"created_at": string,"description": string | null,"florist_id": string,"id": string,"name": string,"photo_url": string | null,"price": number,"sort": number,"stock": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"category"?: Database["public"]['Enums']["extra_category"],"created_at"?: string,"description"?: string | null,"florist_id": string,"id"?: string,"name": string,"photo_url"?: string | null,"price": number,"sort"?: number,"stock"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"category"?: Database["public"]['Enums']["extra_category"],"created_at"?: string,"description"?: string | null,"florist_id"?: string,"id"?: string,"name"?: string,"photo_url"?: string | null,"price"?: number,"sort"?: number,"stock"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "extras_florist_id_fkey"
      columns: ["florist_id"]
isOneToOne: false
      referencedRelation: "florists"
      referencedColumns: ["id"]
    }
                  ]
                },"florist_domains": {
                  Row: {
                    "created_at": string,"florist_id": string,"hostname": string,"id": string,"type": Database["public"]['Enums']["domain_type"],"verified": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"florist_id": string,"hostname": string,"id"?: string,"type": Database["public"]['Enums']["domain_type"],"verified"?: boolean
                  }
                  Update: {
                    "created_at"?: string,"florist_id"?: string,"hostname"?: string,"id"?: string,"type"?: Database["public"]['Enums']["domain_type"],"verified"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "florist_domains_florist_id_fkey"
      columns: ["florist_id"]
isOneToOne: false
      referencedRelation: "florists"
      referencedColumns: ["id"]
    }
                  ]
                },"florist_settings": {
                  Row: {
                    "delivery_enabled": boolean,"florist_id": string,"max_days_ahead": number,"max_flowers": number,"min_flowers": number,"min_lead_minutes": number,"min_order_amount": number,"payment_methods": (Database["public"]['Enums']["payment_method"])[],"pickup_instructions": string | null,"slot_capacity": number | null,"slot_minutes": number,"transfer_alias": string | null,"transfer_cbu": string | null,"transfer_holder": string | null,"updated_at": string,"welcome_message": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "delivery_enabled"?: boolean,"florist_id": string,"max_days_ahead"?: number,"max_flowers"?: number,"min_flowers"?: number,"min_lead_minutes"?: number,"min_order_amount"?: number,"payment_methods"?: (Database["public"]['Enums']["payment_method"])[],"pickup_instructions"?: string | null,"slot_capacity"?: number | null,"slot_minutes"?: number,"transfer_alias"?: string | null,"transfer_cbu"?: string | null,"transfer_holder"?: string | null,"updated_at"?: string,"welcome_message"?: string | null
                  }
                  Update: {
                    "delivery_enabled"?: boolean,"florist_id"?: string,"max_days_ahead"?: number,"max_flowers"?: number,"min_flowers"?: number,"min_lead_minutes"?: number,"min_order_amount"?: number,"payment_methods"?: (Database["public"]['Enums']["payment_method"])[],"pickup_instructions"?: string | null,"slot_capacity"?: number | null,"slot_minutes"?: number,"transfer_alias"?: string | null,"transfer_cbu"?: string | null,"transfer_holder"?: string | null,"updated_at"?: string,"welcome_message"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "florist_settings_florist_id_fkey"
      columns: ["florist_id"]
isOneToOne: true
      referencedRelation: "florists"
      referencedColumns: ["id"]
    }
                  ]
                },"florists": {
                  Row: {
                    "accent_color": string | null,"address": string | null,"city": string | null,"cover_url": string | null,"created_at": string,"description": string | null,"email": string | null,"id": string,"last_activity_at": string | null,"logo_url": string | null,"maps_url": string | null,"name": string,"order_prefix": string,"order_seq": number,"phone": string | null,"plan_id": string | null,"primary_color": string,"slug": string,"socials": NonNullable<Json>,"status": Database["public"]['Enums']["florist_status"],"subscription_status": Database["public"]['Enums']["subscription_status"],"timezone": string,"trial_ends_at": string | null,"updated_at": string,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accent_color"?: string | null,"address"?: string | null,"city"?: string | null,"cover_url"?: string | null,"created_at"?: string,"description"?: string | null,"email"?: string | null,"id"?: string,"last_activity_at"?: string | null,"logo_url"?: string | null,"maps_url"?: string | null,"name": string,"order_prefix"?: string,"order_seq"?: number,"phone"?: string | null,"plan_id"?: string | null,"primary_color"?: string,"slug": string,"socials"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["florist_status"],"subscription_status"?: Database["public"]['Enums']["subscription_status"],"timezone"?: string,"trial_ends_at"?: string | null,"updated_at"?: string,"whatsapp"?: string | null
                  }
                  Update: {
                    "accent_color"?: string | null,"address"?: string | null,"city"?: string | null,"cover_url"?: string | null,"created_at"?: string,"description"?: string | null,"email"?: string | null,"id"?: string,"last_activity_at"?: string | null,"logo_url"?: string | null,"maps_url"?: string | null,"name"?: string,"order_prefix"?: string,"order_seq"?: number,"phone"?: string | null,"plan_id"?: string | null,"primary_color"?: string,"slug"?: string,"socials"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["florist_status"],"subscription_status"?: Database["public"]['Enums']["subscription_status"],"timezone"?: string,"trial_ends_at"?: string | null,"updated_at"?: string,"whatsapp"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "florists_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id"]
    }
                  ]
                },"flowers": {
                  Row: {
                    "active": boolean,"base_price": number,"color_hex": string | null,"color_name": string | null,"created_at": string,"florist_id": string,"id": string,"name": string,"photo_url": string | null,"sort": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"base_price": number,"color_hex"?: string | null,"color_name"?: string | null,"created_at"?: string,"florist_id": string,"id"?: string,"name": string,"photo_url"?: string | null,"sort"?: number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"base_price"?: number,"color_hex"?: string | null,"color_name"?: string | null,"created_at"?: string,"florist_id"?: string,"id"?: string,"name"?: string,"photo_url"?: string | null,"sort"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "flowers_florist_id_fkey"
      columns: ["florist_id"]
isOneToOne: false
      referencedRelation: "florists"
      referencedColumns: ["id"]
    }
                  ]
                },"memberships": {
                  Row: {
                    "created_at": string,"florist_id": string,"id": string,"role": Database["public"]['Enums']["member_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"florist_id": string,"id"?: string,"role": Database["public"]['Enums']["member_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"florist_id"?: string,"id"?: string,"role"?: Database["public"]['Enums']["member_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "memberships_florist_id_fkey"
      columns: ["florist_id"]
isOneToOne: false
      referencedRelation: "florists"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "attempts": number,"channel": Database["public"]['Enums']["notification_channel"],"created_at": string,"florist_id": string,"id": string,"last_error": string | null,"locked_until": string | null,"order_id": string | null,"payload": NonNullable<Json>,"recipient": string | null,"sent_at": string | null,"status": Database["public"]['Enums']["notification_status"],"template": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"channel": Database["public"]['Enums']["notification_channel"],"created_at"?: string,"florist_id": string,"id"?: string,"last_error"?: string | null,"locked_until"?: string | null,"order_id"?: string | null,"payload"?: NonNullable<Json>,"recipient"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["notification_status"],"template": string,"updated_at"?: string
                  }
                  Update: {
                    "attempts"?: number,"channel"?: Database["public"]['Enums']["notification_channel"],"created_at"?: string,"florist_id"?: string,"id"?: string,"last_error"?: string | null,"locked_until"?: string | null,"order_id"?: string | null,"payload"?: NonNullable<Json>,"recipient"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["notification_status"],"template"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_florist_id_fkey"
      columns: ["florist_id"]
isOneToOne: false
      referencedRelation: "florists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"opening_hours": {
                  Row: {
                    "closes_at": string,"florist_id": string,"id": string,"opens_at": string,"weekday": number
                  }
                  ComputedFields: never
                  Insert: {
                    "closes_at": string,"florist_id": string,"id"?: string,"opens_at": string,"weekday": number
                  }
                  Update: {
                    "closes_at"?: string,"florist_id"?: string,"id"?: string,"opens_at"?: string,"weekday"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "opening_hours_florist_id_fkey"
      columns: ["florist_id"]
isOneToOne: false
      referencedRelation: "florists"
      referencedColumns: ["id"]
    }
                  ]
                },"order_item_extras": {
                  Row: {
                    "extra_id": string | null,"florist_id": string,"id": string,"name": string,"order_item_id": string,"qty": number,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "extra_id"?: string | null,"florist_id": string,"id"?: string,"name": string,"order_item_id": string,"qty": number,"unit_price": number
                  }
                  Update: {
                    "extra_id"?: string | null,"florist_id"?: string,"id"?: string,"name"?: string,"order_item_id"?: string,"qty"?: number,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_item_extras_extra_id_florist_id_fkey"
      columns: ["extra_id","florist_id"]
isOneToOne: false
      referencedRelation: "extras"
      referencedColumns: ["id","florist_id"]
    },{
      foreignKeyName: "order_item_extras_order_item_id_florist_id_fkey"
      columns: ["order_item_id","florist_id"]
isOneToOne: false
      referencedRelation: "order_items"
      referencedColumns: ["id","florist_id"]
    }
                  ]
                },"order_item_flowers": {
                  Row: {
                    "color_hex": string | null,"color_name": string | null,"florist_id": string,"flower_id": string | null,"id": string,"name": string,"order_item_id": string,"qty": number,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "color_hex"?: string | null,"color_name"?: string | null,"florist_id": string,"flower_id"?: string | null,"id"?: string,"name": string,"order_item_id": string,"qty": number,"unit_price": number
                  }
                  Update: {
                    "color_hex"?: string | null,"color_name"?: string | null,"florist_id"?: string,"flower_id"?: string | null,"id"?: string,"name"?: string,"order_item_id"?: string,"qty"?: number,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_item_flowers_flower_id_florist_id_fkey"
      columns: ["flower_id","florist_id"]
isOneToOne: false
      referencedRelation: "flowers"
      referencedColumns: ["id","florist_id"]
    },{
      foreignKeyName: "order_item_flowers_order_item_id_florist_id_fkey"
      columns: ["order_item_id","florist_id"]
isOneToOne: false
      referencedRelation: "order_items"
      referencedColumns: ["id","florist_id"]
    }
                  ]
                },"order_items": {
                  Row: {
                    "bouquet_id": string | null,"created_at": string,"florist_id": string,"id": string,"kind": Database["public"]['Enums']["order_item_kind"],"line_total": number,"name": string,"order_id": string,"qty": number,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "bouquet_id"?: string | null,"created_at"?: string,"florist_id": string,"id"?: string,"kind": Database["public"]['Enums']["order_item_kind"],"line_total": number,"name": string,"order_id": string,"qty": number,"unit_price": number
                  }
                  Update: {
                    "bouquet_id"?: string | null,"created_at"?: string,"florist_id"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["order_item_kind"],"line_total"?: number,"name"?: string,"order_id"?: string,"qty"?: number,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_bouquet_id_florist_id_fkey"
      columns: ["bouquet_id","florist_id"]
isOneToOne: false
      referencedRelation: "bouquets"
      referencedColumns: ["id","florist_id"]
    },{
      foreignKeyName: "order_items_order_id_florist_id_fkey"
      columns: ["order_id","florist_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id","florist_id"]
    }
                  ]
                },"order_status_history": {
                  Row: {
                    "changed_by": string | null,"created_at": string,"florist_id": string,"from_status": Database["public"]['Enums']["order_status"] | null,"id": string,"note": string | null,"order_id": string,"to_status": Database["public"]['Enums']["order_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_by"?: string | null,"created_at"?: string,"florist_id": string,"from_status"?: Database["public"]['Enums']["order_status"] | null,"id"?: string,"note"?: string | null,"order_id": string,"to_status": Database["public"]['Enums']["order_status"]
                  }
                  Update: {
                    "changed_by"?: string | null,"created_at"?: string,"florist_id"?: string,"from_status"?: Database["public"]['Enums']["order_status"] | null,"id"?: string,"note"?: string | null,"order_id"?: string,"to_status"?: Database["public"]['Enums']["order_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_status_history_order_id_florist_id_fkey"
      columns: ["order_id","florist_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id","florist_id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "cancel_reason": string | null,"cancelled_at": string | null,"card_message": string | null,"code": string,"confirmed_at": string | null,"created_at": string,"customer_email": string | null,"customer_id": string | null,"customer_name": string,"customer_notes": string | null,"customer_phone": string,"delivered_at": string | null,"delivery_address": string | null,"delivery_cost": number,"delivery_reference": string | null,"florist_id": string,"fulfillment": Database["public"]['Enums']["fulfillment_type"],"id": string,"internal_notes": string | null,"payment_method": Database["public"]['Enums']["payment_method"],"payment_status": Database["public"]['Enums']["payment_status"],"ready_at": string | null,"receipt_path": string | null,"recipient_name": string | null,"recipient_phone": string | null,"scheduled_date": string,"seq": number,"slot_end": string,"slot_start": string,"status": Database["public"]['Enums']["order_status"],"subtotal": number,"total": number,"tracking_token": string,"updated_at": string,"zone_id": string | null,"zone_name": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_reason"?: string | null,"cancelled_at"?: string | null,"card_message"?: string | null,"code": string,"confirmed_at"?: string | null,"created_at"?: string,"customer_email"?: string | null,"customer_id"?: string | null,"customer_name": string,"customer_notes"?: string | null,"customer_phone": string,"delivered_at"?: string | null,"delivery_address"?: string | null,"delivery_cost"?: number,"delivery_reference"?: string | null,"florist_id": string,"fulfillment": Database["public"]['Enums']["fulfillment_type"],"id"?: string,"internal_notes"?: string | null,"payment_method": Database["public"]['Enums']["payment_method"],"payment_status"?: Database["public"]['Enums']["payment_status"],"ready_at"?: string | null,"receipt_path"?: string | null,"recipient_name"?: string | null,"recipient_phone"?: string | null,"scheduled_date": string,"seq": number,"slot_end": string,"slot_start": string,"status"?: Database["public"]['Enums']["order_status"],"subtotal": number,"total": number,"tracking_token"?: string,"updated_at"?: string,"zone_id"?: string | null,"zone_name"?: string | null
                  }
                  Update: {
                    "cancel_reason"?: string | null,"cancelled_at"?: string | null,"card_message"?: string | null,"code"?: string,"confirmed_at"?: string | null,"created_at"?: string,"customer_email"?: string | null,"customer_id"?: string | null,"customer_name"?: string,"customer_notes"?: string | null,"customer_phone"?: string,"delivered_at"?: string | null,"delivery_address"?: string | null,"delivery_cost"?: number,"delivery_reference"?: string | null,"florist_id"?: string,"fulfillment"?: Database["public"]['Enums']["fulfillment_type"],"id"?: string,"internal_notes"?: string | null,"payment_method"?: Database["public"]['Enums']["payment_method"],"payment_status"?: Database["public"]['Enums']["payment_status"],"ready_at"?: string | null,"receipt_path"?: string | null,"recipient_name"?: string | null,"recipient_phone"?: string | null,"scheduled_date"?: string,"seq"?: number,"slot_end"?: string,"slot_start"?: string,"status"?: Database["public"]['Enums']["order_status"],"subtotal"?: number,"total"?: number,"tracking_token"?: string,"updated_at"?: string,"zone_id"?: string | null,"zone_name"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_customer_id_florist_id_fkey"
      columns: ["customer_id","florist_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id","florist_id"]
    },{
      foreignKeyName: "orders_florist_id_fkey"
      columns: ["florist_id"]
isOneToOne: false
      referencedRelation: "florists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_zone_id_florist_id_fkey"
      columns: ["zone_id","florist_id"]
isOneToOne: false
      referencedRelation: "delivery_zones"
      referencedColumns: ["id","florist_id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"created_at": string,"external_id": string | null,"florist_id": string,"id": string,"order_id": string,"provider": string,"raw": Json | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"external_id"?: string | null,"florist_id": string,"id"?: string,"order_id": string,"provider": string,"raw"?: Json | null,"status": string,"updated_at"?: string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"external_id"?: string | null,"florist_id"?: string,"id"?: string,"order_id"?: string,"provider"?: string,"raw"?: Json | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_florist_id_fkey"
      columns: ["florist_id"]
isOneToOne: false
      referencedRelation: "florists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"plans": {
                  Row: {
                    "active": boolean,"code": string,"created_at": string,"id": string,"limits": NonNullable<Json>,"name": string,"price_monthly": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"code": string,"created_at"?: string,"id"?: string,"limits"?: NonNullable<Json>,"name": string,"price_monthly"?: number
                  }
                  Update: {
                    "active"?: boolean,"code"?: string,"created_at"?: string,"id"?: string,"limits"?: NonNullable<Json>,"name"?: string,"price_monthly"?: number
                  }
                  Relationships: [
                    
                  ]
                },"platform_admins": {
                  Row: {
                    "created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"full_name": string | null,"id": string,"phone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"full_name"?: string | null,"id": string,"phone"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"full_name"?: string | null,"id"?: string,"phone"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"stock_movements": {
                  Row: {
                    "created_at": string,"created_by": string | null,"daily_stock_id": string | null,"delta": number,"extra_id": string | null,"florist_id": string,"flower_id": string | null,"id": string,"order_id": string | null,"reason": Database["public"]['Enums']["stock_reason"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"daily_stock_id"?: string | null,"delta": number,"extra_id"?: string | null,"florist_id": string,"flower_id"?: string | null,"id"?: string,"order_id"?: string | null,"reason": Database["public"]['Enums']["stock_reason"]
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"daily_stock_id"?: string | null,"delta"?: number,"extra_id"?: string | null,"florist_id"?: string,"flower_id"?: string | null,"id"?: string,"order_id"?: string | null,"reason"?: Database["public"]['Enums']["stock_reason"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_movements_daily_stock_id_fkey"
      columns: ["daily_stock_id"]
isOneToOne: false
      referencedRelation: "daily_stock"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_extra_id_fkey"
      columns: ["extra_id"]
isOneToOne: false
      referencedRelation: "extras"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_florist_id_fkey"
      columns: ["florist_id"]
isOneToOne: false
      referencedRelation: "florists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_flower_id_fkey"
      columns: ["flower_id"]
isOneToOne: false
      referencedRelation: "flowers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_create_florist":
{ Args: { "p_color": string,"p_name": string,"p_owner_id": string,"p_plan_id": string,"p_prefix": string,"p_slug": string }; Returns: string
                           },
"admin_florists":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"id": string,"last_activity_at": string,"members": number,"name": string,"order_prefix": string,"orders_30d": number,"orders_total": number,"owner_email": string,"owner_pending": boolean,"plan_id": string,"plan_name": string,"primary_color": string,"revenue_30d": number,"slug": string,"status": Database["public"]['Enums']["florist_status"],"subscription_status": Database["public"]['Enums']["subscription_status"],"trial_ends_at": string
            }[]
                           },
"admin_user_id_by_email":
{ Args: { "p_email": string }; Returns: string
                           },
"attach_payment_receipt":
{ Args: { "p_path": string,"p_token": string }; Returns: boolean
                           },
"change_order_status":
{ Args: { "p_note"?: string,"p_order_id": string,"p_to": Database["public"]['Enums']["order_status"] }; Returns: Json
                           },
"claim_notifications":
{ Args: { "p_limit"?: number }; Returns: {
              "attempts": number,
"channel": Database["public"]['Enums']["notification_channel"],
"created_at": string,
"florist_id": string,
"id": string,
"last_error": string | null,
"locked_until": string | null,
"order_id": string | null,
"payload": NonNullable<Json>,
"recipient": string | null,
"sent_at": string | null,
"status": Database["public"]['Enums']["notification_status"],
"template": string,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "notifications"
        isOneToOne: false
        isSetofReturn: true
      } },
"copy_stock_from_previous":
{ Args: { "p_florist_id": string }; Returns: number
                           },
"florist_today":
{ Args: { "p_florist_id": string }; Returns: string
                           },
"get_bouquets_today":
{ Args: { "p_florist_id": string }; Returns: {
              "available": boolean,"description": string,"enabled_today": boolean,"id": string,"max_qty": number,"name": string,"photo_url": string,"price": number,"recipe": Json,"sort": number
            }[]
                           },
"get_order_by_token":
{ Args: { "p_token": string }; Returns: Json
                           },
"get_slots":
{ Args: { "p_florist_id": string }; Returns: {
              "available": boolean,"date": string,"slot_end": string,"slot_start": string
            }[]
                           },
"get_storefront":
{ Args: { "p_slug": string }; Returns: Json
                           },
"get_team":
{ Args: { "p_florist_id": string }; Returns: {
              "email": string,"full_name": string,"joined_at": string,"membership_id": string,"pending": boolean,"role": Database["public"]['Enums']["member_role"],"user_id": string
            }[]
                           },
"place_order":
{ Args: { "p_florist_id": string,"p_order": Json }; Returns: Json
                           },
"random_token":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"resolve_domain":
{ Args: { "p_hostname": string }; Returns: string
                           },
"save_bouquet":
{ Args: { "p_bouquet": Json,"p_florist_id": string,"p_id"?: string,"p_recipe": Json }; Returns: string
                           },
"save_opening_hours":
{ Args: { "p_florist_id": string,"p_hours": Json }; Returns: number
                           },
"update_today_stock":
{ Args: { "p_available"?: number,"p_delta"?: number,"p_flower_id": string,"p_price"?: number }; Returns: Json
                           }
          }
          Enums: {
            "domain_type": "subdomain"|"custom","extra_category": "wrapping"|"ribbon"|"card"|"box"|"gift"|"other","florist_status": "active"|"suspended","fulfillment_type": "pickup"|"delivery","member_role": "owner"|"staff","notification_channel": "email"|"whatsapp_link"|"whatsapp_api","notification_status": "pending"|"sent"|"failed"|"skipped","order_item_kind": "bouquet"|"custom","order_status": "new"|"confirmed"|"preparing"|"ready"|"out_for_delivery"|"delivered"|"cancelled","payment_method": "cash"|"transfer"|"mercadopago","payment_status": "pending"|"receipt_uploaded"|"paid"|"refunded","stock_reason": "load"|"adjust"|"order"|"cancel","subscription_status": "trialing"|"active"|"past_due"|"canceled"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "domain_type": ["subdomain", "custom"],"extra_category": ["wrapping", "ribbon", "card", "box", "gift", "other"],"florist_status": ["active", "suspended"],"fulfillment_type": ["pickup", "delivery"],"member_role": ["owner", "staff"],"notification_channel": ["email", "whatsapp_link", "whatsapp_api"],"notification_status": ["pending", "sent", "failed", "skipped"],"order_item_kind": ["bouquet", "custom"],"order_status": ["new", "confirmed", "preparing", "ready", "out_for_delivery", "delivered", "cancelled"],"payment_method": ["cash", "transfer", "mercadopago"],"payment_status": ["pending", "receipt_uploaded", "paid", "refunded"],"stock_reason": ["load", "adjust", "order", "cancel"],"subscription_status": ["trialing", "active", "past_due", "canceled"]
          }
        }
} as const
