ALTER TABLE lawyers ADD COLUMN login TEXT;
--> statement-breakpoint
ALTER TABLE lawyers ADD COLUMN password_hash TEXT;
--> statement-breakpoint
ALTER TABLE lawyers ADD COLUMN access_released_at INTEGER;
--> statement-breakpoint
CREATE TABLE clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  cpf TEXT NOT NULL DEFAULT '',
  birth_date TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address_zip TEXT NOT NULL DEFAULT '',
  address_street TEXT NOT NULL DEFAULT '',
  address_number TEXT NOT NULL DEFAULT '',
  address_complement TEXT NOT NULL DEFAULT '',
  address_district TEXT NOT NULL DEFAULT '',
  address_city TEXT NOT NULL DEFAULT '',
  address_uf TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
ALTER TABLE appointments ADD COLUMN client_id INTEGER REFERENCES clients(id);
--> statement-breakpoint
ALTER TABLE appointments ADD COLUMN client_birth_date TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE appointments ADD COLUMN client_address TEXT NOT NULL DEFAULT '';
