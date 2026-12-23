"""Shared HMAC-signed bearer token helpers, used by every handler in this Lambda source
directory (auth_handler.py, ai_handler.py, storage_handler.py, feedback_handler.py all share
this CodeUri, so they can import this module directly).

Each token carries a role ("user" for the regular app passcode, "feedback-admin" for the
separate stakeholder passcode) baked into the signed payload, not just a bare expiry. This is
what gives the two passcodes real separation: a handler explicitly checks the role it expects,
so a stakeholder's feedback-review token cannot be replayed against the AI or storage routes,
and a regular nurse's app-login token cannot be used to read the feedback inbox.
"""
import base64
import hashlib
import hmac
import os
import time

AUTH_SECRET = os.environ.get("AUTH_SECRET", "")


def make_token(expires_at: int, role: str = "user") -> str:
    payload = f"{expires_at}:{role}"
    sig = hmac.new(AUTH_SECRET.encode(), payload.encode(), hashlib.sha256).hexdigest()
    raw = f"{payload}.{sig}"
    return base64.urlsafe_b64encode(raw.encode()).decode()


def verify_token(token: str, required_role: str = "user") -> bool:
    try:
        raw = base64.urlsafe_b64decode(token.encode()).decode()
        payload, sig = raw.rsplit(".", 1)
        expected = hmac.new(AUTH_SECRET.encode(), payload.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            return False
        expires_str, role = payload.split(":", 1)
        if int(expires_str) <= int(time.time()):
            return False
        return role == required_role
    except Exception:
        return False


def authed(event, required_role: str = "user") -> bool:
    headers = event.get("headers") or {}
    auth = headers.get("authorization") or headers.get("Authorization") or ""
    if not auth.lower().startswith("bearer "):
        return False
    return verify_token(auth[7:].strip(), required_role=required_role)
