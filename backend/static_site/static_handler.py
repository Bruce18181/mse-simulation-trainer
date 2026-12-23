"""Serves the built frontend (frontend/dist, copied into backend/static_site/dist before
`sam build`) through the same API Gateway as the backend API -- so the whole app lives behind
one URL, with no Amplify or CloudFront dependency. SPA routing: any path with no matching file
falls back to index.html.
"""
import base64
import mimetypes
import os

DIST_DIR = os.path.join(os.path.dirname(__file__), "dist")

TEXT_EXTENSIONS = {".html", ".js", ".css", ".json", ".svg", ".txt", ".map"}


def _content_type(path: str) -> str:
    ctype, _ = mimetypes.guess_type(path)
    return ctype or "application/octet-stream"


def _read_file(path: str):
    is_text = os.path.splitext(path)[1].lower() in TEXT_EXTENSIONS
    mode = "r" if is_text else "rb"
    encoding = "utf-8" if is_text else None
    with open(path, mode, encoding=encoding) as f:
        return f.read(), is_text


def handler(event, context):
    raw_path = event.get("rawPath") or "/"
    rel_path = raw_path.lstrip("/") or "index.html"
    candidate = os.path.normpath(os.path.join(DIST_DIR, rel_path))

    # Guard against path traversal escaping DIST_DIR.
    if not candidate.startswith(os.path.normpath(DIST_DIR)):
        candidate = os.path.join(DIST_DIR, "index.html")

    if not os.path.isfile(candidate):
        candidate = os.path.join(DIST_DIR, "index.html")

    if not os.path.isfile(candidate):
        return {
            "statusCode": 500,
            "headers": {"Content-Type": "text/plain"},
            "body": "Frontend build not found. Did you copy frontend/dist into backend/static_site/dist before `sam build`?",
        }

    content, is_text = _read_file(candidate)
    headers = {"Content-Type": _content_type(candidate)}
    if is_text:
        return {"statusCode": 200, "headers": headers, "body": content}
    return {
        "statusCode": 200,
        "headers": headers,
        "body": base64.b64encode(content).decode("ascii"),
        "isBase64Encoded": True,
    }
