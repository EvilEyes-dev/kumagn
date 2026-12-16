/**
 * FICHIER GÉNÉRÉ — ne pas modifier à la main.
 *
 * Produit par `supabase gen types typescript` sur une base JETABLE à laquelle
 * les migrations du dépôt avaient été appliquées (jamais sur la base réelle).
 * À régénérer après toute nouvelle migration. Limite connue du générateur :
 * la nullabilité des retours de fonctions n est pas exprimée (voir services/).
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "asr_results": {
                  Row: {
                    "asr_hypothesis": string,"cer": number | null,"created_at": string,"id": number,"recording_id": string,"reference_text": string,"run_id": string,"wer": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "asr_hypothesis": string,"cer"?: number | null,"created_at"?: string,"id"?: never,"recording_id": string,"reference_text": string,"run_id": string,"wer"?: number | null
                  }
                  Update: {
                    "asr_hypothesis"?: string,"cer"?: number | null,"created_at"?: string,"id"?: never,"recording_id"?: string,"reference_text"?: string,"run_id"?: string,"wer"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "asr_results_recording_id_fkey"
      columns: ["recording_id"]
isOneToOne: false
      referencedRelation: "ml_eligible_recordings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "asr_results_recording_id_fkey"
      columns: ["recording_id"]
isOneToOne: false
      referencedRelation: "recordings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "asr_results_run_id_fkey"
      columns: ["run_id"]
isOneToOne: false
      referencedRelation: "asr_runs"
      referencedColumns: ["id"]
    }
                  ]
                },"asr_runs": {
                  Row: {
                    "created_at": string,"created_by": string,"decode_config": NonNullable<Json>,"id": string,"model_id": string,"model_revision": string | null,"notes": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string,"decode_config"?: NonNullable<Json>,"id"?: string,"model_id": string,"model_revision"?: string | null,"notes"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"decode_config"?: NonNullable<Json>,"id"?: string,"model_id"?: string,"model_revision"?: string | null,"notes"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "asr_runs_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "key": string,"name_fr": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"name_fr": string,"position": number
                  }
                  Update: {
                    "key"?: string,"name_fr"?: string,"position"?: number
                  }
                  Relationships: [
                    
                  ]
                },"challenges": {
                  Row: {
                    "concept_id": string | null,"id": string,"instruction_key": string,"is_active": boolean,"item_id": string | null,"language_code": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "concept_id"?: string | null,"id"?: string,"instruction_key"?: string,"is_active"?: boolean,"item_id"?: string | null,"language_code": string,"position": number
                  }
                  Update: {
                    "concept_id"?: string | null,"id"?: string,"instruction_key"?: string,"is_active"?: boolean,"item_id"?: string | null,"language_code"?: string,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "challenges_concept_id_fkey"
      columns: ["concept_id"]
isOneToOne: false
      referencedRelation: "concepts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "challenges_item_id_language_code_fkey"
      columns: ["item_id","language_code"]
isOneToOne: false
      referencedRelation: "linguistic_items"
      referencedColumns: ["id","language_code"]
    },{
      foreignKeyName: "challenges_language_code_fkey"
      columns: ["language_code"]
isOneToOne: false
      referencedRelation: "languages"
      referencedColumns: ["code"]
    }
                  ]
                },"companion_stages": {
                  Row: {
                    "label_fr": string,"min_xp": number,"stage": number
                  }
                  ComputedFields: never
                  Insert: {
                    "label_fr": string,"min_xp": number,"stage": number
                  }
                  Update: {
                    "label_fr"?: string,"min_xp"?: number,"stage"?: number
                  }
                  Relationships: [
                    
                  ]
                },"concepts": {
                  Row: {
                    "category_key": string | null,"gloss_fr": string,"id": string,"image_path": string | null,"key": string,"kind": Database["public"]['Enums']["item_kind"]
                  }
                  ComputedFields: never
                  Insert: {
                    "category_key"?: string | null,"gloss_fr": string,"id"?: string,"image_path"?: string | null,"key": string,"kind": Database["public"]['Enums']["item_kind"]
                  }
                  Update: {
                    "category_key"?: string | null,"gloss_fr"?: string,"id"?: string,"image_path"?: string | null,"key"?: string,"kind"?: Database["public"]['Enums']["item_kind"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "concepts_category_key_fkey"
      columns: ["category_key"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["key"]
    }
                  ]
                },"consent_events": {
                  Row: {
                    "consent_text_id": string,"created_at": string,"granted": boolean,"id": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consent_text_id": string,"created_at"?: string,"granted": boolean,"id"?: never,"user_id": string
                  }
                  Update: {
                    "consent_text_id"?: string,"created_at"?: string,"granted"?: boolean,"id"?: never,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "consent_events_consent_text_id_fkey"
      columns: ["consent_text_id"]
isOneToOne: false
      referencedRelation: "consent_texts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "consent_events_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"consent_texts": {
                  Row: {
                    "body_fr": string,"id": string,"is_current": boolean,"published_at": string,"scope": Database["public"]['Enums']["consent_scope"],"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body_fr": string,"id"?: string,"is_current"?: boolean,"published_at"?: string,"scope": Database["public"]['Enums']["consent_scope"],"version": string
                  }
                  Update: {
                    "body_fr"?: string,"id"?: string,"is_current"?: boolean,"published_at"?: string,"scope"?: Database["public"]['Enums']["consent_scope"],"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"contributions": {
                  Row: {
                    "audio_deleted_at": string | null,"audio_key": string,"challenge_id": string,"community_result": Database["public"]['Enums']["community_result"],"concept_id": string,"created_at": string,"duration_ms": number,"id": string,"is_demo": boolean,"item_id": string | null,"item_text": string | null,"language_code": string,"licence": string | null,"mime_type": string,"precheck": NonNullable<Json>,"size_bytes": number,"status": Database["public"]['Enums']["contribution_status"],"storage_path": string,"user_id": string,"withdrawn_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "audio_deleted_at"?: string | null,"audio_key": string,"challenge_id": string,"community_result"?: Database["public"]['Enums']["community_result"],"concept_id": string,"created_at"?: string,"duration_ms": number,"id"?: string,"is_demo": boolean,"item_id"?: string | null,"item_text"?: string | null,"language_code": string,"licence"?: string | null,"mime_type": string,"precheck": NonNullable<Json>,"size_bytes": number,"status"?: Database["public"]['Enums']["contribution_status"],"storage_path": string,"user_id": string,"withdrawn_at"?: string | null
                  }
                  Update: {
                    "audio_deleted_at"?: string | null,"audio_key"?: string,"challenge_id"?: string,"community_result"?: Database["public"]['Enums']["community_result"],"concept_id"?: string,"created_at"?: string,"duration_ms"?: number,"id"?: string,"is_demo"?: boolean,"item_id"?: string | null,"item_text"?: string | null,"language_code"?: string,"licence"?: string | null,"mime_type"?: string,"precheck"?: NonNullable<Json>,"size_bytes"?: number,"status"?: Database["public"]['Enums']["contribution_status"],"storage_path"?: string,"user_id"?: string,"withdrawn_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "contributions_challenge_id_language_code_fkey"
      columns: ["challenge_id","language_code"]
isOneToOne: false
      referencedRelation: "challenges"
      referencedColumns: ["id","language_code"]
    },{
      foreignKeyName: "contributions_concept_id_fkey"
      columns: ["concept_id"]
isOneToOne: false
      referencedRelation: "concepts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "contributions_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "linguistic_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "contributions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "contributions_user_id_language_code_fkey"
      columns: ["user_id","language_code"]
isOneToOne: false
      referencedRelation: "language_progress"
      referencedColumns: ["user_id","language_code"]
    },{
      foreignKeyName: "contributions_user_id_language_code_fkey"
      columns: ["user_id","language_code"]
isOneToOne: false
      referencedRelation: "my_language_progress"
      referencedColumns: ["user_id","language_code"]
    }
                  ]
                },"language_progress": {
                  Row: {
                    "language_code": string,"last_activity_at": string,"started_at": string,"user_id": string,"xp": number
                  }
                  ComputedFields: never
                  Insert: {
                    "language_code": string,"last_activity_at"?: string,"started_at"?: string,"user_id": string,"xp"?: number
                  }
                  Update: {
                    "language_code"?: string,"last_activity_at"?: string,"started_at"?: string,"user_id"?: string,"xp"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "language_progress_language_code_fkey"
      columns: ["language_code"]
isOneToOne: false
      referencedRelation: "languages"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "language_progress_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"languages": {
                  Row: {
                    "code": string,"name_fr": string,"sort_order": number,"status": Database["public"]['Enums']["language_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"name_fr": string,"sort_order"?: number,"status"?: Database["public"]['Enums']["language_status"]
                  }
                  Update: {
                    "code"?: string,"name_fr"?: string,"sort_order"?: number,"status"?: Database["public"]['Enums']["language_status"]
                  }
                  Relationships: [
                    
                  ]
                },"linguistic_items": {
                  Row: {
                    "concept_id": string,"created_at": string,"id": string,"language_code": string,"region": string | null,"source": string,"source_ref": string | null,"status": Database["public"]['Enums']["item_status"],"text": string,"validated_by_label": string | null,"validated_on": string | null,"variant_of": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "concept_id": string,"created_at"?: string,"id"?: string,"language_code": string,"region"?: string | null,"source": string,"source_ref"?: string | null,"status"?: Database["public"]['Enums']["item_status"],"text": string,"validated_by_label"?: string | null,"validated_on"?: string | null,"variant_of"?: string | null
                  }
                  Update: {
                    "concept_id"?: string,"created_at"?: string,"id"?: string,"language_code"?: string,"region"?: string | null,"source"?: string,"source_ref"?: string | null,"status"?: Database["public"]['Enums']["item_status"],"text"?: string,"validated_by_label"?: string | null,"validated_on"?: string | null,"variant_of"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "linguistic_items_concept_id_fkey"
      columns: ["concept_id"]
isOneToOne: false
      referencedRelation: "concepts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "linguistic_items_language_code_fkey"
      columns: ["language_code"]
isOneToOne: false
      referencedRelation: "languages"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "linguistic_items_variant_of_fkey"
      columns: ["variant_of"]
isOneToOne: false
      referencedRelation: "linguistic_items"
      referencedColumns: ["id"]
    }
                  ]
                },"official_decisions": {
                  Row: {
                    "contribution_id": string,"created_at": string,"decided_by": string | null,"decision": Database["public"]['Enums']["official_decision"],"id": number,"justification": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "contribution_id": string,"created_at"?: string,"decided_by"?: string | null,"decision": Database["public"]['Enums']["official_decision"],"id"?: never,"justification"?: string | null
                  }
                  Update: {
                    "contribution_id"?: string,"created_at"?: string,"decided_by"?: string | null,"decision"?: Database["public"]['Enums']["official_decision"],"id"?: never,"justification"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "official_decisions_contribution_id_fkey"
      columns: ["contribution_id"]
isOneToOne: false
      referencedRelation: "contributions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "official_decisions_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "active_language_code": string | null,"adult_attested_at": string | null,"created_at": string,"id": string,"is_demo": boolean,"pseudonym": string | null,"role": Database["public"]['Enums']["app_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "active_language_code"?: string | null,"adult_attested_at"?: string | null,"created_at"?: string,"id": string,"is_demo"?: boolean,"pseudonym"?: string | null,"role"?: Database["public"]['Enums']["app_role"]
                  }
                  Update: {
                    "active_language_code"?: string | null,"adult_attested_at"?: string | null,"created_at"?: string,"id"?: string,"is_demo"?: boolean,"pseudonym"?: string | null,"role"?: Database["public"]['Enums']["app_role"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_active_language_code_fkey"
      columns: ["active_language_code"]
isOneToOne: false
      referencedRelation: "languages"
      referencedColumns: ["code"]
    }
                  ]
                },"quiz_completions": {
                  Row: {
                    "challenge_id": string,"completed_on": string,"created_at": string,"id": string,"language_code": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "challenge_id": string,"completed_on"?: string,"created_at"?: string,"id"?: string,"language_code": string,"user_id": string
                  }
                  Update: {
                    "challenge_id"?: string,"completed_on"?: string,"created_at"?: string,"id"?: string,"language_code"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quiz_completions_challenge_id_language_code_fkey"
      columns: ["challenge_id","language_code"]
isOneToOne: false
      referencedRelation: "challenges"
      referencedColumns: ["id","language_code"]
    },{
      foreignKeyName: "quiz_completions_user_id_language_code_fkey"
      columns: ["user_id","language_code"]
isOneToOne: false
      referencedRelation: "language_progress"
      referencedColumns: ["user_id","language_code"]
    },{
      foreignKeyName: "quiz_completions_user_id_language_code_fkey"
      columns: ["user_id","language_code"]
isOneToOne: false
      referencedRelation: "my_language_progress"
      referencedColumns: ["user_id","language_code"]
    }
                  ]
                },"recordings": {
                  Row: {
                    "created_at": string,"duration_ms": number,"human_transcript": string | null,"id": string,"mime_type": string,"prompt_text": string,"sentence_id": string,"status": Database["public"]['Enums']["recording_status"],"storage_path": string,"transcribed_at": string | null,"transcribed_by": string | null,"user_id": string,"withdrawn_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"duration_ms": number,"human_transcript"?: string | null,"id": string,"mime_type": string,"prompt_text": string,"sentence_id": string,"status"?: Database["public"]['Enums']["recording_status"],"storage_path": string,"transcribed_at"?: string | null,"transcribed_by"?: string | null,"user_id": string,"withdrawn_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"duration_ms"?: number,"human_transcript"?: string | null,"id"?: string,"mime_type"?: string,"prompt_text"?: string,"sentence_id"?: string,"status"?: Database["public"]['Enums']["recording_status"],"storage_path"?: string,"transcribed_at"?: string | null,"transcribed_by"?: string | null,"user_id"?: string,"withdrawn_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "recordings_sentence_id_fkey"
      columns: ["sentence_id"]
isOneToOne: false
      referencedRelation: "sentences"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recordings_transcribed_by_fkey"
      columns: ["transcribed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recordings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"review_assignments": {
                  Row: {
                    "assigned_at": string,"contribution_id": string,"expires_at": string,"id": string,"reviewer_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_at"?: string,"contribution_id": string,"expires_at": string,"id"?: string,"reviewer_id": string
                  }
                  Update: {
                    "assigned_at"?: string,"contribution_id"?: string,"expires_at"?: string,"id"?: string,"reviewer_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_assignments_contribution_id_fkey"
      columns: ["contribution_id"]
isOneToOne: false
      referencedRelation: "contributions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_assignments_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "assignment_id": string,"contribution_id": string,"created_at": string,"id": string,"reason": Database["public"]['Enums']["review_reason"] | null,"reviewer_id": string,"verdict": Database["public"]['Enums']["review_verdict"]
                  }
                  ComputedFields: never
                  Insert: {
                    "assignment_id": string,"contribution_id": string,"created_at"?: string,"id"?: string,"reason"?: Database["public"]['Enums']["review_reason"] | null,"reviewer_id": string,"verdict": Database["public"]['Enums']["review_verdict"]
                  }
                  Update: {
                    "assignment_id"?: string,"contribution_id"?: string,"created_at"?: string,"id"?: string,"reason"?: Database["public"]['Enums']["review_reason"] | null,"reviewer_id"?: string,"verdict"?: Database["public"]['Enums']["review_verdict"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_assignment_id_fkey"
      columns: ["assignment_id"]
isOneToOne: true
      referencedRelation: "review_assignments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_contribution_id_fkey"
      columns: ["contribution_id"]
isOneToOne: false
      referencedRelation: "contributions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"sentences": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"prompt_text": string,"source": string | null,"translation_fr": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"prompt_text": string,"source"?: string | null,"translation_fr"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"prompt_text"?: string,"source"?: string | null,"translation_fr"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"upload_slots": {
                  Row: {
                    "audio_key": string,"challenge_id": string,"created_at": string,"expires_at": string,"language_code": string,"used_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "audio_key"?: string,"challenge_id": string,"created_at"?: string,"expires_at": string,"language_code": string,"used_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "audio_key"?: string,"challenge_id"?: string,"created_at"?: string,"expires_at"?: string,"language_code"?: string,"used_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "upload_slots_challenge_id_language_code_fkey"
      columns: ["challenge_id","language_code"]
isOneToOne: false
      referencedRelation: "challenges"
      referencedColumns: ["id","language_code"]
    },{
      foreignKeyName: "upload_slots_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "upload_slots_user_id_language_code_fkey"
      columns: ["user_id","language_code"]
isOneToOne: false
      referencedRelation: "language_progress"
      referencedColumns: ["user_id","language_code"]
    },{
      foreignKeyName: "upload_slots_user_id_language_code_fkey"
      columns: ["user_id","language_code"]
isOneToOne: false
      referencedRelation: "my_language_progress"
      referencedColumns: ["user_id","language_code"]
    }
                  ]
                },"validations": {
                  Row: {
                    "comment": string | null,"created_at": string,"decision": Database["public"]['Enums']["validation_decision"],"id": number,"recording_id": string,"transcript_snapshot": string,"validator_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "comment"?: string | null,"created_at"?: string,"decision": Database["public"]['Enums']["validation_decision"],"id"?: never,"recording_id": string,"transcript_snapshot": string,"validator_id"?: string | null
                  }
                  Update: {
                    "comment"?: string | null,"created_at"?: string,"decision"?: Database["public"]['Enums']["validation_decision"],"id"?: never,"recording_id"?: string,"transcript_snapshot"?: string,"validator_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "validations_recording_id_fkey"
      columns: ["recording_id"]
isOneToOne: false
      referencedRelation: "ml_eligible_recordings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "validations_recording_id_fkey"
      columns: ["recording_id"]
isOneToOne: false
      referencedRelation: "recordings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "validations_validator_id_fkey"
      columns: ["validator_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"xp_events": {
                  Row: {
                    "amount": number,"created_at": string,"id": number,"language_code": string,"source": Database["public"]['Enums']["xp_source"],"source_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"id"?: never,"language_code": string,"source": Database["public"]['Enums']["xp_source"],"source_id": string,"user_id": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"id"?: never,"language_code"?: string,"source"?: Database["public"]['Enums']["xp_source"],"source_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "xp_events_user_id_language_code_fkey"
      columns: ["user_id","language_code"]
isOneToOne: false
      referencedRelation: "language_progress"
      referencedColumns: ["user_id","language_code"]
    },{
      foreignKeyName: "xp_events_user_id_language_code_fkey"
      columns: ["user_id","language_code"]
isOneToOne: false
      referencedRelation: "my_language_progress"
      referencedColumns: ["user_id","language_code"]
    }
                  ]
                }
          }
          Views: {
            "ml_eligible_recordings": {
                  Row: {
                    "created_at": string,"duration_ms": number,"human_transcript": string | null,"id": string,"mime_type": string,"prompt_text": string,"storage_path": string
                  }
                  ComputedFields: never
                  Insert: {
                           "created_at"?: string | null,"duration_ms"?: number | null,"human_transcript"?: string | null,"id"?: string | null,"mime_type"?: string | null,"prompt_text"?: string | null,"storage_path"?: string | null
                         }
                        Update: {
                           "created_at"?: string | null,"duration_ms"?: number | null,"human_transcript"?: string | null,"id"?: string | null,"mime_type"?: string | null,"prompt_text"?: string | null,"storage_path"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"my_language_progress": {
                  Row: {
                    "companion_stage": number | null,"language_code": string,"language_name": string,"last_activity_at": string,"next_stage_xp": number | null,"started_at": string,"user_id": string,"xp": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "language_progress_language_code_fkey"
      columns: ["language_code"]
isOneToOne: false
      referencedRelation: "languages"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "language_progress_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "answer_quiz":
{ Args: { "p_challenge_id": string,"p_concept_id": string }; Returns: {
              "correct": boolean,"xp_awarded": number
            }[]
                           },
"attest_adult":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"audio_deletion_claim":
{ Args: { "p_limit"?: number }; Returns: {
              "deletion_id": number,"storage_path": string
            }[]
                           },
"audio_deletion_confirm":
{ Args: { "p_deletion_id": number,"p_error"?: string }; Returns: boolean
                           },
"audio_enqueue_orphans":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"begin_contribution":
{ Args: { "p_challenge_id": string }; Returns: {
              "audio_key": string,"expires_at": string,"upload_prefix": string
            }[]
                           },
"companion_stage":
{ Args: { "p_xp": number }; Returns: number
                           },
"create_recording":
{ Args: { "p_duration_ms": number,"p_mime_type": string,"p_recording_id": string,"p_sentence_id": string,"p_storage_path": string }; Returns: {
              "created_at": string,
"duration_ms": number,
"human_transcript": string | null,
"id": string,
"mime_type": string,
"prompt_text": string,
"sentence_id": string,
"status": Database["public"]['Enums']["recording_status"],
"storage_path": string,
"transcribed_at": string | null,
"transcribed_by": string | null,
"user_id": string,
"withdrawn_at": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "recordings"
        isOneToOne: true
        isSetofReturn: false
      } },
"decide_contribution":
{ Args: { "p_contribution_id": string,"p_decision": Database["public"]['Enums']["official_decision"],"p_justification"?: string }; Returns: {
              "contribution_id": string,
"created_at": string,
"decided_by": string | null,
"decision": Database["public"]['Enums']["official_decision"],
"id": number,
"justification": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "official_decisions"
        isOneToOne: true
        isSetofReturn: false
      } },
"linguist_queue":
{ Args: { "p_include_decided"?: boolean,"p_language_code": string }; Returns: {
              "community_result": Database["public"]['Enums']["community_result"],"concept_gloss": string,"concept_id": string,"contribution_id": string,"duration_ms": number,"image_path": string,"item_text": string,"language_code": string,"mime_type": string,"review_reasons": (Database["public"]['Enums']["review_reason"])[],"reviews_correct": number,"reviews_incorrect": number,"reviews_unsure": number,"status": Database["public"]['Enums']["contribution_status"],"storage_path": string,"submitted_on": string
            }[]
                           },
"my_contribution_decisions":
{ Args: Record<PropertyKey, never>; Returns: {
              "contribution_id": string,"decided_on": string,"decision": Database["public"]['Enums']["official_decision"],"justification": string
            }[]
                           },
"pseudonym_available":
{ Args: { "p_pseudonym": string }; Returns: boolean
                           },
"record_consent":
{ Args: { "p_consent_text_id": string,"p_granted": boolean }; Returns: undefined
                           },
"request_review":
{ Args: { "p_language_code": string }; Returns: {
              "assignment_id": string,"concept_gloss": string,"concept_id": string,"contribution_id": string,"expires_at": string,"image_path": string,"item_text": string,"storage_path": string
            }[]
                           },
"researcher_corpus":
{ Args: { "p_language_code"?: string }; Returns: {
              "concept_key": string,"contribution_id": string,"corpus_eligible": boolean,"duration_ms": number,"gloss_fr": string,"item_text": string,"language_code": string,"licence": string,"mime_type": string,"storage_path": string,"submitted_month": string,"training_consent_version": string
            }[]
                           },
"set_pseudonym":
{ Args: { "p_pseudonym": string }; Returns: string
                           },
"start_or_resume_language":
{ Args: { "p_language_code": string }; Returns: {
              "language_code": string,
"last_activity_at": string,
"started_at": string,
"user_id": string,
"xp": number
            }
                          SetofOptions: {
        from: "*"
        to: "language_progress"
        isOneToOne: true
        isSetofReturn: false
      } },
"submit_contribution":
{ Args: { "p_audio_key": string,"p_duration_ms": number,"p_precheck": Json }; Returns: {
              "audio_deleted_at": string | null,
"audio_key": string,
"challenge_id": string,
"community_result": Database["public"]['Enums']["community_result"],
"concept_id": string,
"created_at": string,
"duration_ms": number,
"id": string,
"is_demo": boolean,
"item_id": string | null,
"item_text": string | null,
"language_code": string,
"licence": string | null,
"mime_type": string,
"precheck": NonNullable<Json>,
"size_bytes": number,
"status": Database["public"]['Enums']["contribution_status"],
"storage_path": string,
"user_id": string,
"withdrawn_at": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "contributions"
        isOneToOne: true
        isSetofReturn: false
      } },
"submit_review":
{ Args: { "p_assignment_id": string,"p_reason"?: Database["public"]['Enums']["review_reason"],"p_verdict": Database["public"]['Enums']["review_verdict"] }; Returns: {
              "assignment_id": string,
"contribution_id": string,
"created_at": string,
"id": string,
"reason": Database["public"]['Enums']["review_reason"] | null,
"reviewer_id": string,
"verdict": Database["public"]['Enums']["review_verdict"]
            }
                          SetofOptions: {
        from: "*"
        to: "reviews"
        isOneToOne: true
        isSetofReturn: false
      } },
"submit_transcript":
{ Args: { "p_recording_id": string,"p_transcript": string }; Returns: undefined
                           },
"validate_recording":
{ Args: { "p_comment"?: string,"p_decision": Database["public"]['Enums']["validation_decision"],"p_recording_id": string }; Returns: undefined
                           },
"withdraw_contribution":
{ Args: { "p_contribution_id": string }; Returns: {
              "audio_deleted_at": string | null,
"audio_key": string,
"challenge_id": string,
"community_result": Database["public"]['Enums']["community_result"],
"concept_id": string,
"created_at": string,
"duration_ms": number,
"id": string,
"is_demo": boolean,
"item_id": string | null,
"item_text": string | null,
"language_code": string,
"licence": string | null,
"mime_type": string,
"precheck": NonNullable<Json>,
"size_bytes": number,
"status": Database["public"]['Enums']["contribution_status"],
"storage_path": string,
"user_id": string,
"withdrawn_at": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "contributions"
        isOneToOne: true
        isSetofReturn: false
      } },
"withdraw_recording":
{ Args: { "p_recording_id": string }; Returns: string
                           }
          }
          Enums: {
            "app_role": "contributor"|"validator"|"researcher","community_result": "pending"|"correct"|"incorrect"|"disputed"|"inconclusive"|"not_applicable"|"consent_withdrawn","consent_scope": "collection"|"ai_evaluation"|"training"|"publication"|"community_review"|"linguistic_review","contribution_status": "awaiting_review"|"awaiting_decision"|"accepted"|"rejected"|"rerecord_requested"|"variant_reported"|"withdrawn","item_kind": "word"|"sentence","item_status": "proposed"|"validated"|"retired","language_status": "available"|"in_preparation","official_decision": "accepted"|"rejected"|"rerecord_requested"|"variant_reported","recording_status": "recorded"|"transcribed"|"validated"|"rejected"|"withdrawn","review_reason": "inaudible"|"wrong_item"|"variant"|"inappropriate"|"other","review_verdict": "correct"|"incorrect"|"unsure","validation_decision": "validated"|"rejected","xp_source": "contribution"|"review"|"quiz"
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
  "public": {
          Enums: {
            "app_role": ["contributor", "validator", "researcher"],"community_result": ["pending", "correct", "incorrect", "disputed", "inconclusive", "not_applicable", "consent_withdrawn"],"consent_scope": ["collection", "ai_evaluation", "training", "publication", "community_review", "linguistic_review"],"contribution_status": ["awaiting_review", "awaiting_decision", "accepted", "rejected", "rerecord_requested", "variant_reported", "withdrawn"],"item_kind": ["word", "sentence"],"item_status": ["proposed", "validated", "retired"],"language_status": ["available", "in_preparation"],"official_decision": ["accepted", "rejected", "rerecord_requested", "variant_reported"],"recording_status": ["recorded", "transcribed", "validated", "rejected", "withdrawn"],"review_reason": ["inaudible", "wrong_item", "variant", "inappropriate", "other"],"review_verdict": ["correct", "incorrect", "unsure"],"validation_decision": ["validated", "rejected"],"xp_source": ["contribution", "review", "quiz"]
          }
        }
} as const
