import os
import ssl

from dotenv import load_dotenv
from sqlalchemy.engine import make_url
from sqlmodel import SQLModel, Session, create_engine

load_dotenv()

url = make_url(os.getenv("DATABASE_URL", "sqlite:///./app.db"))

if url.get_backend_name() == "postgresql":
    url = url.set(drivername="postgresql+pg8000", query={})
    connect_args = {"ssl_context": ssl.create_default_context()}

else:
    connect_args = {"check_same_thread": False}

engine = create_engine(url, connect_args=connect_args, pool_pre_ping=True)

def init_db():
    from app import models
    SQLModel.metadata.create_all(engine)

def get_session():
    with Session(engine) as session:
        yield session