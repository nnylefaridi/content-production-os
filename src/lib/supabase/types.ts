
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
            "agencies": {
                  Row: {
                    "automations_paused": boolean,"cal_link": string | null,"contract_template": string | null,"created_at": string,"id": string,"logo_path": string | null,"name": string,"payment_terms_days": number,"reply_to": string | null,"sender_email": string | null,"sender_name": string | null,"slug": string,"webhook_token": string,"welcome_message": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "automations_paused"?: boolean,"cal_link"?: string | null,"contract_template"?: string | null,"created_at"?: string,"id"?: string,"logo_path"?: string | null,"name": string,"payment_terms_days"?: number,"reply_to"?: string | null,"sender_email"?: string | null,"sender_name"?: string | null,"slug": string,"webhook_token"?: string,"welcome_message"?: string | null
                  }
                  Update: {
                    "automations_paused"?: boolean,"cal_link"?: string | null,"contract_template"?: string | null,"created_at"?: string,"id"?: string,"logo_path"?: string | null,"name"?: string,"payment_terms_days"?: number,"reply_to"?: string | null,"sender_email"?: string | null,"sender_name"?: string | null,"slug"?: string,"webhook_token"?: string,"welcome_message"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"client_users": {
                  Row: {
                    "agency_id": string,"client_id": string,"created_at": string,"email": string,"id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"client_id": string,"created_at"?: string,"email": string,"id"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "agency_id"?: string,"client_id"?: string,"created_at"?: string,"email"?: string,"id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "client_users_agency_id_client_id_fkey"
      columns: ["agency_id","client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["agency_id","id"]
    },{
      foreignKeyName: "client_users_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"clients": {
                  Row: {
                    "agency_id": string,"assets_location": string | null,"billing_day": number | null,"billing_email": string | null,"brand_voice": string | null,"challenge": string | null,"closed_at": string | null,"color": number,"competitors": string | null,"contact_name": string | null,"content_pillars": string | null,"contract_sent_at": string | null,"contract_signed_at": string | null,"country": string | null,"created_at": string,"email": string | null,"first_meeting_at": string | null,"handles": string | null,"id": string,"invoice_paid_at": string | null,"invoice_sent_at": string | null,"legal_name": string | null,"logo_path": string | null,"max_revisions": number | null,"monthly_retainer_cents": number | null,"more_details": string | null,"name": string,"notes": string | null,"onboarding_filled_at": string | null,"onboarding_sent_at": string | null,"onboarding_token": string,"owner_id": string | null,"package_id": string | null,"platforms": (string)[],"platforms_count": number | null,"posting_times": string | null,"posts_per_month": number | null,"slack_channel_id": string | null,"slack_channel_name": string | null,"source": string | null,"stage": string,"start_date": string | null,"stripe_customer_id": string | null,"stripe_schedule_id": string | null,"target_audience": string | null,"topics_to_avoid": string | null,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"assets_location"?: string | null,"billing_day"?: number | null,"billing_email"?: string | null,"brand_voice"?: string | null,"challenge"?: string | null,"closed_at"?: string | null,"color"?: number,"competitors"?: string | null,"contact_name"?: string | null,"content_pillars"?: string | null,"contract_sent_at"?: string | null,"contract_signed_at"?: string | null,"country"?: string | null,"created_at"?: string,"email"?: string | null,"first_meeting_at"?: string | null,"handles"?: string | null,"id"?: string,"invoice_paid_at"?: string | null,"invoice_sent_at"?: string | null,"legal_name"?: string | null,"logo_path"?: string | null,"max_revisions"?: number | null,"monthly_retainer_cents"?: number | null,"more_details"?: string | null,"name"?: string,"notes"?: string | null,"onboarding_filled_at"?: string | null,"onboarding_sent_at"?: string | null,"onboarding_token"?: string,"owner_id"?: string | null,"package_id"?: string | null,"platforms"?: (string)[],"platforms_count"?: number | null,"posting_times"?: string | null,"posts_per_month"?: number | null,"slack_channel_id"?: string | null,"slack_channel_name"?: string | null,"source"?: string | null,"stage"?: string,"start_date"?: string | null,"stripe_customer_id"?: string | null,"stripe_schedule_id"?: string | null,"target_audience"?: string | null,"topics_to_avoid"?: string | null,"website"?: string | null
                  }
                  Update: {
                    "agency_id"?: string,"assets_location"?: string | null,"billing_day"?: number | null,"billing_email"?: string | null,"brand_voice"?: string | null,"challenge"?: string | null,"closed_at"?: string | null,"color"?: number,"competitors"?: string | null,"contact_name"?: string | null,"content_pillars"?: string | null,"contract_sent_at"?: string | null,"contract_signed_at"?: string | null,"country"?: string | null,"created_at"?: string,"email"?: string | null,"first_meeting_at"?: string | null,"handles"?: string | null,"id"?: string,"invoice_paid_at"?: string | null,"invoice_sent_at"?: string | null,"legal_name"?: string | null,"logo_path"?: string | null,"max_revisions"?: number | null,"monthly_retainer_cents"?: number | null,"more_details"?: string | null,"name"?: string,"notes"?: string | null,"onboarding_filled_at"?: string | null,"onboarding_sent_at"?: string | null,"onboarding_token"?: string,"owner_id"?: string | null,"package_id"?: string | null,"platforms"?: (string)[],"platforms_count"?: number | null,"posting_times"?: string | null,"posts_per_month"?: number | null,"slack_channel_id"?: string | null,"slack_channel_name"?: string | null,"source"?: string | null,"stage"?: string,"start_date"?: string | null,"stripe_customer_id"?: string | null,"stripe_schedule_id"?: string | null,"target_audience"?: string | null,"topics_to_avoid"?: string | null,"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "clients_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "clients_agency_id_owner_id_fkey"
      columns: ["agency_id","owner_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["agency_id","id"]
    },{
      foreignKeyName: "clients_agency_id_package_id_fkey"
      columns: ["agency_id","package_id"]
isOneToOne: false
      referencedRelation: "packages"
      referencedColumns: ["agency_id","id"]
    }
                  ]
                },"content_items": {
                  Row: {
                    "agency_id": string,"assignee_id": string | null,"caption": string | null,"client_id": string | null,"created_at": string,"description": string | null,"format": string | null,"id": string,"internal_notes": string | null,"platforms": (string)[],"publish_date": string | null,"status": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"assignee_id"?: string | null,"caption"?: string | null,"client_id"?: string | null,"created_at"?: string,"description"?: string | null,"format"?: string | null,"id"?: string,"internal_notes"?: string | null,"platforms"?: (string)[],"publish_date"?: string | null,"status"?: string,"title"?: string
                  }
                  Update: {
                    "agency_id"?: string,"assignee_id"?: string | null,"caption"?: string | null,"client_id"?: string | null,"created_at"?: string,"description"?: string | null,"format"?: string | null,"id"?: string,"internal_notes"?: string | null,"platforms"?: (string)[],"publish_date"?: string | null,"status"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "content_items_agency_id_assignee_id_fkey"
      columns: ["agency_id","assignee_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["agency_id","id"]
    },{
      foreignKeyName: "content_items_agency_id_client_id_fkey"
      columns: ["agency_id","client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["agency_id","id"]
    },{
      foreignKeyName: "content_items_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"content_reviews": {
                  Row: {
                    "agency_id": string,"content_id": string,"created_at": string,"decision": string,"feedback": string | null,"id": string,"reviewer_email": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"content_id": string,"created_at"?: string,"decision": string,"feedback"?: string | null,"id"?: string,"reviewer_email": string
                  }
                  Update: {
                    "agency_id"?: string,"content_id"?: string,"created_at"?: string,"decision"?: string,"feedback"?: string | null,"id"?: string,"reviewer_email"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "content_reviews_agency_id_content_id_fkey"
      columns: ["agency_id","content_id"]
isOneToOne: false
      referencedRelation: "content_items"
      referencedColumns: ["agency_id","id"]
    },{
      foreignKeyName: "content_reviews_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"contract_events": {
                  Row: {
                    "agency_id": string,"at": string,"contract_id": string,"detail": string | null,"id": string,"kind": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"at"?: string,"contract_id": string,"detail"?: string | null,"id"?: string,"kind": string
                  }
                  Update: {
                    "agency_id"?: string,"at"?: string,"contract_id"?: string,"detail"?: string | null,"id"?: string,"kind"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "contract_events_agency_id_contract_id_fkey"
      columns: ["agency_id","contract_id"]
isOneToOne: false
      referencedRelation: "contracts"
      referencedColumns: ["agency_id","id"]
    }
                  ]
                },"contracts": {
                  Row: {
                    "agency_id": string,"body": string | null,"client_id": string,"created_at": string,"decline_reason": string | null,"document_id": string | null,"id": string,"monthly_retainer_cents": number,"name": string,"provider": string | null,"sandbox_token": string | null,"sent_at": string | null,"sent_to": string | null,"signed_at": string | null,"signer_name": string | null,"signing_url": string | null,"status": string,"terms": NonNullable<Json>,"view_token": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"body"?: string | null,"client_id": string,"created_at"?: string,"decline_reason"?: string | null,"document_id"?: string | null,"id"?: string,"monthly_retainer_cents": number,"name": string,"provider"?: string | null,"sandbox_token"?: string | null,"sent_at"?: string | null,"sent_to"?: string | null,"signed_at"?: string | null,"signer_name"?: string | null,"signing_url"?: string | null,"status"?: string,"terms"?: NonNullable<Json>,"view_token"?: string
                  }
                  Update: {
                    "agency_id"?: string,"body"?: string | null,"client_id"?: string,"created_at"?: string,"decline_reason"?: string | null,"document_id"?: string | null,"id"?: string,"monthly_retainer_cents"?: number,"name"?: string,"provider"?: string | null,"sandbox_token"?: string | null,"sent_at"?: string | null,"sent_to"?: string | null,"signed_at"?: string | null,"signer_name"?: string | null,"signing_url"?: string | null,"status"?: string,"terms"?: NonNullable<Json>,"view_token"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "contracts_agency_id_client_id_fkey"
      columns: ["agency_id","client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["agency_id","id"]
    },{
      foreignKeyName: "contracts_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"email_log": {
                  Row: {
                    "agency_id": string | null,"client_id": string | null,"created_at": string,"dedupe_key": string | null,"id": string,"kind": string,"provider": string,"subject": string,"to_email": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id"?: string | null,"client_id"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"id"?: string,"kind": string,"provider": string,"subject": string,"to_email": string
                  }
                  Update: {
                    "agency_id"?: string | null,"client_id"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"id"?: string,"kind"?: string,"provider"?: string,"subject"?: string,"to_email"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "email_log_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "email_log_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    }
                  ]
                },"event_runs": {
                  Row: {
                    "event_id": string,"finished_at": string,"handler": string,"result": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "event_id": string,"finished_at"?: string,"handler": string,"result"?: string | null
                  }
                  Update: {
                    "event_id"?: string,"finished_at"?: string,"handler"?: string,"result"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_runs_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "agency_id": string,"attempts": number,"client_id": string | null,"created_at": string,"entity_id": string | null,"error": string | null,"id": string,"locked_until": string | null,"next_attempt_at": string,"payload": NonNullable<Json>,"processed_at": string | null,"status": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"attempts"?: number,"client_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"error"?: string | null,"id"?: string,"locked_until"?: string | null,"next_attempt_at"?: string,"payload"?: NonNullable<Json>,"processed_at"?: string | null,"status"?: string,"type": string
                  }
                  Update: {
                    "agency_id"?: string,"attempts"?: number,"client_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"error"?: string | null,"id"?: string,"locked_until"?: string | null,"next_attempt_at"?: string,"payload"?: NonNullable<Json>,"processed_at"?: string | null,"status"?: string,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "agency_id": string,"amount_cents": number,"client_id": string | null,"created_at": string,"id": string,"name": string,"receipt_path": string | null,"spent_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"amount_cents"?: number,"client_id"?: string | null,"created_at"?: string,"id"?: string,"name"?: string,"receipt_path"?: string | null,"spent_on"?: string
                  }
                  Update: {
                    "agency_id"?: string,"amount_cents"?: number,"client_id"?: string | null,"created_at"?: string,"id"?: string,"name"?: string,"receipt_path"?: string | null,"spent_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_agency_id_client_id_fkey"
      columns: ["agency_id","client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["agency_id","id"]
    },{
      foreignKeyName: "expenses_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"files": {
                  Row: {
                    "agency_id": string,"content_id": string,"cover_path": string | null,"created_at": string,"id": string,"mime": string | null,"name": string,"path": string,"seconds": number | null,"size": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"content_id": string,"cover_path"?: string | null,"created_at"?: string,"id"?: string,"mime"?: string | null,"name": string,"path": string,"seconds"?: number | null,"size"?: number | null
                  }
                  Update: {
                    "agency_id"?: string,"content_id"?: string,"cover_path"?: string | null,"created_at"?: string,"id"?: string,"mime"?: string | null,"name"?: string,"path"?: string,"seconds"?: number | null,"size"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "files_agency_id_content_id_fkey"
      columns: ["agency_id","content_id"]
isOneToOne: false
      referencedRelation: "content_items"
      referencedColumns: ["agency_id","id"]
    },{
      foreignKeyName: "files_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"integrations": {
                  Row: {
                    "agency_id": string,"provider": string,"public_info": NonNullable<Json>,"secret": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"provider": string,"public_info"?: NonNullable<Json>,"secret": string,"updated_at"?: string
                  }
                  Update: {
                    "agency_id"?: string,"provider"?: string,"public_info"?: NonNullable<Json>,"secret"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "integrations_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"invoices": {
                  Row: {
                    "agency_id": string,"amount_cents": number,"client_id": string | null,"contract_id": string | null,"created_at": string,"due_on": string | null,"email": string | null,"hosted_url": string | null,"id": string,"installment": number | null,"issued_on": string,"kind": string,"name": string,"paid_at": string | null,"pdf_url": string | null,"period_on": string | null,"provider": string | null,"sandbox_token": string | null,"status": string,"stripe_invoice_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"amount_cents"?: number,"client_id"?: string | null,"contract_id"?: string | null,"created_at"?: string,"due_on"?: string | null,"email"?: string | null,"hosted_url"?: string | null,"id"?: string,"installment"?: number | null,"issued_on"?: string,"kind"?: string,"name"?: string,"paid_at"?: string | null,"pdf_url"?: string | null,"period_on"?: string | null,"provider"?: string | null,"sandbox_token"?: string | null,"status"?: string,"stripe_invoice_id"?: string | null
                  }
                  Update: {
                    "agency_id"?: string,"amount_cents"?: number,"client_id"?: string | null,"contract_id"?: string | null,"created_at"?: string,"due_on"?: string | null,"email"?: string | null,"hosted_url"?: string | null,"id"?: string,"installment"?: number | null,"issued_on"?: string,"kind"?: string,"name"?: string,"paid_at"?: string | null,"pdf_url"?: string | null,"period_on"?: string | null,"provider"?: string | null,"sandbox_token"?: string | null,"status"?: string,"stripe_invoice_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_agency_id_client_id_fkey"
      columns: ["agency_id","client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["agency_id","id"]
    },{
      foreignKeyName: "invoices_agency_id_contract_id_fkey"
      columns: ["agency_id","contract_id"]
isOneToOne: false
      referencedRelation: "contracts"
      referencedColumns: ["agency_id","id"]
    },{
      foreignKeyName: "invoices_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"meetings": {
                  Row: {
                    "agency_id": string,"cal_uid": string | null,"call_url": string | null,"client_id": string | null,"created_at": string,"ends_at": string | null,"id": string,"name": string,"notes": string | null,"starts_at": string | null,"status": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"cal_uid"?: string | null,"call_url"?: string | null,"client_id"?: string | null,"created_at"?: string,"ends_at"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"starts_at"?: string | null,"status"?: string,"type"?: string
                  }
                  Update: {
                    "agency_id"?: string,"cal_uid"?: string | null,"call_url"?: string | null,"client_id"?: string | null,"created_at"?: string,"ends_at"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"starts_at"?: string | null,"status"?: string,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meetings_agency_id_client_id_fkey"
      columns: ["agency_id","client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["agency_id","id"]
    },{
      foreignKeyName: "meetings_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"members": {
                  Row: {
                    "agency_id": string,"created_at": string,"email": string,"id": string,"name": string,"photo_path": string | null,"role": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"created_at"?: string,"email": string,"id"?: string,"name"?: string,"photo_path"?: string | null,"role"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "agency_id"?: string,"created_at"?: string,"email"?: string,"id"?: string,"name"?: string,"photo_path"?: string | null,"role"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "members_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"notices": {
                  Row: {
                    "agency_id": string,"created_at": string,"detail": string | null,"event_id": string,"id": string,"link": string,"member_id": string,"read_at": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"created_at"?: string,"detail"?: string | null,"event_id": string,"id"?: string,"link": string,"member_id": string,"read_at"?: string | null,"title": string
                  }
                  Update: {
                    "agency_id"?: string,"created_at"?: string,"detail"?: string | null,"event_id"?: string,"id"?: string,"link"?: string,"member_id"?: string,"read_at"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notices_agency_id_member_id_fkey"
      columns: ["agency_id","member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["agency_id","id"]
    },{
      foreignKeyName: "notices_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"onboarding_submissions": {
                  Row: {
                    "agency_id": string,"answers": NonNullable<Json>,"client_id": string,"id": string,"submitted_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"answers": NonNullable<Json>,"client_id": string,"id"?: string,"submitted_at"?: string
                  }
                  Update: {
                    "agency_id"?: string,"answers"?: NonNullable<Json>,"client_id"?: string,"id"?: string,"submitted_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "onboarding_submissions_agency_id_client_id_fkey"
      columns: ["agency_id","client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["agency_id","id"]
    },{
      foreignKeyName: "onboarding_submissions_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"packages": {
                  Row: {
                    "agency_id": string,"created_at": string,"description": string | null,"id": string,"max_revisions": number,"monthly_retainer_cents": number,"name": string,"platforms_count": number,"posts_per_month": number,"remainder_day": number | null,"upfront_percent": number
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"created_at"?: string,"description"?: string | null,"id"?: string,"max_revisions"?: number,"monthly_retainer_cents"?: number,"name"?: string,"platforms_count"?: number,"posts_per_month"?: number,"remainder_day"?: number | null,"upfront_percent"?: number
                  }
                  Update: {
                    "agency_id"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"max_revisions"?: number,"monthly_retainer_cents"?: number,"name"?: string,"platforms_count"?: number,"posts_per_month"?: number,"remainder_day"?: number | null,"upfront_percent"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "packages_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"posts": {
                  Row: {
                    "agency_id": string,"clicks": number,"client_id": string | null,"comments": number,"content_id": string | null,"created_at": string,"id": string,"impressions": number,"likes": number,"name": string,"platform": string,"publish_date": string | null,"reach": number,"saves": number,"shares": number,"status": string,"url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"clicks"?: number,"client_id"?: string | null,"comments"?: number,"content_id"?: string | null,"created_at"?: string,"id"?: string,"impressions"?: number,"likes"?: number,"name"?: string,"platform"?: string,"publish_date"?: string | null,"reach"?: number,"saves"?: number,"shares"?: number,"status"?: string,"url"?: string | null
                  }
                  Update: {
                    "agency_id"?: string,"clicks"?: number,"client_id"?: string | null,"comments"?: number,"content_id"?: string | null,"created_at"?: string,"id"?: string,"impressions"?: number,"likes"?: number,"name"?: string,"platform"?: string,"publish_date"?: string | null,"reach"?: number,"saves"?: number,"shares"?: number,"status"?: string,"url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "posts_agency_id_client_id_fkey"
      columns: ["agency_id","client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["agency_id","id"]
    },{
      foreignKeyName: "posts_agency_id_content_id_fkey"
      columns: ["agency_id","content_id"]
isOneToOne: false
      referencedRelation: "content_items"
      referencedColumns: ["agency_id","id"]
    },{
      foreignKeyName: "posts_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"sops": {
                  Row: {
                    "agency_id": string,"body": string | null,"created_at": string,"department": string | null,"done": boolean,"id": string,"name": string,"purpose": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"body"?: string | null,"created_at"?: string,"department"?: string | null,"done"?: boolean,"id"?: string,"name"?: string,"purpose"?: string | null
                  }
                  Update: {
                    "agency_id"?: string,"body"?: string | null,"created_at"?: string,"department"?: string | null,"done"?: boolean,"id"?: string,"name"?: string,"purpose"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "sops_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"subscriptions": {
                  Row: {
                    "active": boolean,"agency_id": string,"billing": string,"billing_interval": number,"cost_cents": number,"created_at": string,"id": string,"name": string,"renewal_date": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"agency_id": string,"billing"?: string,"billing_interval"?: number,"cost_cents"?: number,"created_at"?: string,"id"?: string,"name"?: string,"renewal_date"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"agency_id"?: string,"billing"?: string,"billing_interval"?: number,"cost_cents"?: number,"created_at"?: string,"id"?: string,"name"?: string,"renewal_date"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "agency_id": string,"assignee_id": string | null,"client_id": string | null,"content_id": string | null,"created_at": string,"due_date": string | null,"id": string,"name": string,"notes": string | null,"priority": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"assignee_id"?: string | null,"client_id"?: string | null,"content_id"?: string | null,"created_at"?: string,"due_date"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"priority"?: string,"status"?: string
                  }
                  Update: {
                    "agency_id"?: string,"assignee_id"?: string | null,"client_id"?: string | null,"content_id"?: string | null,"created_at"?: string,"due_date"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"priority"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_agency_id_assignee_id_fkey"
      columns: ["agency_id","assignee_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["agency_id","id"]
    },{
      foreignKeyName: "tasks_agency_id_client_id_fkey"
      columns: ["agency_id","client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["agency_id","id"]
    },{
      foreignKeyName: "tasks_agency_id_content_id_fkey"
      columns: ["agency_id","content_id"]
isOneToOne: false
      referencedRelation: "content_items"
      referencedColumns: ["agency_id","id"]
    },{
      foreignKeyName: "tasks_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"webhook_deliveries": {
                  Row: {
                    "agency_id": string,"attempts": number,"delivered_at": string | null,"endpoint_id": string,"error": string | null,"event_id": string,"id": string,"response_status": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"attempts"?: number,"delivered_at"?: string | null,"endpoint_id": string,"error"?: string | null,"event_id": string,"id"?: string,"response_status"?: number | null
                  }
                  Update: {
                    "agency_id"?: string,"attempts"?: number,"delivered_at"?: string | null,"endpoint_id"?: string,"error"?: string | null,"event_id"?: string,"id"?: string,"response_status"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "webhook_deliveries_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "webhook_deliveries_endpoint_id_fkey"
      columns: ["endpoint_id"]
isOneToOne: false
      referencedRelation: "webhook_endpoints"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "webhook_deliveries_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"webhook_endpoints": {
                  Row: {
                    "active": boolean,"agency_id": string,"created_at": string,"event_types": (string)[],"id": string,"secret": string,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"agency_id": string,"created_at"?: string,"event_types"?: (string)[],"id"?: string,"secret": string,"url": string
                  }
                  Update: {
                    "active"?: boolean,"agency_id"?: string,"created_at"?: string,"event_types"?: (string)[],"id"?: string,"secret"?: string,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "webhook_endpoints_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "advance_stage":
{ Args: { "p_client": string,"p_stage": string }; Returns: boolean
                           },
"claim_events":
{ Args: { "batch"?: number }; Returns: {
              "agency_id": string,
"attempts": number,
"client_id": string | null,
"created_at": string,
"entity_id": string | null,
"error": string | null,
"id": string,
"locked_until": string | null,
"next_attempt_at": string,
"payload": NonNullable<Json>,
"processed_at": string | null,
"status": string,
"type": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "events"
        isOneToOne: false
        isSetofReturn: true
      } },
"dashboard_stats":
{ Args: { "aid": string,"tz"?: string }; Returns: Json
                           },
"has_role":
{ Args: { "aid": string,"min_role"?: string }; Returns: boolean
                           },
"submit_review":
{ Args: { "p_client": string,"p_content": string,"p_decision": string,"p_email": string,"p_feedback": string }; Returns: boolean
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
            
          }
        }
} as const
