"""Tests for archive queue exclusion heuristics."""

from __future__ import annotations

from arkivari.archive_exclude import from_archive_queue, link_excluded


def test_wordpress_paths() -> None:
    assert from_archive_queue(
        "https://hoyre.no/aapne/wp-login.php?action=logout&redirect_to=%2F"
    )
    assert from_archive_queue("https://example.com/wp-admin/edit.php")
    assert not from_archive_queue("https://example.com/aapne/aktuelt/2021/07/")


def test_trackers_and_fragments() -> None:
    assert from_archive_queue("https://static.doubleclick.net/instream/ad_status.js")
    assert from_archive_queue("https://example.com/gtm.js")


def test_link_excluded_final_url() -> None:
    assert link_excluded("https://example.com/login", "https://example.com/wp-login.php")