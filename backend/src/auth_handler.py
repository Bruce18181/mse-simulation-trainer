"""Shared-passcode login for the app itself: checks the passcode against the PASSCODE env
var and, on success, issues a signed, time-limited bearer token with role="user" (see
token_utils.py). ai_handler.py and storage_handler.py require exactly this role, so a token
from here can never be used to read the feedback inbox (that needs a role="feedback-admin"
token from feedback_handler.py's separate login, behind a completely different passcode).
"""
import hmac
import json
import os
import time

from common import respond
from token_utils import make_token

PASSCODE = os.environ.get("PASSCODE", "")
TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60  # 7 days


def handler(event, context):
    method = (event.get("requestContext", {}).get("http", {}) or {}).get("method", "POST")
    if method == "OPTIONS":
        return respond(204, {})
    try:
        body = json.loads(event.get("body") or "{}")
    except Exception:
        return respond(400, {"error": "Invalid request body."})

    passcode = str(body.get("passcode", ""))
    if not PASSCODE or not hmac.compare_digest(passcode, PASSCODE):
        return respond(401, {"error": "Incorrect passcode."})

    expires_at = int(time.time()) + TOKEN_TTL_SECONDS
    token = make_token(expires_at, role="user")
    return respond(200, {"token": token, "expiresAt": expires_at * 1000})
