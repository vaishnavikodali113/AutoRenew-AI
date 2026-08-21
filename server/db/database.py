"""Database initialization and query helpers."""
import sqlite3
import os

_DB_PATH = os.path.join(os.path.dirname(__file__), "recovery.db")
_SCHEMA_PATH = os.path.join(os.path.dirname(__file__), "schema.sql")
_connection = None


def get_db() -> sqlite3.Connection:
    global _connection
    if _connection is None:
        _connection = sqlite3.connect(_DB_PATH, check_same_thread=False)
        _connection.row_factory = sqlite3.Row
        _connection.execute("PRAGMA journal_mode=WAL")
        _connection.execute("PRAGMA foreign_keys=ON")
        _init_schema(_connection)
    return _connection


def _init_schema(conn: sqlite3.Connection):
    with open(_SCHEMA_PATH, "r") as f:
        conn.executescript(f.read())
    conn.commit()


def query_all(sql: str, params: tuple = ()) -> list[dict]:
    rows = get_db().execute(sql, params).fetchall()
    return [dict(r) for r in rows]


def query_one(sql: str, params: tuple = ()) -> dict | None:
    row = get_db().execute(sql, params).fetchone()
    return dict(row) if row else None


def run(sql: str, params: tuple = ()):
    conn = get_db()
    conn.execute(sql, params)
    conn.commit()


def run_many(sql: str, params_list: list[tuple]):
    conn = get_db()
    conn.executemany(sql, params_list)
    conn.commit()


def insert(table: str, data: dict):
    keys = list(data.keys())
    placeholders = ", ".join(["?"] * len(keys))
    cols = ", ".join(keys)
    sql = f"INSERT INTO {table} ({cols}) VALUES ({placeholders})"
    conn = get_db()
    conn.execute(sql, tuple(data.values()))
    conn.commit()
