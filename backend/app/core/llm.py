import os
from functools import lru_cache

from dotenv import load_dotenv
from azure.identity import DefaultAzureCredential
from azure.ai.projects import AIProjectClient

import base64
import json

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

def ask_image(prompt: str, image: bytes, mime: str, instructions: str | None = None) -> str:
    b64 = base64.b64encode(image).decode()
    kwargs = {"instructions": instructions} if instructions else {}
    r = _client().responses.create(
        model=os.environ["FOUNDRY_MODEL"],
        input=[{
            "role": "user",
            "content": [
                {"type": "input_text", "text": prompt},
                {"type": "input_image", "image_url": f"data:{mime};base64,{b64}"},
            ],
        }],
        **kwargs,
    )
    return r.output_text

def ask_json(prompt: str, instructions: str | None = None):
    text = ask(prompt, instructions).strip()
    text = text.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
    return json.loads(text)