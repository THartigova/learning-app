import os
from functools import lru_cache

from dotenv import load_dotenv
from azure.identity import DefaultAzureCredential
from azure.ai.projects import AIProjectClient

load_dotenv()

@lru_cache
def _client():
    project = AIProjectClient(
        endpoint=os.environ["FOUNDRY_ENDPOINT"],
        credential=DefaultAzureCredential(),
    )
    return project.get_openai_client()

def ask(prompt: str, instructions: str | None = None) -> str:
    kwargs = {}
    if instructions:
        kwargs["instructions"] = instructions

    response = _client().responses.create(
        model=os.environ["FOUNDRY_MODEL"],
        input=prompt,
        **kwargs,
    )
    return response.output_text