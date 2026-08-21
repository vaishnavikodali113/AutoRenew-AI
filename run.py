#!/usr/bin/env python3
"""Entry point — run the Recovery Suite server."""
from server.app import create_app

app = create_app()

if __name__ == "__main__":
    print("🚀 Recovery Suite running on http://localhost:3456")
    app.run(host="0.0.0.0", port=3456, debug=True, threaded=True)
