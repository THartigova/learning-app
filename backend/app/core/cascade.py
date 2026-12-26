from sqlalchemy import delete, select
from sqlmodel import SQLModel

def purge(session, table, condition):
    for t in SQLModel.metadata.sorted_tables:
        if t is table:
            continue
        for fk in t.foreign_keys:
            if fk.column_table is table:
                sub = select(fk.column).where(condition)
                purge(session, t, fk.parent.in_(sub))

    session.exec(delete(table).where(condition))