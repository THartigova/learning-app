from pydantic import BaseModel, Field

class SubjectIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)

class SubjectOut(BaseModel):
    id: int
    name: str
    