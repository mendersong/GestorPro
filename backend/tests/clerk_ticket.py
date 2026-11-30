"""Dev helper: ensures the preview test user exists and prints a one-time sign-in ticket.
Usage: cd /app/backend && python tests/clerk_ticket.py  ->  open /sign-in?__clerk_ticket=<ticket>"""
import json
import os
import sys

import requests
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))
H = {"Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}", "User-Agent": "emergent-clerk-auth"}
EMAIL = "gestor+clerk_test@example.com"


def bapi(path, body=None, method="POST", params=None):
    return requests.request(method, "https://api.clerk.com/v1" + path, headers=H, json=body, params=params, timeout=20).json()


users = bapi("/users", method="GET", params={"email_address": EMAIL})
user = users[0] if users else bapi("/users", {"email_address": [EMAIL], "password": "Obras-Teste-2026!", "skip_password_checks": True, "first_name": "Gestor"})
out = {"ticket": bapi("/sign_in_tokens", {"user_id": user["id"], "expires_in_seconds": 3600})["token"]}
if "--jwt" in sys.argv:
    sess = bapi("/sessions", {"user_id": user["id"]})
    out["jwt"] = bapi(f"/sessions/{sess['id']}/tokens", {"expires_in_seconds": 3600})["jwt"]
print(json.dumps(out))
