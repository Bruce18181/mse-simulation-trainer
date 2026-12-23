"""Feedback submission + stakeholder review, gated by its own, separate passcode
(FEEDBACK_PASSCODE) from the app's own passcode (PASSCODE, in auth_handler.py).

- POST /api/feedback/login  - checks FEEDBACK_PASSCODE, issues a role="feedback-admin" token.
  Deliberately NOT the same role as the regular app login, so this token cannot be used
  against ai_handler.py or storage_handler.py (both require role="user").
- POST /api/feedback/submit - requires a role="user" token (i.e. someone already using the
  app under the regular passcode). Anyone using the app can leave feedback; a feedback-admin
  token cannot submit using this route either, since it does not carry role="user".
- GET  /api/feedback/list   - requires a role="feedback-admin" token. Lists every submission,
  newest first, regardless of which device/browser sent it.

All feedback is stored in the same shared RecordsTable under one fixed partition
pk="feedback"), unlike storage_handler.py's per-device partitions -- feedback is meant to be
read back in aggregate by stakeholders, not isolated per browser.
"""
import hmac
import json
import os
import time
import uuid

import boto3
from boto3.dynamodb.conditions import Key

from common import respond
from token_utils import authed, make_token

FEEDBACK_PASSCODE = os.environ.get("FEEDBACK_PASSCODE", "")
TABLE_NAME = os.environ.get("RECORDS_TABLE", "")
TOKEN_TTL_SECONDS = 24 * 60 * 60  # 1 day -- shorter-lived than the app login, since this is a
                                  # review session rather than a nurse's ongoing practice session
MAX_MESSAGE_LEN = 2000

dynamodb = boto3.resource("dynamodb")
table = dynamodb.Table(TABLE_NAME)


def handler(event, context):
    method = (event.get("requestContext", {}).get("http", {}) or {}).get("method", "POST")
    if method == "OPTIONS":
        return respond(204, {})

    path = event.get("rawPath") or (event.get("requestContext", {}).get("http", {}) or {}).get("path", "")

    try:
        if path.endswith("/login"):
            try:
                body = json.loads(event.get("body") or "{}")
            except Exception:
                return respond(400, {"error": "Invalid request body."})
            passcode = str(body.get("passcode", ""))
            if not FEEDBACK_PASSCODE or not hmac.compare_digest(passcode, FEEDBACK_PASSCODE):
                return respond(401, {"error": "Incorrect passcode."})
            expires_at = int(time.time()) + TOKEN_TTL_SECONDS
            token = make_token(expires_at, role="feedback-admin")
            return respond(200, {"token": token, "expiresAt": expires_at * 1000})

        if path.endswith("/submit"):
            if not authed(event, required_role="user"):
                return respond(401, {"error": "Your session has expired. Please log in again."})
            try:
                body = json.loads(event.get("body") or "{}")
            except Exception:
                return respond(400, {"error": "Invalid request body."})
            message = str(body.get("message", "")).strip()[:MAX_MESSAGE_LEN]
            if not message:
                return respond(400, {"error": "Please write a message before sending."})
            category = str(body.get("category", "")).strip()[:60] or "Other"
            rating = body.get("rating")
            rating = int(rating) if isinstance(rating, (int, float)) and 1 <= rating <= 5 else None
            name = str(body.get("name", "")).strip()[:120]
            page = str(body.get("page", "")).strip()[:200]
            now_ms = int(time.time() * 1000)
            item_id = uuid.uuid4().hex
            table.put_item(Item={
                "pk": "feedback",
                "sk": f"{now_ms}#{item_id}",
                "value": {
                    "id": item_id,
                    "message": message,
                    "category": category,
                    "rating": rating,
                    "name": name or None,
                    "page": page or None,
                    "submittedAt": now_ms,
                },
            })
            return respond(200, {"success": True})

        if path.endswith("/list"):
            if not authed(event, required_role="feedback-admin"):
                return respond(401, {"error": "Your review session has expired. Please log in again."})
            res = table.query(
                KeyConditionExpression=Key("pk").eq("feedback"),
                ScanIndexForward=False,
            )
            items = [it["value"] for it in res.get("Items", [])]
            return respond(200, {"items": items})

        return respond(404, {"error": "Unknown feedback route."})
    except Exception as e:  # noqa: BLE001
        return respond(502, {"error": f"Feedback request failed: {e}"})
