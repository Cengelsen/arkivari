"""URLs excluded from archival (mirrors crawler/internal/exclude/exclude.go)."""

from __future__ import annotations

from urllib.parse import urlparse

PATH_SEGMENT_BLOCKED = (
    "/wp-admin/",
    "/wp-login.php",
    "/xmlrpc.php",
)

PATH_FRAGMENT_BLOCKED = (
    "/api/tracking",
    "/gtm.js",
    "generate_204",
)

HOST_SUFFIX_BLOCKED = (
    "googlesyndication.com",
    "doubleclick.net",
    "googletagmanager.com",
    "google-analytics.com",
    "connect.facebook.net",
    "trib.al",
)

def from_archive_queue(raw: str) -> bool:
    """Return True when the URL should not be submitted to Save Page Now."""
    return bool(_exclusion_reason(raw))


def link_excluded(url: str, final_url: str | None) -> bool:
    """True when the requested or final URL is excluded."""
    if from_archive_queue(url):
        return True
    if final_url and final_url != url and from_archive_queue(final_url):
        return True
    return False


def _exclusion_reason(raw: str) -> str:
    raw = raw.strip()
    if not raw:
        return ""
    parsed = urlparse(raw)
    if not parsed.netloc:
        return ""

    host = _normalize_host(parsed.netloc)
    if _excluded_host(host):
        return "host"

    path = parsed.path or "/"
    lower_path = path.lower()
    if lower_path == "/wp-admin" or lower_path.endswith("/wp-admin"):
        return "path"
    for segment in PATH_SEGMENT_BLOCKED:
        if segment in lower_path:
            return "path"
    for fragment in PATH_FRAGMENT_BLOCKED:
        if fragment in lower_path:
            return "path"

    lower_query = (parsed.query or "").lower()
    if "generate_204" in lower_query:
        return "query"
    return ""


def _normalize_host(host: str) -> str:
    host = host.lower()
    if host.startswith("www."):
        host = host[4:]
    if host.endswith(":443"):
        host = host[:-4]
    elif host.endswith(":80"):
        host = host[:-3]
    return host


def _excluded_host(host: str) -> bool:
    if host in ("archive.org", "web.archive.org"):
        return True
    if host.endswith(".archive.org"):
        return True
    for suffix in HOST_SUFFIX_BLOCKED:
        if host == suffix or host.endswith("." + suffix):
            return True
    return False