import os
from functools import lru_cache

from dotenv import load_dotenv
from openai import OpenAI

import base64
import json

load_dotenv()

@lru_cache
def _client() -> OpenAI:
    base_url = (
        os.environ.get("AZURE_OPENAI_ENDPOINT")
        or os.environ.get("FOUNDRY_ENDPOINT")
        or ""
    ).strip()
    api_key = (
        os.environ.get("AZURE_OPENAI_API_KEY")
        or os.environ.get("FOUNDRY_API_KEY")
        or ""
    ).strip()

    if not base_url:
        raise RuntimeError("Chybí AZURE_OPENAI_ENDPOINT nebo FOUNDRY_ENDPOINT.")
    if not api_key:
        raise RuntimeError("Chybí AZURE_OPENAI_API_KEY nebo FOUNDRY_API_KEY.")
    
    return OpenAI(
        base_url=base_url,
        api_key=api_key,
    )

def _model() -> str:
    return (os.environ.get("FOUNDRY_MODEL") or "gpt-5-mini").strip()

def ask(prompt: str, instructions: str | None = None) -> str:
    messages = []
    if instructions:
        messages.append({"role": "developer", "content": instructions})
    messages.append({"role": "user", "content": prompt})

    response = _client().chat.completions.create(
        model=_model(),
        messages=messages,
    )
    return response.choices[0].message.content or ""

def ask_image(prompt: str, image: bytes, mime: str, instructions: str | None = None) -> str:
    b64 = base64.b64encode(image).decode()
    messages = []
    if instructions:
        messages.append({"role": "developer", "content": instructions})
    messages.append({
        "role": "user",
        "content": [
            {"type": "text", "text": prompt},
            {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}},
        ],
    })

    r = _client().chat.completions.create(
        model=_model(),
        messages=messages,
    )
    return r.choices[0].message.content or ""

def ask_json(prompt: str, instructions: str | None = None):
    text = ask(prompt, instructions).strip()
    text = text.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
    return json.loads(text)