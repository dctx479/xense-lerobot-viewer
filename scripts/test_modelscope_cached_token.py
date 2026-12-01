import unittest
from http.cookiejar import Cookie

from requests.cookies import RequestsCookieJar

from modelscope_cached_token import session_token


def cookie(name: str, value: str, expires: int | None = None) -> Cookie:
    return Cookie(
        version=0,
        name=name,
        value=value,
        port=None,
        port_specified=False,
        domain="modelscope.cn",
        domain_specified=True,
        domain_initial_dot=False,
        path="/",
        path_specified=True,
        secure=True,
        expires=expires,
        discard=expires is None,
        comment=None,
        comment_url=None,
        rest={},
        rfc2109=False,
    )


class ModelScopeCachedTokenTests(unittest.TestCase):
    def test_reads_only_the_modelscope_session_cookie(self):
        cookies = RequestsCookieJar()
        cookies.set_cookie(cookie("analytics", "ignored"))
        cookies.set_cookie(cookie("m_session_id", "active-session"))

        self.assertEqual(session_token(cookies), "active-session")

    def test_ignores_an_expired_session_cookie(self):
        cookies = RequestsCookieJar()
        cookies.set_cookie(cookie("m_session_id", "expired", expires=1))

        self.assertIsNone(session_token(cookies))

    def test_missing_cookie_jar_means_no_cached_login(self):
        self.assertIsNone(session_token(None))


if __name__ == "__main__":
    unittest.main()
