-- Razorpay Subscription Recovery Suite — Database Schema

CREATE TABLE IF NOT EXISTS merchants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  business_type TEXT DEFAULT 'saas',
  monthly_recurring_revenue REAL DEFAULT 0,
  max_discount_pct REAL DEFAULT 15,
  max_grace_period_days INTEGER DEFAULT 7,
  discount_risk_threshold REAL DEFAULT 70,
  discount_ltv_threshold REAL DEFAULT 5000,
  fatigue_max_touches INTEGER DEFAULT 8,
  fatigue_window_days INTEGER DEFAULT 30,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS subscribers (
  id TEXT PRIMARY KEY,
  merchant_id TEXT NOT NULL,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT,
  tenure_months INTEGER DEFAULT 0,
  ltv REAL DEFAULT 0,
  engagement_score REAL DEFAULT 50,
  preferred_channel TEXT DEFAULT 'email',
  status TEXT DEFAULT 'active',
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (merchant_id) REFERENCES merchants(id)
);

CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  subscriber_id TEXT NOT NULL,
  last4 TEXT NOT NULL,
  network TEXT DEFAULT 'visa',
  issuing_bank TEXT,
  expiry_month INTEGER NOT NULL,
  expiry_year INTEGER NOT NULL,
  is_primary INTEGER DEFAULT 1,
  token_id TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (subscriber_id) REFERENCES subscribers(id)
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  subscriber_id TEXT NOT NULL,
  merchant_id TEXT NOT NULL,
  plan_name TEXT NOT NULL,
  plan_amount REAL NOT NULL,
  currency TEXT DEFAULT 'INR',
  billing_period TEXT DEFAULT 'monthly',
  status TEXT DEFAULT 'active',
  current_cycle INTEGER DEFAULT 1,
  total_cycles INTEGER DEFAULT 12,
  next_renewal_date TEXT NOT NULL,
  card_id TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (subscriber_id) REFERENCES subscribers(id),
  FOREIGN KEY (merchant_id) REFERENCES merchants(id),
  FOREIGN KEY (card_id) REFERENCES cards(id)
);

CREATE TABLE IF NOT EXISTS payment_attempts (
  id TEXT PRIMARY KEY,
  subscription_id TEXT NOT NULL,
  subscriber_id TEXT NOT NULL,
  amount REAL NOT NULL,
  currency TEXT DEFAULT 'INR',
  status TEXT NOT NULL,
  failure_reason TEXT,
  failure_code TEXT,
  card_id TEXT,
  attempt_number INTEGER DEFAULT 1,
  is_retry INTEGER DEFAULT 0,
  attempted_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (subscription_id) REFERENCES subscriptions(id),
  FOREIGN KEY (subscriber_id) REFERENCES subscribers(id)
);

CREATE TABLE IF NOT EXISTS risk_scores (
  id TEXT PRIMARY KEY,
  subscriber_id TEXT NOT NULL,
  subscription_id TEXT NOT NULL,
  score REAL NOT NULL,
  tier TEXT NOT NULL,
  factors TEXT NOT NULL,
  renewal_date TEXT NOT NULL,
  scored_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (subscriber_id) REFERENCES subscribers(id),
  FOREIGN KEY (subscription_id) REFERENCES subscriptions(id)
);

CREATE TABLE IF NOT EXISTS dunning_events (
  id TEXT PRIMARY KEY,
  subscriber_id TEXT NOT NULL,
  subscription_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  channel TEXT NOT NULL,
  template_id TEXT,
  message_preview TEXT,
  tone TEXT DEFAULT 'informational',
  discount_offered REAL DEFAULT 0,
  grace_period_days INTEGER DEFAULT 0,
  status TEXT DEFAULT 'sent',
  failure_stage INTEGER DEFAULT 1,
  segment TEXT,
  reasoning TEXT,
  sent_at TEXT DEFAULT (datetime('now')),
  responded_at TEXT,
  response_type TEXT,
  FOREIGN KEY (subscriber_id) REFERENCES subscribers(id)
);

CREATE TABLE IF NOT EXISTS card_updates (
  id TEXT PRIMARY KEY,
  subscriber_id TEXT NOT NULL,
  subscription_id TEXT NOT NULL,
  session_token TEXT,
  old_card_id TEXT,
  new_card_id TEXT,
  flow_state TEXT DEFAULT 'initiated',
  channel TEXT DEFAULT 'whatsapp',
  initiated_at TEXT DEFAULT (datetime('now')),
  authenticated_at TEXT,
  card_entered_at TEXT,
  tokenized_at TEXT,
  retry_attempted_at TEXT,
  completed_at TEXT,
  abandoned_at TEXT,
  retry_result TEXT,
  FOREIGN KEY (subscriber_id) REFERENCES subscribers(id)
);

CREATE TABLE IF NOT EXISTS agent_actions (
  id TEXT PRIMARY KEY,
  agent_name TEXT NOT NULL,
  subscriber_id TEXT,
  subscription_id TEXT,
  action_type TEXT NOT NULL,
  action_detail TEXT,
  reasoning TEXT,
  risk_score REAL,
  risk_tier TEXT,
  outcome TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS recovery_metrics (
  id TEXT PRIMARY KEY,
  merchant_id TEXT NOT NULL,
  date TEXT NOT NULL,
  total_renewals INTEGER DEFAULT 0,
  total_failures INTEGER DEFAULT 0,
  total_recovered INTEGER DEFAULT 0,
  revenue_at_risk REAL DEFAULT 0,
  revenue_recovered REAL DEFAULT 0,
  prevention_saves INTEGER DEFAULT 0,
  recovery_saves INTEGER DEFAULT 0,
  discount_cost REAL DEFAULT 0,
  avg_time_to_recovery REAL DEFAULT 0,
  churn_rate REAL DEFAULT 0,
  in_chat_completions INTEGER DEFAULT 0,
  in_chat_attempts INTEGER DEFAULT 0,
  FOREIGN KEY (merchant_id) REFERENCES merchants(id)
);

CREATE INDEX IF NOT EXISTS idx_subscribers_merchant ON subscribers(merchant_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_renewal ON subscriptions(next_renewal_date);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_payment_attempts_sub ON payment_attempts(subscription_id);
CREATE INDEX IF NOT EXISTS idx_risk_scores_subscriber ON risk_scores(subscriber_id);
CREATE INDEX IF NOT EXISTS idx_dunning_subscriber ON dunning_events(subscriber_id);
CREATE INDEX IF NOT EXISTS idx_agent_actions_agent ON agent_actions(agent_name);
CREATE INDEX IF NOT EXISTS idx_agent_actions_created ON agent_actions(created_at);
CREATE INDEX IF NOT EXISTS idx_recovery_metrics_date ON recovery_metrics(date);
