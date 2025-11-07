#!/usr/bin/env bash
# Simple wrapper to convert office docs to PDF using LibreOffice headless
# Usage: convert_to_pdf.sh /path/to/file.docx
set -euo pipefail
FILE="$1"
OUTDIR=$(dirname "$FILE")
libreoffice --headless --convert-to pdf --outdir "$OUTDIR" "$FILE"
