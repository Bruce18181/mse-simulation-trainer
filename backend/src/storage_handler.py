"""Per-device key/value storage replacing Quick's private Page Storage
(putPrivateItem / getPrivateItem / listPrivateItems). Each browser gets a random device ID
(frontend: storageClient.ts, header X-Device-Id) which becomes part of the DynamoDB partition
key, so one device's quiz/practice/assessment history never mixes with another's -- the same
isolation guarantee the original app had via the signed-in Quick user, just device-scoped
instead of account-scoped since this standalone deployment has no per-person accounts.

Requires a role="user" bearer token (the regular app passcode) -- see token_utils.py. A
feedback-admin token (the separate stakeholder passcode) is explicitly rejected here.
"""
import json
import os
import time

import boto3
from boto3.dynamodb.conditions import Key

from common import respond
from token_utils import authed

TABLE_NAME = os.environ.get("RECORDS_TABLE", "")

dynamodb = boto3.resource("dynamodb")
table = dynamodb.Table(TABLE_NAME)


def _device_id(event) -> str:
    headers = event.get("headers") or {}
    return headers.get("x-device-id") or headers.get("X-Device-Id") or "unknown-device"


def handler(event, context):
    method = (event.get("requestContext", {}).get("http", {}) or {}).get("method", "GET")
    if method == "OPTIONS":
        return respond(204, {})
    if not authed(event, required_role="user"):
        return respond(401, {"error": "Your session has expired. Please log in again."})

    path = event.get("rawPath") or (event.get("requestContext", {}).get("http", {}) or {}).get("path", "")
    device_id = _device_id(event)
    qs = event.get("queryStringParameters") or {}

    try:
        if path.endswith("/put"):
            body = json.loads(event.get("body") or "{}")
            table_name = body.get("table")
            key = body.get("key")
            value = body.get("value")
            if not table_name or not key:
                return respond(400, {"error": "table and key are required."})
            table.put_item(Item={
                "pk": f"{table_name}#{device_id}",
                "sk": str(key),
                "value": value,
                "createdAt": int(time.time() * 1000),
            })
            return respond(200, {"success": True})

        if path.endswith("/get"):
            table_name = qs.get("table")
            key = qs.get("key")
            if not table_name or not key:
                return respond(400, {"error": "table and key are required."})
            res = table.get_item(Key={"pk": f"{table_name}#{device_id}", "sk": str(key)})
            item = res.get("Item")
            return respond(200, {"value": item["value"] if item else None})

        if path.endswith("/list"):
            table_name = qs.get("table")
            if not table_name:
                return respond(400, {"error": "table is required."})
            sort_order = (qs.get("sortOrder") or "ASC").upper()
            res = table.query(
                KeyConditionExpression=Key("pk").eq(f"{table_name}#{device_id}"),
                ScanIndexForward=(sort_order != "DESC"),
            )
            items = [{"value": it["value"]} for it in res.get("Items", [])]
            return respond(200, {"items": items})

        return respond(404, {"error": "Unknown storage route."})
    except Exception as e:  # noqa: BLE001
        return respond(502, {"error": f"Storage request failed: {e}"})
