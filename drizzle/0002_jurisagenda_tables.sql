DROP TABLE IF EXISTS entries;
--> statement-breakpoint
CREATE TABLE lawyers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  oab TEXT NOT NULL,
  uf TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  city TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  specialties TEXT NOT NULL DEFAULT '[]',
  price_cents INTEGER NOT NULL DEFAULT 30000,
  suggested_price_cents INTEGER NOT NULL DEFAULT 30000,
  duration_min INTEGER NOT NULL DEFAULT 50,
  interval_min INTEGER NOT NULL DEFAULT 10,
  work_days TEXT NOT NULL DEFAULT '[1,2,3,4,5]',
  start_time TEXT NOT NULL DEFAULT '09:00',
  end_time TEXT NOT NULL DEFAULT '18:00',
  modality TEXT NOT NULL DEFAULT 'ambos',
  pix_key_type TEXT NOT NULL DEFAULT 'email',
  pix_key TEXT NOT NULL DEFAULT '',
  pix_holder TEXT NOT NULL DEFAULT '',
  bank_name TEXT NOT NULL DEFAULT '',
  bank_agency TEXT NOT NULL DEFAULT '',
  bank_account TEXT NOT NULL DEFAULT '',
  plan TEXT NOT NULL DEFAULT 'mensal',
  status TEXT NOT NULL DEFAULT 'teste',
  due_date TEXT,
  trial_end_date TEXT,
  contract_signed_at INTEGER,
  contract_version TEXT,
  rating_x10 INTEGER NOT NULL DEFAULT 49,
  reviews_count INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lawyer_id INTEGER NOT NULL REFERENCES lawyers(id),
  client_name TEXT NOT NULL,
  client_email TEXT NOT NULL,
  client_phone TEXT NOT NULL,
  client_cpf TEXT NOT NULL DEFAULT '',
  specialty TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  duration_min INTEGER NOT NULL DEFAULT 50,
  price_cents INTEGER NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'pix',
  payment_status TEXT NOT NULL DEFAULT 'aguardando',
  status TEXT NOT NULL DEFAULT 'agendada',
  case_description TEXT NOT NULL DEFAULT '',
  lgpd_accepted_at INTEGER,
  lgpd_version TEXT,
  receipt_number INTEGER,
  receipt_issued_at INTEGER,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE attachments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  appointment_id INTEGER NOT NULL REFERENCES appointments(id),
  kind TEXT NOT NULL,
  file_name TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  blob_key TEXT,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE blocks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lawyer_id INTEGER NOT NULL REFERENCES lawyers(id),
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
