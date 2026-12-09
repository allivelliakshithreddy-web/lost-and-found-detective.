PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  student_id TEXT NOT NULL,
  department TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  is_demo INTEGER NOT NULL DEFAULT 0,
  is_suspended INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

CREATE TABLE IF NOT EXISTS lost_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  lost_datetime TEXT NOT NULL,
  last_known_location TEXT NOT NULL,
  image_path TEXT,
  distinctive_features TEXT,
  private_verification_notes TEXT,
  reward_info TEXT,
  structured_profile TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'analyzing', 'matched', 'verification_pending', 'recovered', 'closed', 'flagged')),
  is_demo INTEGER NOT NULL DEFAULT 0,
  is_flagged INTEGER NOT NULL DEFAULT 0,
  flag_reason TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_lost_items_user ON lost_items(user_id);
CREATE INDEX IF NOT EXISTS idx_lost_items_category ON lost_items(category);
CREATE INDEX IF NOT EXISTS idx_lost_items_status ON lost_items(status);

CREATE TABLE IF NOT EXISTS found_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  found_datetime TEXT NOT NULL,
  found_location TEXT NOT NULL,
  image_path TEXT,
  distinctive_characteristics TEXT,
  private_identifying_details TEXT,
  structured_profile TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'analyzing', 'matched', 'verification_pending', 'recovered', 'closed', 'flagged')),
  is_demo INTEGER NOT NULL DEFAULT 0,
  is_flagged INTEGER NOT NULL DEFAULT 0,
  flag_reason TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_found_items_user ON found_items(user_id);
CREATE INDEX IF NOT EXISTS idx_found_items_category ON found_items(category);
CREATE INDEX IF NOT EXISTS idx_found_items_status ON found_items(status);

CREATE TABLE IF NOT EXISTS image_analysis (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_type TEXT NOT NULL CHECK (item_type IN ('lost', 'found')),
  item_id INTEGER NOT NULL,
  image_path TEXT,
  object_type TEXT,
  main_color TEXT,
  brand TEXT,
  model_or_identifiers TEXT,
  shape_and_material TEXT,
  distinctive_features TEXT,
  observations TEXT,
  raw_json TEXT NOT NULL,
  analysis_mode TEXT NOT NULL CHECK (analysis_mode IN ('gemini_vision', 'fallback_metadata')),
  status TEXT NOT NULL DEFAULT 'completed',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_image_analysis_item ON image_analysis(item_type, item_id);

CREATE TABLE IF NOT EXISTS potential_matches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lost_item_id INTEGER NOT NULL REFERENCES lost_items(id) ON DELETE CASCADE,
  found_item_id INTEGER NOT NULL REFERENCES found_items(id) ON DELETE CASCADE,
  overall_score REAL NOT NULL,
  image_score REAL NOT NULL,
  description_score REAL NOT NULL,
  category_score REAL NOT NULL,
  location_score REAL NOT NULL,
  time_score REAL NOT NULL,
  weights_used TEXT NOT NULL,
  confidence_level TEXT NOT NULL CHECK (confidence_level IN ('Very Strong Match', 'Strong Match', 'Possible Match', 'Weak Match')),
  matching_characteristics TEXT NOT NULL,
  differences TEXT NOT NULL,
  explanation TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verification_requested', 'verified_passed', 'verified_failed', 'approved', 'rejected', 'suspicious', 'recovered')),
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(lost_item_id, found_item_id)
);

CREATE INDEX IF NOT EXISTS idx_matches_lost ON potential_matches(lost_item_id);
CREATE INDEX IF NOT EXISTS idx_matches_found ON potential_matches(found_item_id);
CREATE INDEX IF NOT EXISTS idx_matches_status ON potential_matches(status);

CREATE TABLE IF NOT EXISTS verification_questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL REFERENCES potential_matches(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  expected_answer_hint TEXT NOT NULL,
  question_order INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_vq_match ON verification_questions(match_id);

CREATE TABLE IF NOT EXISTS verification_responses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL REFERENCES potential_matches(id) ON DELETE CASCADE,
  claimant_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  answers_json TEXT NOT NULL,
  evaluation_score REAL NOT NULL DEFAULT 0,
  evaluation_notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'passed', 'failed')),
  reviewed_by_admin_id INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_vr_match ON verification_responses(match_id);
CREATE INDEX IF NOT EXISTS idx_vr_claimant ON verification_responses(claimant_user_id);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  related_item_type TEXT,
  related_item_id INTEGER,
  related_match_id INTEGER,
  is_read INTEGER NOT NULL DEFAULT 0,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);

CREATE TABLE IF NOT EXISTS agent_executions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workflow_run_id TEXT NOT NULL,
  agent_key TEXT NOT NULL CHECK (agent_key IN (
    'image_intelligence',
    'lost_item_analysis',
    'found_item_analysis',
    'intelligent_matching',
    'ownership_verification',
    'notification_recovery'
  )),
  agent_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Idle', 'Processing', 'Completed', 'Needs Attention', 'Failed')),
  assigned_task TEXT NOT NULL,
  trigger_event TEXT,
  item_type TEXT,
  item_id INTEGER,
  match_id INTEGER,
  input_summary TEXT,
  output_summary TEXT,
  output_payload TEXT,
  error_message TEXT,
  execution_mode TEXT NOT NULL DEFAULT 'fallback_metadata',
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT,
  duration_ms INTEGER,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_agent_exec_workflow ON agent_executions(workflow_run_id);
CREATE INDEX IF NOT EXISTS idx_agent_exec_key ON agent_executions(agent_key, created_at);

CREATE TABLE IF NOT EXISTS recovery_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL REFERENCES potential_matches(id) ON DELETE CASCADE,
  lost_item_id INTEGER NOT NULL REFERENCES lost_items(id) ON DELETE CASCADE,
  found_item_id INTEGER NOT NULL REFERENCES found_items(id) ON DELETE CASCADE,
  claimant_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  finder_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  approved_by_admin_id INTEGER REFERENCES users(id),
  handover_location TEXT,
  handover_notes TEXT,
  audit_trail TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_admin_approval' CHECK (status IN ('pending_admin_approval', 'approved_for_handover', 'recovered', 'rejected')),
  is_demo INTEGER NOT NULL DEFAULT 0,
  recovered_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_recovery_match ON recovery_records(match_id);
CREATE INDEX IF NOT EXISTS idx_recovery_status ON recovery_records(status);

CREATE TABLE IF NOT EXISTS system_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS handover_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL REFERENCES potential_matches(id) ON DELETE CASCADE,
  sender_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_handover_messages_match ON handover_messages(match_id, created_at);

