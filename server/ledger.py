"""SQLite storage for the synthetic shop ledger."""

import sqlite3
from contextlib import closing


def connect(database):
    connection = sqlite3.connect(database)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def seed(database):
    with closing(connect(database)) as db, db:
        db.executescript("""
            BEGIN IMMEDIATE;
            CREATE TABLE IF NOT EXISTS customers (
                id TEXT PRIMARY KEY NOT NULL,
                name TEXT NOT NULL
            ) STRICT;
            CREATE TABLE IF NOT EXISTS credits (
                id TEXT PRIMARY KEY NOT NULL,
                customer_id TEXT NOT NULL REFERENCES customers(id),
                date TEXT NOT NULL,
                description TEXT NOT NULL,
                amount_paise INTEGER NOT NULL CHECK (amount_paise > 0)
            ) STRICT;
            CREATE TABLE IF NOT EXISTS payments (
                id TEXT PRIMARY KEY NOT NULL,
                source TEXT NOT NULL,
                external_reference TEXT NOT NULL,
                amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
                UNIQUE (source, external_reference)
            ) STRICT;
            CREATE TABLE IF NOT EXISTS allocations (
                payment_id TEXT PRIMARY KEY NOT NULL REFERENCES payments(id),
                credit_id TEXT NOT NULL REFERENCES credits(id),
                note TEXT NOT NULL
            ) STRICT;
            CREATE INDEX IF NOT EXISTS credits_by_customer ON credits(customer_id);
            CREATE INDEX IF NOT EXISTS allocations_by_credit ON allocations(credit_id);
            INSERT INTO customers VALUES ('cu1', 'Ramesh') ON CONFLICT(id) DO NOTHING;
            INSERT INTO credits VALUES ('cr1', 'cu1', '2026-12-26', 'Groceries', 50000)
                ON CONFLICT(id) DO NOTHING;
            INSERT INTO payments VALUES ('DEMO-042', 'sample', 'DEMO-042', 20000)
                ON CONFLICT(id) DO NOTHING;
        """)


def payment(database, payment_id):
    with closing(connect(database)) as db:
        row = db.execute("""
            SELECT p.id, p.amount_paise, p.source, c.customer_id
            FROM payments p
            LEFT JOIN allocations a ON a.payment_id = p.id
            LEFT JOIN credits c ON c.id = a.credit_id
            WHERE p.id = ?
        """, (payment_id,)).fetchone()
    if row is None:
        return None
    return {
        "id": row["id"],
        "amount_paise": row["amount_paise"],
        "sample": row["source"] == "sample",
        "status": "pending" if row["customer_id"] is None else "allocated",
        "customer_id": row["customer_id"],
    }


def balance(database, customer_id):
    with closing(connect(database)) as db:
        db.execute("BEGIN")
        customer = db.execute("SELECT name FROM customers WHERE id = ?", (customer_id,)).fetchone()
        if customer is None:
            return None
        entries = [dict(row) for row in db.execute("""
            SELECT c.id AS ref, c.description || ' on credit' AS label,
                   c.amount_paise AS delta_paise
            FROM credits c WHERE c.customer_id = :customer_id
            UNION ALL
            SELECT p.id, 'UPI repayment', -p.amount_paise
            FROM payments p
            JOIN allocations a ON a.payment_id = p.id
            JOIN credits c ON c.id = a.credit_id
            WHERE c.customer_id = :customer_id
        """, {"customer_id": customer_id})]
    return {
        "customer": customer["name"],
        "balance_paise": sum(entry["delta_paise"] for entry in entries),
        "entries": entries,
    }


def resolve_customer(database, name):
    with closing(connect(database)) as db:
        rows = db.execute("SELECT id FROM customers WHERE lower(name) = ? LIMIT 2", (name,)).fetchall()
    if len(rows) == 1:
        return {"state": "found", "customer_id": rows[0]["id"]}
    return {"state": "review", "message": "Ask about one customer's outstanding balance by name."}
