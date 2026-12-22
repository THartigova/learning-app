import os
from functools import lru_cache

from dotenv import load_dotenv
from openai import AzureOpenAI

import base64
import json

load_dotenv()

@lru_cache
def _client() -> AzureOpenAI:
    endpoint = (
        os.environ.get("AZURE_OPENAI_ENDPOINT")
        or os.environ.get("FOUNDRY_ENDPOINT")
        or ""
    ).strip()
    api_key = (
        os.environ.get("AZURE_OPENAI_API_KEY")
        or os.environ.get("FOUNDRY_API_KEY")
        or ""
    ).strip()
    api_version = os.environ.get("AZURE_OPENAI_API_VERSION", "2025-04-01-preview").strip()

    if not endpoint:
        raise RuntimeError("Chybí AZURE_OPENAI_ENDPOINT nebo FOUNDRY_ENDPOINT.")
    if not api_key:
        raise RuntimeError("Chybí AZURE_OPENAI_API_KEY nebo FOUNDRY_API_KEY.")

    return AzureOpenAI(
        api_key=api_key,
        azure_endpoint=endpoint,
        api_version=api_version,
    )

def _model() -> str:
    return os.environ["FOUNDRY_MODEL"].strip()

def ask(prompt: str, instructions: str | None = None) -> str:
    kwargs = {}
    if instructions:
        kwargs["instructions"] = instructions

    response = _client().responses.create(
        model=_model(),
        input=prompt,
        **kwargs,
    )
    return response.output_text

def ask_image(prompt: str, image: bytes, mime: str, instructions: str | None = None) -> str:
    b64 = base64.b64encode(image).decode()
    kwargs = {"instructions": instructions} if instructions else {}
    r = _client().responses.create(
        model=_model(),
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