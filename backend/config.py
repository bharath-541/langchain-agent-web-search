"""Read credentials on each request so .env edits do not need a restart."""
import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import dotenv_values

ROOT = Path(__file__).resolve().parents[1]


@dataclass(frozen=True)
class Settings:
    groq_api_key: str = field(default="", repr=False)
    firecrawl_api_key: str = field(default="", repr=False)
    groq_model: str = "openai/gpt-oss-120b"

    @classmethod
    def from_env(cls) -> "Settings":
        local = dotenv_values(ROOT / ".env")
        shared = dotenv_values(ROOT.parent / ".env")

        def value(name: str, default: str = "") -> str:
            return (os.getenv(name) or local.get(name) or shared.get(name) or default).strip()

        return cls(
            groq_api_key=value("GROQ_API_KEY"),
            firecrawl_api_key=value("FIRECRAWL_API_KEY"),
            groq_model=value("GROQ_MODEL", "openai/gpt-oss-120b"),
        )

    @property
    def missing(self) -> list[str]:
        return [name for name, key in [
            ("GROQ_API_KEY", self.groq_api_key),
            ("FIRECRAWL_API_KEY", self.firecrawl_api_key),
        ] if not key]
