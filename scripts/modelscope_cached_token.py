#!/usr/bin/env python3
"""Print the active ModelScope SDK login cookie for a trusted local caller."""

from __future__ import annotations

import sys


def session_token(cookies) -> str | None:
    if not cookies:
        return None
    for cookie in cookies:
        if cookie.name == "m_session_id" and not cookie.is_expired():
            return cookie.value
    return None


def main() -> int:
    try:
        from modelscope.hub.api import ModelScopeConfig

        token = session_token(ModelScopeConfig.get_cookies())
        if token:
            sys.stdout.write(token)
    except Exception:
        # Missing SDK, malformed credentials, and expired sessions are all
        # equivalent to no reusable login for the Viewer.
        pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
