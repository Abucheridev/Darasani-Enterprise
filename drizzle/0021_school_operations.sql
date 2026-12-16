-- School operations: asset register, maintenance tracking and visitor register.
CREATE TABLE school_facilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  asset_name varchar(180) NOT NULL,
  asset_tag varchar(80),
  category varchar(60) NOT NULL,
  location varchar(160),
  condition varchar(24) NOT NULL DEFAULT 'good' CHECK (condition IN ('excellent','good','fair','poor','out_of_service')),
  acquired_on date,
  notes text,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX school_facilities_school_tag_uidx ON school_facilities(school_id, asset_tag) WHERE asset_tag IS NOT NULL;
CREATE INDEX school_facilities_school_category_idx ON school_facilities(school_id, category);

CREATE TABLE school_maintenance_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  facility_id uuid REFERENCES school_facilities(id) ON DELETE SET NULL,
  title varchar(180) NOT NULL,
  description text NOT NULL,
  priority varchar(16) NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  status varchar(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','completed','cancelled')),
  reported_on date NOT NULL DEFAULT CURRENT_DATE,
  assigned_to uuid REFERENCES staff_profiles(id) ON DELETE SET NULL,
  completed_at timestamptz,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX school_maintenance_school_status_idx ON school_maintenance_requests(school_id, status, priority);

CREATE TABLE school_visitors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  visitor_name varchar(160) NOT NULL,
  phone varchar(32),
  organization varchar(160),
  purpose varchar(500) NOT NULL,
  person_visited varchar(160),
  check_in_at timestamptz NOT NULL DEFAULT now(),
  check_out_at timestamptz,
  recorded_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX school_visitors_school_checkin_idx ON school_visitors(school_id, check_in_at DESC);
