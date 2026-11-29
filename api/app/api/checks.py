"""/checks endpoints: upload, progress, report, page images, feedback."""

from __future__ import annotations

import re
import shutil
from datetime import UTC, datetime, timedelta
from decimal import Decimal, InvalidOperation
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, File, Form, Request, UploadFile
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field
from sqlalchemy import select

from app.checks.models import CHECK_ORDER
from app.config import get_settings
from app.db.models import Check, Feedback, FeedbackContact, PageImage
from app.db.session import session_scope
from app.samples import SAMPLES, get_sample, require_sample_files
from app.services import analytics
from app.services.errors import ApiError
from app.services.limits import checks_used_today, client_ip, consume_check, limit_for, new_check_id
from app.services.processing import CHECK_LABELS, initial_progress, run_check
from app.services.uploads import claim_session, save_uploads

router = APIRouter(prefix="/checks", tags=["checks"])

TOKEN_RE = re.compile(r"^[A-Za-z0-9_-]{40,64}$")
EMAIL_RE = re.compile(r"^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$")


def _parse_rent(raw: str | None) -> Decimal:
    try:
        rent = Decimal((raw or "").replace("£", "").replace(",", "").strip())
    except InvalidOperation:
        raise ApiError("invalid_rent") from None
    if not rent.is_finite() or rent <= 0 or rent > 100000:
        raise ApiError("invalid_rent")
    return rent.quantize(Decimal("0.01"))


def _load(check_id: str) -> Check:
    """Fetch a live check, or raise 404 / 410. Expired checks never return data, even before
    the cleanup job has wiped them."""
    if not TOKEN_RE.match(check_id):
        raise ApiError("check_not_found")
    with session_scope() as s:
        check = s.get(Check, check_id)
        if check is None:
            raise ApiError("check_not_found")
        if check.wiped_at is not None or check.expires_at <= datetime.now(UTC):
            raise ApiError("check_expired")
        s.expunge(check)
    return check


@router.post("", status_code=202)
async def create_check(
    request: Request,
    background: BackgroundTasks,
    files: list[UploadFile] = File(default=[]),
    monthly_rent: str | None = Form(default=None),
    consent: str | None = Form(default=None),
    upload_id: str | None = Form(default=None),
    sample: str | None = Form(default=None),
) -> dict:
    settings = get_settings()
    # A sample is made-up documents: no real applicant, so no consent, and its own fixed payment. Whether the
    # files really are the sample is checked below, before anything is counted or stored.
    spec = get_sample(sample)
    if spec is None and (consent or "").strip().lower() not in {"true", "1", "yes", "on"}:
        raise ApiError("consent_required")
    rent = spec.rent if spec else _parse_rent(monthly_rent)

    hashed, limit, limit_code = limit_for(client_ip(request), sample=spec is not None)
    if checks_used_today(hashed) >= limit:  # cheap early refusal
        raise _limit_error(limit_code, limit)

    # Either the files themselves, or a finished chunked-upload session from the web app.
    if upload_id:
        for f in files:
            await f.close()
        folder, uploads = claim_session(upload_id)
    else:
        folder, uploads = await save_uploads(files)
    try:
        # Only a verified sample (every file's SHA-256 matched) gets the sample's fixed company list.
        # Everything else, whatever the browser sent, uses the live Companies House register.
        verified = require_sample_files(spec, uploads) if spec else None
        if not consume_check(hashed, limit):  # atomic; catches concurrent requests
            raise _limit_error(limit_code, limit)
        check_id = new_check_id()
        now = datetime.now(UTC)
        with session_scope() as s:
            s.add(Check(id=check_id, created_at=now,
                        expires_at=now + timedelta(hours=settings.report_ttl_hours),
                        status="queued", progress=initial_progress(len(uploads)),
                        monthly_rent=rent, file_count=len(uploads), rate_limit_key=hashed,
                        sample_id=spec.id if spec else None))
    except BaseException:
        shutil.rmtree(folder, ignore_errors=True)
        raise

    analytics.record("check_started", check_id)
    background.add_task(run_check, check_id, folder, uploads, rent, verified.companies if verified else None)
    return {"id": check_id, "status": "queued",
            "progress_url": f"/checks/{check_id}/progress", "report_url": f"/checks/{check_id}",
            "expires_at": (now + timedelta(hours=settings.report_ttl_hours)).isoformat(),
            "sample": spec.public() if spec else None}


def _limit_error(code: str, limit: int) -> ApiError:
    return ApiError(code, checks_per_ip_per_day=limit, sample_checks_per_ip_per_day=limit)


def _sample_of(check: Check) -> dict | None:
    """{"id", "title"} for a sample check, else None. Shown as the "Sample" badge."""
    spec = SAMPLES.get(check.sample_id) if check.sample_id else None
    return spec.public() if spec else None


@router.get("/{check_id}/progress")
def get_progress(check_id: str) -> dict:
    check = _load(check_id)
    progress = check.progress or initial_progress(check.file_count)
    statuses = progress.get("checks", {})
    body = {
        "id": check.id,
        "status": check.status,
        "stage": progress.get("stage", check.status),
        "documents": {"read": progress.get("documents_read", 0),
                      "total": progress.get("documents_total", check.file_count)},
        # Per-file outcome by upload number ("1", "2"...). Never filenames or contents.
        "files": [{"key": str(n), **progress.get("files", {}).get(str(n), {"status": "pending"})}
                  for n in range(1, check.file_count + 1)],
        "preview": progress.get("preview"),
        "sample": _sample_of(check),
        "checks": [{"id": cid, "number": n, "label": CHECK_LABELS[cid],
                    "done": statuses.get(cid) is not None, "status": statuses.get(cid)}
                   for n, cid in enumerate(CHECK_ORDER, start=1)],
    }
    if check.status == "failed":
        body["error"] = {"code": check.error_code, "message": check.error_message}
    return body


@router.get("/{check_id}")
def get_report(check_id: str) -> JSONResponse:
    check = _load(check_id)
    if check.status == "failed":
        return JSONResponse(status_code=422, content={"error": {
            "code": check.error_code or "internal_error",
            "message": check.error_message or "We couldn't check these documents."}})
    if check.status != "done" or check.report is None:
        return JSONResponse(status_code=202, content={
            "id": check.id, "status": check.status,
            "message": "We're still checking the documents.",
            "progress_url": f"/checks/{check.id}/progress"})
    return JSONResponse(content={
        "id": check.id, "status": "done",
        "created_at": check.created_at.isoformat(), "expires_at": check.expires_at.isoformat(),
        "sample": _sample_of(check),
        "files": check.report["files"], "report": check.report["report"]},
        headers={"Cache-Control": "no-store"})


@router.get("/{check_id}/pages/{file_key}/{page}")
def get_page(check_id: str, file_key: str, page: int) -> Response:
    """Image of one page with a finding (WebP). Pages without a finding were never stored: 404."""
    _load(check_id)
    with session_scope() as s:
        row = s.execute(select(PageImage.image, PageImage.media_type)
                        .where(PageImage.check_id == check_id, PageImage.file_key == file_key,
                               PageImage.page == page)).first()
    if row is None:
        raise ApiError("page_not_found")
    return Response(content=row.image, media_type=row.media_type, headers={"Cache-Control": "no-store"})


# The follow-up question changes with the vote; answers are fixed choices, never free text.
FOLLOW_UPS: dict[str, set[str]] = {
    "up": {"verdict", "evidence", "affordability", "next_steps"},
    "down": {"wrong_result", "hard_to_understand", "missed_something", "needed_something_else"},
}


# "What would you use Tallied for?": optional free text, stored with the feedback, never logged.
MAX_USE_CASE = 200


class FeedbackIn(BaseModel):
    vote: Literal["up", "down"]
    follow_up: str | None = Field(default=None, max_length=64)
    comment: str | None = Field(default=None, max_length=2000)
    email: str | None = Field(default=None, max_length=320)
    # A loose cap here; the real 200-character limit is checked after trimming, with its own message.
    use_case: str | None = Field(default=None, max_length=2000)


class EventIn(BaseModel):
    name: Literal["report_viewed", "evidence_opened"]


@router.post("/{check_id}/feedback", status_code=201)
def post_feedback(check_id: str, body: FeedbackIn) -> dict:
    check = _load(check_id)
    email = (body.email or "").strip() or None
    if email and not EMAIL_RE.match(email):
        raise ApiError("invalid_email")
    if body.follow_up is not None and body.follow_up not in FOLLOW_UPS[body.vote]:
        raise ApiError("invalid_feedback")
    use_case = " ".join((body.use_case or "").split()) or None
    if use_case and len(use_case) > MAX_USE_CASE:
        raise ApiError("use_case_too_long", max_use_case=MAX_USE_CASE)
    verdict = (check.report or {}).get("report", {}).get("verdict")
    with session_scope() as s:
        contact = None
        if email:
            contact = FeedbackContact(email=email)
            s.add(contact)
            s.flush()
        s.add(Feedback(check_id=check_id, vote=body.vote, follow_up=body.follow_up,
                       comment=(body.comment or "").strip() or None, use_case=use_case,
                       verdict=verdict, contact_id=contact.id if contact else None,
                       sample=check.sample_id is not None))
    analytics.record("feedback_sent", check_id, body.vote)
    if email:
        analytics.record("email_left", check_id)
    return {"ok": True}


@router.post("/{check_id}/events", status_code=204)
def post_event(check_id: str, body: EventIn) -> Response:
    """Cookie-free analytics from the web app: report viewed, evidence opened."""
    _load(check_id)
    analytics.record(body.name, check_id)
    return Response(status_code=204)
