from pydantic import BaseModel, Field

class MaterialIn(BaseModel):
    subject_id: int
    title: str = Field(min_length=1, max_length=120)
    text: str = Field(min_length=20, max_length=30000)

class MaterialOut(BaseModel):
    id: int
    subject_id: int
    title: str
    chars: int