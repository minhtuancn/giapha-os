# Deployment Guide

## Production environment

Copy `.env.production.example` to `.env` on the production host and replace every placeholder with a strong, unique production value. Keep `.env` outside version control.

`AI_CONFIG_SECRET` is required to encrypt per-family AI and grave-marker OCR configuration. OCR reuses `AI_CONFIG_SECRET`; do not configure a separate `OCR_CONFIG_SECRET`. Generate it with `openssl rand -hex 32` and retain it securely. Changing it makes previously encrypted provider keys unreadable until they are configured again.

## Grave-marker OCR

OCR configuration is family-scoped. An administrator selects its provider in **Dashboard → Settings → OCR**:

- **Tesseract:** enable it without entering an API key. It runs only with three explicitly configured local assets: `TESSERACT_WORKER_PATH`, `TESSERACT_CORE_PATH`, and `TESSERACT_LANG_PATH` (containing Vietnamese `vie.traineddata`). Mount or bake these assets into the runtime image at the configured paths. Missing paths fail closed before worker creation; the implementation has no implicit CDN fetch and does not invoke the system Tesseract executable.
- **Google Vision:** select Google Vision and enter its API key in the dashboard. The server encrypts the key with `AI_CONFIG_SECRET`; later reads return only a masked hint and never the raw key.

Only administrators can configure OCR. Only administrators and editors can request OCR for an authorized grave image, review the returned draft, and explicitly apply approved fields through the existing grave save flow. OCR processing does not persist the source image, raw OCR text, or draft automatically.

Selecting Tesseract keeps image processing in the deployed runtime. The application never falls back automatically from Tesseract to Google Vision: a Tesseract failure is returned as an error and does not send the image to a cloud provider. Selecting Google Vision is the administrator's explicit decision to send the requested image to that provider.

## Production smoke-test checklist

After deployment, complete this checklist against the production environment:

1. Log in as an administrator, configure Tesseract, and confirm no API key is requested.
2. Configure Google Vision, refresh settings, and confirm only a masked key hint is returned.
3. As an editor, OCR an owned grave image and review the returned draft.
4. Confirm a Tesseract failure reports an error and does not invoke Google Vision.
5. Edit one draft field and apply it; verify only approved fields change in the existing grave record.
6. As a member, verify OCR actions and configuration are unavailable; direct API requests return HTTP 403.
