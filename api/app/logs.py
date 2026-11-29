"""Keep third-party libraries from logging document data.

Our own log lines carry only check IDs, timings, counts and error codes. Some libraries log more:
- httpx (and httpcore under it) logs every request URL at INFO. The Companies House search URL
  contains the employer's name from the payslip, and the Anthropic SDK's calls go through httpx too.
- The Anthropic SDK logs request options, including the document text sent to Claude, at DEBUG.
- pdfminer (used by pdfplumber) logs the text it parses at DEBUG.
- urllib3, PIL and python-multipart log request or file details at DEBUG.

So their loggers are set to WARNING, whatever level the app runs at. This runs when the `app`
package is imported (app/__init__.py), so every entry point gets it: the web process, the cleanup
job and the release phase. tests/test_api.py checks it by running a check with DEBUG logging on and
looking for names, the employer and amounts in everything captured.
"""

from __future__ import annotations

import logging

QUIET_LOGGERS = (
    "httpx",
    "httpcore",
    "anthropic",
    "urllib3",
    "pdfminer",
    "pdfplumber",
    "PIL",
    "multipart",
    "python_multipart",
)


def quiet_third_party_loggers() -> None:
    for name in QUIET_LOGGERS:
        logging.getLogger(name).setLevel(logging.WARNING)
