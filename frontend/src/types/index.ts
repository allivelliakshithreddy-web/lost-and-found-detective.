export type UserRole = 'student' | 'admin';

export interface User {
  id: number;
  full_name: string;
  email: string;
  student_id: string;
  department: string;
  phone_number: string;
  role: UserRole;
  is_demo?: number | boolean;
  is_suspended?: number | boolean;
  created_at: string;
}

export type ItemCategory =
  | 'Electronics'
  | 'Identity Cards'
  | 'Wallets and Money'
  | 'Books and Stationery'
  | 'Bags'
  | 'Clothing'
  | 'Accessories'
  | 'Other';

export const ITEM_CATEGORIES: ItemCategory[] = [
  'Electronics',
  'Identity Cards',
  'Wallets and Money',
  'Books and Stationery',
  'Bags',
  'Clothing',
  'Accessories',
  'Other',
];

export interface ImageAnalysisSummary {
  object_type: string;
  main_color: string;
  brand: string;
  model_or_identifiers: string;
  shape_and_material: string;
  distinctive_features: string[];
  observations?: string;
  analysis_mode: 'gemini_vision' | 'fallback_metadata';
}

export interface LostItem {
  id: number;
  item_type: 'lost';
  user_id?: number;
  item_name: string;
  category: ItemCategory;
  description: string;
  lost_datetime: string;
  last_known_location: string;
  image_path: string | null;
  distinctive_features?: string | null;
  private_verification_notes?: string | null;
  reward_info?: string | null;
  structured_profile?: Record<string, unknown> | null;
  status: string;
  is_demo: boolean;
  is_flagged?: boolean;
  created_at: string;
  image_analysis?: ImageAnalysisSummary | null;
}

export interface FoundItem {
  id: number;
  item_type: 'found';
  user_id?: number;
  item_name: string;
  category: ItemCategory;
  description: string;
  found_datetime: string;
  found_location: string;
  image_path: string | null;
  distinctive_characteristics?: string | null;
  structured_profile?: Record<string, unknown> | null;
  status: string;
  is_demo: boolean;
  is_flagged?: boolean;
  created_at: string;
  image_analysis?: ImageAnalysisSummary | null;
}

export type ConfidenceLevel = 'Very Strong Match' | 'Strong Match' | 'Possible Match' | 'Weak Match';

export interface PotentialMatch {
  id: number;
  lost_item_id: number;
  found_item_id: number;
  overall_score: number;
  image_score: number;
  description_score: number;
  category_score: number;
  location_score: number;
  time_score: number;
  weights_used: Record<string, number>;
  confidence_level: ConfidenceLevel;
  matching_characteristics: string[];
  differences: string[];
  explanation: string;
  status: string;
  is_demo: boolean;
  created_at: string;
  can_verify: boolean;
  lost_item: LostItem;
  found_item: FoundItem;
  verification_response?: {
    id: number;
    evaluation_score: number;
    evaluation_notes: string;
    status: 'pending' | 'passed' | 'failed';
    created_at: string;
  } | null;
}

export interface VerificationQuestion {
  id: number;
  match_id: number;
  question_text: string;
  question_order: number;
}

export type AgentStatus = 'Idle' | 'Processing' | 'Completed' | 'Needs Attention' | 'Failed';

export interface AgentCardState {
  agent_key: string;
  agent_name: string;
  role: string;
  status: AgentStatus;
  assigned_task: string;
  last_execution_time: string | null;
  execution_result: string;
  execution_mode: string;
  duration_ms: number | null;
  total_runs: number;
}

export interface AgentExecutionEvent {
  id: number;
  workflow_run_id: string;
  agent_key: string;
  agent_name: string;
  status: AgentStatus;
  assigned_task: string;
  trigger_event: string;
  item_type: string | null;
  item_id: number | null;
  match_id: number | null;
  input_summary: string | null;
  output_summary: string | null;
  output_payload: Record<string, unknown> | null;
  error_message: string | null;
  execution_mode: string;
  started_at: string;
  completed_at: string | null;
  duration_ms: number | null;
  is_demo: number;
}

export interface AppNotification {
  id: number;
  user_id: number;
  type: string;
  title: string;
  message: string;
  related_item_type: string | null;
  related_item_id: number | null;
  related_match_id: number | null;
  is_read: number;
  is_demo: number;
  created_at: string;
}

export interface RecoveryRecord {
  id: number;
  match_id: number;
  lost_item_id: number;
  found_item_id: number;
  lost_item_name: string;
  found_item_name: string;
  category: string;
  last_known_location: string;
  found_location: string;
  lost_image: string | null;
  found_image: string | null;
  claimant_name: string;
  claimant_email: string;
  claimant_student_id: string;
  finder_name: string;
  finder_email: string;
  overall_score: number;
  confidence_level: ConfidenceLevel;
  match_status: string;
  handover_location: string;
  handover_notes: string | null;
  audit_trail: Array<{ timestamp: string; actor: string; action: string }>;
  status: string;
  is_demo: number;
  recovered_at: string | null;
  created_at: string;
}
