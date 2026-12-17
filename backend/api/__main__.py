"""Run the unified DewGuard Python backend API (`python -m backend.api`)."""

from __future__ import annotations

import os
from pathlib import Path

from backend.api.app import create_app


def main() -> None:
    port = int(os.environ.get("DEWGUARD_API_PORT", "8000"))
    host = os.environ.get("DEWGUARD_API_HOST", "127.0.0.1")
    storage = Path(__file__).resolve().parent.parent / ".data" / "dewguard_store.json"
    app = create_app(storage_path=storage)
    app.run(host=host, port=port, debug=False)


if __name__ == "__main__":
    main()
