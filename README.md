# Isolated Attachment Viewer - POC

This repo contains:
- `extension/` : Chrome extension (Manifest V3) that injects a button into Gmail to submit attachments.
- `backend/` : Node.js + Express backend that accepts uploads, parses .eml, optionally converts docs, and renders screenshots using Playwright.
- `docker/` : Dockerfile and docker-compose for POC.

**IMPORTANT:** This is a proof-of-concept. Running untrusted files requires strong isolation (ephemeral containers/VMs, no network egress by default). See backend/README.md for detailed instructions and security notes.
