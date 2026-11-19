import os
from dotenv import load_dotenv
from azure.identity import DefaultAzureCredential
from azure.ai.projects import AIProjectClient

load_dotenv()

project = AIProjectClient(
    endpoint=os.environ["FOUNDRY_ENDPOINT"],
    credential=DefaultAzureCredential(),
)
client = project.get_openai_client()

response = client.responses.create(
    model=os.environ["FOUNDRY_MODEL"],
    input="Řekni jednou větou, zajímavost o nohou.",
)
print(response.output_text)