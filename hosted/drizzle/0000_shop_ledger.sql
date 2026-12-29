CREATE TABLE credits (
  owner TEXT NOT NULL, id TEXT NOT NULL, customer_id TEXT NOT NULL, customer TEXT NOT NULL,
  description TEXT NOT NULL, date TEXT NOT NULL, amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
  PRIMARY KEY(owner,id)
);
--> statement-breakpoint
CREATE INDEX customer_credits ON credits(owner,customer_id,date);
--> statement-breakpoint
CREATE TABLE payments (
  owner TEXT NOT NULL, id TEXT NOT NULL, reference TEXT NOT NULL, date TEXT NOT NULL,
  amount_paise INTEGER NOT NULL CHECK(amount_paise > 0), credit_id TEXT, note TEXT,
  PRIMARY KEY(owner,id), UNIQUE(owner,reference), FOREIGN KEY(owner,credit_id) REFERENCES credits(owner,id)
);
--> statement-breakpoint
CREATE INDEX credit_repayments ON payments(owner,credit_id);
--> statement-breakpoint
CREATE TABLE previews (
  owner TEXT NOT NULL, payment_id TEXT NOT NULL, id TEXT NOT NULL, expires INTEGER NOT NULL,
  note TEXT NOT NULL, candidates TEXT NOT NULL, PRIMARY KEY(owner,payment_id,id),
  FOREIGN KEY(owner,payment_id) REFERENCES payments(owner,id)
);
--> statement-breakpoint
CREATE INDEX preview_expiry ON previews(expires);
--> statement-breakpoint
CREATE TABLE ai_usage (
  owner TEXT PRIMARY KEY, day TEXT NOT NULL, used INTEGER NOT NULL
);
--> statement-breakpoint
CREATE VIEW credit_balances AS
SELECT c.*, c.amount_paise - COALESCE((SELECT SUM(p.amount_paise) FROM payments p
  WHERE p.owner=c.owner AND p.credit_id=c.id),0) AS balance_paise FROM credits c;
