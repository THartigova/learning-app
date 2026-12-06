import ipaddress, socket
from urllib.parse import urlparse, urljoin
import httpx
from fastapi import HTTPException

HEADERS = {"User-Agent": "StudySpaceBot/1.0 (studijni projekt)", "Accept-Language": "cs,en;q=0.8"}

def check_public(url: str):
    p = urlparse(url)
    if p.scheme not in ("http", "https") or not p.hostname:
        raise HTTPException(400, "Zadej platnou adresu")
    try:
        infos = socket.getaddrinfo(p.hostname, None)
    except socket.gaierror:
        raise HTTPException(400, "Adresu se nepodařilo najít")
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
            raise HTTPException(400, "Tuhle adresu nelze použít")

def fetch_public(url: str, max_bytes: int = 2_000_000, max_redirects: int = 3) -> bytes:
    for _ in range(max_redirects + 1):
        check_public(url)
        try:
            with httpx.stream("GET", url, headers=HEADERS, timeout=10, follow_redirects=False) as r:
                if r.status_code in (301, 302, 303, 307, 308) and "location" in r.headers:
                    url = urljoin(url, r.headers["location"])
                    continue
                if r.status_code != 200:
                    raise HTTPException(422, f"Server vrátil chybu {r.status_code}")
                data = b""
                for chunk in r.iter_bytes():
                    data += chunk
                    if len(data) > max_bytes:
                        break
                return data
        except httpx.HTTPError:
            raise HTTPException(422, "Adresu se nepodařilo stáhnout")
    raise HTTPException(422, "Příliš mnoho přesměrování")