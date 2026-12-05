import logging

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import DATABASE_URL

# pre_ping: a pooled connection the cloud database closed while idle is replaced instead of failing a request.
engine = create_engine(DATABASE_URL, pool_pre_ping=True,
                       connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {})

if DATABASE_URL.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def _fk_on(conn, _):
        conn.execute("PRAGMA foreign_keys=ON")

SessionLocal = sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    with SessionLocal() as s:
        yield s


def add_new_columns_and_indexes():
    """create_all never alters a table that exists. Add new nullable columns and new indexes in place, so a database
    made by an older build keeps working after a deploy. shortcut: no migrations; add Alembic before real data."""
    insp = inspect(engine)
    for t in Base.metadata.sorted_tables:
        if not insp.has_table(t.name):
            continue
        have = {c["name"] for c in insp.get_columns(t.name)}
        with engine.begin() as conn:
            for col in t.columns:
                if col.name not in have and col.nullable:
                    conn.execute(text(f"ALTER TABLE {t.name} ADD COLUMN {col.name} {col.type.compile(engine.dialect)}"))
        for ix in t.indexes:
            try:
                ix.create(engine, checkfirst=True)
            except Exception as e:  # e.g. old duplicate rows block a unique index: keep serving, say so in the log
                logging.getLogger("gtl").warning("index %s not created: %s", ix.name, e)
