"""Shared CORS headers and JSON response helper, reused by every handler in this Lambda
source directory.
"""
import json
import os
from decimal import Decimal

ALLOWED_ORIGIN = os.environ.get("ALLOWED_ORIGIN", "*")

CORS_HEADERS = {
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Headers": "Content-Type,Authorization,X-Device-Id",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
}


def _json_default(obj):
    # boto3's DynamoDB Table resource returns every stored number (e.g. feedback_handler.py's
    # "rating") as a Decimal, which json.dumps cannot serialize on its own. Convert to int when
    # the value is whole (the common case -- ratings, counts, timestamps), else float.
    if isinstance(obj, Decimal):
        return int(obj) if obj == obj.to_integral_value() else float(obj)
    raise TypeError(f"Object of type {type(obj).__name__} is not JSON serializable")


def respond(status, body):
    return {
        "statusCode": status,
        "headers": {**CORS_HEADERS, "Content-Type": "application/json"},
        "body": json.dumps(body, default=_json_default),
    }
