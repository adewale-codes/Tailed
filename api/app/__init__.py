"""Tallied API."""

from app.logs import quiet_third_party_loggers

# Before anything else logs: third-party libraries must never log document data (see app/logs.py).
quiet_third_party_loggers()
