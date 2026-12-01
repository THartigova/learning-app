from datetime import date
from pydantic import BaseModel

class ExamIn(BaseModel):
    subject_id: int
    title: str
    topics: str = ""
    exam_date: date

class ExamOut(ExamIn):
    id: int