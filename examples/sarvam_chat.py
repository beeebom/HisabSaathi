import os
from pathlib import Path

from sarvamai import SarvamAI

key = os.environ.get("SARVAM_API_KEY", "").strip()
env_file = Path(__file__).resolve().parents[1] / ".env"
if not key and env_file.is_file():
    for line in env_file.read_text(encoding="utf-8-sig").splitlines():
        name, _, value = line.partition("=")
        if name.strip() == "SARVAM_API_KEY":
            key = value.strip()
            break

if not key:
    raise SystemExit("Paste your Sarvam API key after SARVAM_API_KEY= in .env.")

client = SarvamAI(api_subscription_key=key)
reply = client.chat.completions_v2(
    model="sarvam-105b-conversations",
    messages=[{"role": "user", "content": "Say hello in one short sentence."}],
    max_tokens=64,
)
print(reply.choices[0].message.content)
