# Deployment Guide

## Production environment

Copy `.env.production.example` to `.env` on the production host and replace every placeholder with a strong, unique production value. Keep `.env` outside version control.

`AI_CONFIG_SECRET` is required to encrypt per-family AI and grave-marker OCR configuration. OCR reuses `AI_CONFIG_SECRET`; do not configure a separate `OCR_CONFIG_SECRET`. Generate it with `openssl rand -hex 32` and retain it securely. Changing it makes previously encrypted provider keys unreadable until they are configured again.

## Grave-marker OCR

OCR configuration is family-scoped. An administrator selects its provider in **Dashboard → Settings → OCR**:

- **Tesseract:** enable it without entering an API key. The production Docker runner installs `tesseract-ocr-vie` and bakes exactly the three local assets required by the provider: `tesseract.js/dist/worker.min.js` at `/opt/tesseract/worker.min.js`, `tesseract.js-core/tesseract-core.wasm.js` and its required `tesseract-core.wasm` sidecar at `/opt/tesseract/core/`, and `vie.traineddata` at `/opt/tesseract/lang/vie.traineddata`. The image sets `TESSERACT_WORKER_PATH`, `TESSERACT_CORE_PATH`, and `TESSERACT_LANG_PATH` to those locations. Missing paths fail closed before worker creation; the implementation has no implicit CDN fetch and does not invoke the system Tesseract executable.
- **Google Vision:** select Google Vision and enter its API key in the dashboard. The server encrypts the key with `AI_CONFIG_SECRET`; later reads return only a masked hint and never the raw key.

Only administrators can configure OCR. Only administrators and editors can request OCR for an authorized grave image, review the returned draft, and explicitly apply approved fields through the existing grave save flow. OCR processing does not persist the source image, raw OCR text, or draft automatically.

Selecting Tesseract keeps image processing in the deployed runtime. The application never falls back automatically from Tesseract to Google Vision: a Tesseract failure is returned as an error and does not send the image to a cloud provider. Selecting Google Vision is the administrator's explicit decision to send the requested image to that provider.

### Docker asset verification

The repository test `pnpm exec jest __tests__/deployment/docker-ocr-assets.test.ts --runInBand` verifies the Dockerfile copies the worker, core, and Vietnamese traineddata to the exact provider paths. After building an image, verify the baked files in the runner before enabling the provider:

```bash
docker compose run --rm --entrypoint sh app -c 'test -r "$TESSERACT_WORKER_PATH" && test -r "$TESSERACT_CORE_PATH" && test -r "${TESSERACT_CORE_PATH%.js}" && test -r "$TESSERACT_LANG_PATH/vie.traineddata"'
```

This check intentionally fails if any local asset is absent; do not substitute a CDN URL or enable a cloud fallback.

## Production smoke-test checklist

After deployment, complete this checklist against the production environment:

1. Log in as an administrator, configure Tesseract, and confirm no API key is requested.
2. Configure Google Vision, refresh settings, and confirm only a masked key hint is returned.
3. As an editor, OCR an owned grave image and review the returned draft.
4. Confirm a Tesseract failure reports an error and does not invoke Google Vision.
5. Edit one draft field and apply it; verify only approved fields change in the existing grave record.
6. As a member, verify OCR actions and configuration are unavailable; direct API requests return HTTP 403.
