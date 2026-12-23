"""Bedrock Converse proxy. Mirrors the shape of the Quick Suite `aiClient.invoke` /
`aiClient.prompt` calls the frontend code was originally written against, so the ported
frontend (ai.ts, sitiAi.ts, SelfAssessment.tsx, SelfLearning.tsx) needed only an import-line
change, not a rewrite: this handler accepts the same {modelId, messages, systemPrompt, tools,
inferenceConfig} shape and returns {content, stopReason} matching Bedrock Converse's own
`output.message.content` / `stopReason` fields, which is exactly what that frontend code
already expects and parses.

Requires a role="user" bearer token (the regular app passcode) -- see token_utils.py. A
feedback-admin token (the separate stakeholder passcode) is explicitly rejected here, so
reviewing feedback never grants AI access.
"""
import json
import os

import boto3

from common import respond
from token_utils import authed

DEFAULT_MODEL_ID = os.environ.get("BEDROCK_MODEL_ID", "au.anthropic.claude-sonnet-4-6")

bedrock = boto3.client("bedrock-runtime")


def _to_tool_config(tools):
    if not tools:
        return None
    return {
        "tools": [
            {
                "toolSpec": {
                    "name": t["name"],
                    "description": t.get("description", ""),
                    "inputSchema": {"json": t["inputSchema"]},
                }
            }
            for t in tools
        ]
    }


def handler(event, context):
    method = (event.get("requestContext", {}).get("http", {}) or {}).get("method", "POST")
    if method == "OPTIONS":
        return respond(204, {})
    if not authed(event, required_role="user"):
        return respond(401, {"error": "Your session has expired. Please log in again."})

    try:
        body = json.loads(event.get("body") or "{}")
    except Exception:
        return respond(400, {"error": "Invalid request body."})

    path = event.get("rawPath") or (event.get("requestContext", {}).get("http", {}) or {}).get("path", "")
    model_id = body.get("modelId") or DEFAULT_MODEL_ID

    try:
        if path.endswith("/prompt"):
            text = body.get("text", "")
            system_prompt = body.get("systemPrompt")
            kwargs = {
                "modelId": model_id,
                "messages": [{"role": "user", "content": [{"text": text}]}],
                "inferenceConfig": {"maxTokens": 500},
            }
            if system_prompt:
                kwargs["system"] = [{"text": system_prompt}]
            resp = bedrock.converse(**kwargs)
            out_text = "".join(b.get("text", "") for b in resp["output"]["message"]["content"])
            return respond(200, {"text": out_text})

        # /invoke
        messages = body.get("messages") or []
        system_prompt = body.get("systemPrompt")
        tools = body.get("tools")
        inference_config = body.get("inferenceConfig") or {}

        kwargs = {"modelId": model_id, "messages": messages}
        if system_prompt:
            kwargs["system"] = [{"text": system_prompt}]
        tool_config = _to_tool_config(tools)
        if tool_config:
            kwargs["toolConfig"] = tool_config
        if inference_config:
            kwargs["inferenceConfig"] = inference_config

        resp = bedrock.converse(**kwargs)
        return respond(200, {
            "content": resp["output"]["message"]["content"],
            "stopReason": resp.get("stopReason"),
        })
    except Exception as e:  # noqa: BLE001
        return respond(502, {"error": f"The model request failed: {e}"})
