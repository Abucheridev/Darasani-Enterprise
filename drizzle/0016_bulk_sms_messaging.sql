CREATE TABLE IF NOT EXISTS sms_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  title varchar(140) NOT NULL,
  message varchar(1000) NOT NULL,
  audience varchar(24) NOT NULL CHECK (audience IN ('all', 'role')),
  target_role varchar(20),
  status varchar(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'queued', 'sending', 'sent', 'failed')),
  recipient_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((audience = 'role' AND target_role IN ('teacher', 'parent', 'student', 'school_admin')) OR (audience = 'all' AND target_role IS NULL))
);
CREATE INDEX IF NOT EXISTS sms_campaigns_school_created_idx ON sms_campaigns(school_id, created_at DESC);

CREATE TABLE IF NOT EXISTS sms_campaign_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES sms_campaigns(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  recipient_name varchar(160) NOT NULL,
  phone varchar(32) NOT NULL,
  role varchar(24) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'delivered', 'failed', 'skipped')),
  provider_message_id varchar(160),
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sms_campaign_recipients_campaign_idx ON sms_campaign_recipients(campaign_id, status);
CREATE INDEX IF NOT EXISTS sms_campaign_recipients_school_phone_idx ON sms_campaign_recipients(school_id, phone);
