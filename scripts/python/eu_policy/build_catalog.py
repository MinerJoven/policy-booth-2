# -*- coding: utf-8 -*-
"""
欧洲政策展台 v3.0 — 多国官方基础政策库自动发现与注册表生成器

从欧盟及 10 个核心欧洲国家的政府官方 API / Sitemap / 主题目录页自动发现
面向在欧/赴欧华人的高价值办事指南（签证居留、工作蓝卡、留学、永居入籍、
税务社保、医保福利、住房生活、驾照交通），自动排除冷门/不相关条目（如庇护、
海员、皇室/海外领地、企业税务等），将精选官方条目合并进 config_sources.json。

用法：
  python scripts/python/eu_policy/build_catalog.py
"""
from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path
from typing import Any
from urllib.parse import urljoin, urlparse

import httpx
from bs4 import BeautifulSoup

HERE = Path(__file__).resolve().parent
CONFIG_PATH = HERE / "config_sources.json"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "en-GB,en;q=0.9,de;q=0.8,fr;q=0.7,es;q=0.6,it;q=0.5",
}

EXCLUDE_PATTERNS = re.compile(
    r"(asylum|refugee|ukraine|afghan|hong-kong-british|windrush|stateless|traffick|"
    r"detention|deport|removal|seafar|crew|diplomat|caribbean|overseas-territor|"
    r"british-national-overseas|crown-depend|eu-settlement-scheme|euss|windrush|"
    r"brexit|war|military|armed-forces|prison|victims-of|domestic-abuse|modern-slavery|"
    r"seasonal-worker|fishing|au-pair|minister-of-religion|sportsperson|"
    r"asile|refugie|expulsion|eloignement|apoli|ukraine|mineur-isole)",
    re.I,
)


def make_key(prefix: str, url: str) -> str:
    p = urlparse(url)
    path_clean = re.sub(r"[^a-z0-9]+", "_", p.path.lower()).strip("_")
    h = hashlib.md5(url.encode("utf-8")).hexdigest()[:6]
    if len(path_clean) > 48:
        path_clean = path_clean[:48].rstrip("_")
    return f"{prefix}_{path_clean}_{h}"


def infer_category(text: str) -> str:
    t = text.lower()
    if any(k in t for k in ("citizen", "naturalis", "nationality", "indefinite-leave", "permanent-residen", "long-term-eu", "long-term-residen", "carte-de-resident", "n111", "settle")):
        return "入籍与长期居留"
    if any(k in t for k in ("student", "study", "universit", "educat", "etudiant", "tuition", "scholar", "academic")):
        return "留学与大学"
    if any(k in t for k in ("work", "employ", "blue-card", "highly-skilled", "skilled-worker", "graduate", "talent", "orientation-year", "start-up", "startup", "self-employed", "salarie", "travail", "red-white-red", "job", "permit")):
        return "工作与蓝卡"
    if any(k in t for k in ("family", "partner", "spouse", "child", "marriage", "parent", "maternity", "famil", "housing-benefit", "apl", "caf", "allowance", "childcare")):
        return "家庭与福利"
    if any(k in t for k in ("tax", "hmrc", "self-assessment", "national-insurance", "pension", "social-security", "impot", "steuer", "fiscal", "ppsn", "skatt", "retire", "ruling", "income")):
        return "税务与社保"
    if any(k in t for k in ("health", "nhs", "ihs", "medical", "doctor", "sanita", "sante", "ameli", "kranken", "insurance")):
        return "医保与保险"
    if any(k in t for k in ("driv", "licence", "license", "vehicle", "car", "dvla", "mot", "permis", "traffic")):
        return "交通与驾照"
    if any(k in t for k in ("housing", "rent", "tenant", "register", "address", "moving", "living", "bank", "consumer", "digital")):
        return "生活行政"
    if any(k in t for k in ("visa", "residence", "evisa", "eta", "entry", "mvv", "sejour", "permit", "immigration", "soggiorno")):
        return "居留与签证"
    return "居留与签证"


def discover_uk(c: httpx.Client, existing_urls: set[str], target: int = 42) -> list[dict[str, Any]]:
    queries = [
        ("https://www.gov.uk/api/search.json?filter_organisations=uk-visas-and-immigration&filter_content_store_document_type=guide&count=70", 26),
        ("https://www.gov.uk/api/search.json?filter_organisations=hm-revenue-customs&filter_content_store_document_type=guide&count=60", 14),
        ("https://www.gov.uk/api/search.json?filter_organisations=driver-and-vehicle-licensing-agency&filter_content_store_document_type=guide&count=30", 8),
        ("https://www.gov.uk/api/search.json?q=renting+private+tenant+deposit+council+tax&filter_content_store_document_type=guide&count=20", 6),
    ]
    out: list[dict[str, Any]] = []
    seen = set(existing_urls)
    for q_url, cap in queries:
        try:
            r = c.get(q_url)
            if r.status_code != 200:
                continue
            added = 0
            for item in r.json().get("results", []):
                link = str(item.get("link") or "").strip()
                title = str(item.get("title") or "").strip()
                desc = str(item.get("description") or "").strip()
                if not link.startswith("/") or link.count("/") > 2:
                    continue
                full_url = f"https://www.gov.uk{link}"
                if full_url in seen:
                    continue
                combo = f"{link} {title} {desc}"
                if EXCLUDE_PATTERNS.search(combo):
                    continue
                # 过滤明显不相关的 HMRC 企业/农业/海关税种
                if "hm-revenue-customs" in q_url and not re.search(
                    r"(income tax|self assessment|national insurance|paye|tax code|tax return|child benefit|tax-free childcare|student loan|marriage allowance|capital gains|state pension|tax relief|personal allowance|check your)",
                    combo,
                    re.I,
                ):
                    continue
                seen.add(full_url)
                out.append(
                    {
                        "service_key": make_key("uk_gov", full_url),
                        "api_path": link,
                        "url": full_url,
                        "category": infer_category(combo),
                        "tags": ["英国官方", "GOV.UK"],
                    }
                )
                added += 1
                if added >= cap or len(out) >= target:
                    break
        except Exception as exc:
            print("  [UK discovery warn]", exc)
    return out[:target]


def discover_fr(c: httpx.Client, existing_urls: set[str], target: int = 36) -> list[dict[str, Any]]:
    indexes = [
        ("https://www.service-public.gouv.fr/particuliers/vosdroits/N110", "居留与签证", 12),
        ("https://www.service-public.gouv.fr/particuliers/vosdroits/N105", "居留与签证", 6),
        ("https://www.service-public.gouv.fr/particuliers/vosdroits/N107", "工作与蓝卡", 7),
        ("https://www.service-public.gouv.fr/particuliers/vosdroits/N111", "入籍与长期居留", 5),
        ("https://www.service-public.gouv.fr/particuliers/vosdroits/N20360", "家庭与福利", 5),
        ("https://www.service-public.gouv.fr/particuliers/vosdroits/N247", "税务与社保", 5),
        ("https://www.service-public.gouv.fr/particuliers/vosdroits/N418", "医保与保险", 5),
    ]
    out: list[dict[str, Any]] = []
    seen = set(existing_urls)
    for idx_url, default_cat, cap in indexes:
        try:
            r = c.get(idx_url)
            if r.status_code != 200:
                continue
            soup = BeautifulSoup(r.text, "lxml")
            added = 0
            for a in soup.find_all("a", href=True):
                href = a["href"]
                m = re.search(r"(/particuliers/vosdroits/F\d+)", href)
                if not m:
                    continue
                full_url = f"https://www.service-public.gouv.fr{m.group(1)}"
                if full_url in seen:
                    continue
                label = a.get_text(" ", strip=True)
                if len(label) < 8 or EXCLUDE_PATTERNS.search(label):
                    continue
                seen.add(full_url)
                out.append(
                    {
                        "service_key": f"fr_sp_{m.group(1).split('/')[-1].lower()}",
                        "url": full_url,
                        "category": default_cat,
                        "tags": ["法国官方", "Service-Public"],
                    }
                )
                added += 1
                if added >= cap or len(out) >= target:
                    break
        except Exception as exc:
            print("  [FR discovery warn]", exc)
        if len(out) >= target:
            break
    return out[:target]


def discover_nl(c: httpx.Client, existing_urls: set[str], target: int = 30) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    seen = set(existing_urls)
    # 先从 IND Sitemap 选出高价值居留/入籍/续签/生活变更页面
    try:
        r = c.get("https://ind.nl/en/sitemap.xml")
        if r.status_code == 200:
            urls = sorted(set(re.findall(r"<loc>(https://ind\.nl/en/[^<]+)</loc>", r.text)))
            priority_prefixes = (
                "https://ind.nl/en/residence-permits/work/",
                "https://ind.nl/en/residence-permits/study/",
                "https://ind.nl/en/residence-permits/family-and-partner/",
                "https://ind.nl/en/residence-permits/long-term-eu-residency/",
                "https://ind.nl/en/dutch-citizenship/",
                "https://ind.nl/en/living-in-the-netherlands-with-a-residence-permit/",
                "https://ind.nl/en/extend-renew-and-change/",
                "https://ind.nl/en/short-stay/",
            )
            for u in urls:
                if u in seen or not u.startswith(priority_prefixes):
                    continue
                if EXCLUDE_PATTERNS.search(u):
                    continue
                if any(x in u for x in ("au-pair", "cultural-exchange", "adopted-child", "article-8", "eu-uk-trade", "eu-eea-or-swiss", "medical-treatment", "humanitarian")):
                    continue
                seen.add(u)
                out.append(
                    {
                        "service_key": make_key("nl_ind", u),
                        "url": u,
                        "category": infer_category(u),
                        "tags": ["荷兰官方", "IND"],
                    }
                )
                if len(out) >= target:
                    break
    except Exception as exc:
        print("  [NL discovery warn]", exc)
    return out[:target]


def discover_eu(c: httpx.Client, existing_urls: set[str], target: int = 26) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    seen = set(existing_urls)
    try:
        r = c.get("https://europa.eu/youreurope/sitemap_en.htm")
        if r.status_code == 200:
            links = sorted(set(re.findall(r"/youreurope/citizens/[a-z0-9/_-]+/index_en\.htm", r.text)))
            wanted_sections = (
                "/citizens/residence/",
                "/citizens/work/",
                "/citizens/health/",
                "/citizens/education/",
                "/citizens/family/",
                "/citizens/vehicles/driving-licence/",
                "/citizens/travel/passenger-rights/",
                "/citizens/consumers/shopping/",
            )
            for lk in links:
                if not any(sec in lk for sec in wanted_sections):
                    continue
                # 只取有足够深度的详情页，跳过顶层目录页
                if lk.count("/") < 5:
                    continue
                full_url = f"https://europa.eu{lk}"
                if full_url in seen or EXCLUDE_PATTERNS.search(full_url):
                    continue
                seen.add(full_url)
                out.append(
                    {
                        "service_key": make_key("eu_ye", full_url),
                        "url": full_url,
                        "category": infer_category(full_url),
                        "tags": ["欧盟官方", "Your Europe"],
                    }
                )
                if len(out) >= target:
                    break
    except Exception as exc:
        print("  [EU discovery warn]", exc)
    return out[:target]


def discover_ch(c: httpx.Client, existing_urls: set[str], target: int = 24) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    seen = set(existing_urls)
    try:
        r = c.get("https://www.ch.ch/sitemap.xml")
        if r.status_code == 200:
            urls = sorted(set(re.findall(r"<loc>(https://www\.ch\.ch/en/[^<]+)</loc>", r.text)))
            prefixes = (
                "https://www.ch.ch/en/foreign-nationals-in-switzerland/",
                "https://www.ch.ch/en/taxes-and-finances/",
                "https://www.ch.ch/en/health/",
                "https://www.ch.ch/en/housing/",
                "https://www.ch.ch/en/work/",
                "https://www.ch.ch/en/vehicles-and-traffic/",
            )
            for u in urls:
                if u in seen or not u.startswith(prefixes):
                    continue
                # 只要具体详情页（至少 5 个斜杠），跳过纯分类根页
                if u.rstrip("/").count("/") < 5:
                    continue
                if EXCLUDE_PATTERNS.search(u):
                    continue
                seen.add(u)
                out.append(
                    {
                        "service_key": make_key("ch_chch", u),
                        "url": u,
                        "category": infer_category(u),
                        "tags": ["瑞士官方", "ch.ch"],
                    }
                )
                if len(out) >= target:
                    break
    except Exception as exc:
        print("  [CH discovery warn]", exc)
    return out[:target]


def discover_ie(c: httpx.Client, existing_urls: set[str], target: int = 24) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    seen = set(existing_urls)
    try:
        r = c.get("https://www.citizensinformation.ie/sitemap.xml")
        if r.status_code == 200:
            urls = sorted(set(re.findall(r"<loc>(https://www\.citizensinformation\.ie/en/[^<]+)</loc>", r.text)))
            prefixes = (
                "https://www.citizensinformation.ie/en/moving-country/visas-for-ireland/",
                "https://www.citizensinformation.ie/en/moving-country/working-in-ireland/",
                "https://www.citizensinformation.ie/en/moving-country/moving-to-ireland/",
                "https://www.citizensinformation.ie/en/moving-country/irish-citizenship/",
                "https://www.citizensinformation.ie/en/money-and-tax/tax/income-tax/",
                "https://www.citizensinformation.ie/en/housing/renting-a-home/",
                "https://www.citizensinformation.ie/en/travel-and-recreation/motoring/driver-licensing/",
            )
            for u in urls:
                if u in seen or not u.startswith(prefixes):
                    continue
                if u.rstrip("/").count("/") < 6:
                    continue
                if EXCLUDE_PATTERNS.search(u):
                    continue
                seen.add(u)
                out.append(
                    {
                        "service_key": make_key("ie_cit", u),
                        "url": u,
                        "category": infer_category(u),
                        "tags": ["爱尔兰官方", "Citizens Information"],
                    }
                )
                if len(out) >= target:
                    break
    except Exception as exc:
        print("  [IE discovery warn]", exc)
    return out[:target]


def discover_se(c: httpx.Client, existing_urls: set[str], target: int = 22) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    seen = set(existing_urls)
    hubs = [
        ("https://www.migrationsverket.se/en/you-want-to-apply/work.html", "工作与蓝卡", 8),
        ("https://www.migrationsverket.se/en/you-want-to-apply/study.html", "留学与大学", 5),
        ("https://www.migrationsverket.se/en/you-want-to-apply/live-with-someone.html", "家庭与福利", 4),
        ("https://www.migrationsverket.se/en/you-want-to-apply/swedish-citizenship.html", "入籍与长期居留", 4),
        ("https://www.migrationsverket.se/en/you-want-to-apply/visiting-sweden.html", "居留与签证", 3),
    ]
    for hub, cat, cap in hubs:
        try:
            r = c.get(hub)
            if r.status_code != 200:
                continue
            links = sorted(set(re.findall(r'href="(/en/you-want-to-apply/[a-z0-9/_-]+\.html)"', r.text)))
            added = 0
            for lk in links:
                if lk.count("/") < 4:
                    continue
                full_url = f"https://www.migrationsverket.se{lk}"
                if full_url in seen or EXCLUDE_PATTERNS.search(full_url):
                    continue
                seen.add(full_url)
                out.append(
                    {
                        "service_key": make_key("se_mig", full_url),
                        "url": full_url,
                        "category": cat,
                        "tags": ["瑞典官方", "Migrationsverket"],
                    }
                )
                added += 1
                if added >= cap or len(out) >= target - 3:
                    break
        except Exception as exc:
            print("  [SE mig warn]", exc)

    # 补充瑞典税务局移居/人口号核心页
    skatte_seeds = [
        ("https://www.skatteverket.se/servicelankar/otherlanguages/inenglishengelska/individualsandemployees/movingtosweden.4.7be5268414bea064694c40c.html", "生活行政"),
    ]
    for u, cat in skatte_seeds:
        if u not in seen:
            seen.add(u)
            out.append(
                {
                    "service_key": make_key("se_skatte", u),
                    "url": u,
                    "publisher": "Skatteverket (Swedish Tax Agency)",
                    "source_name": "瑞典税务局 Skatteverket",
                    "category": cat,
                    "tags": ["瑞典官方", "Personnummer", "人口号"],
                }
            )
    return out[:target]


def discover_at(c: httpx.Client, existing_urls: set[str], target: int = 20) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    seen = set(existing_urls)
    # 1. migration.gv.at 菜单子链接
    try:
        r = c.get("https://www.migration.gv.at/en/types-of-immigration/permanent-immigration/")
        if r.status_code == 200:
            links = sorted(set(re.findall(r'href="(/en/types-of-immigration/[^"]+)"', r.text)))
            for lk in links:
                full_url = urljoin("https://www.migration.gv.at", lk)
                if full_url in seen or full_url.rstrip("/").count("/") < 5 or EXCLUDE_PATTERNS.search(full_url):
                    continue
                seen.add(full_url)
                out.append(
                    {
                        "service_key": make_key("at_mig", full_url),
                        "url": full_url,
                        "category": infer_category(full_url),
                        "tags": ["奥地利官方", "红白红卡"],
                    }
                )
                if len(out) >= 12:
                    break
    except Exception as exc:
        print("  [AT mig warn]", exc)

    # 2. oesterreich.gv.at 英文核心生活/税务/外籍事务页（无 .html 后缀）
    for seed_at in (
        "https://www.oesterreich.gv.at/en/themen/menschen_aus_anderen_staaten",
        "https://www.oesterreich.gv.at/en/themen/arbeit_beruf_und_pension",
        "https://www.oesterreich.gv.at/en/themen/steuern_und_finanzen",
    ):
        try:
            r2 = c.get(seed_at)
            if r2.status_code != 200:
                continue
            links = sorted(set(re.findall(r'href="(/en/themen/[a-z0-9_/-]+)"', r2.text, re.I)))
            for lk in links:
                if lk.rstrip("/").count("/") < 4:
                    continue
                full_url = urljoin("https://www.oesterreich.gv.at", lk.rstrip("/"))
                if full_url in seen or EXCLUDE_PATTERNS.search(full_url):
                    continue
                seen.add(full_url)
                out.append(
                    {
                        "service_key": make_key("at_oegv", full_url),
                        "url": full_url,
                        "publisher": "Austrian Federal Chancellery (oesterreich.gv.at)",
                        "source_name": "奥地利联邦政务门户 oesterreich.gv.at",
                        "category": infer_category(full_url),
                        "tags": ["奥地利官方", "oesterreich.gv.at"],
                    }
                )
                if len(out) >= target:
                    break
        except Exception as exc:
            print("  [AT oegv warn]", exc)
        if len(out) >= target:
            break
    return out[:target]


def discover_es(c: httpx.Client, existing_urls: set[str], target: int = 22) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    seen = set(existing_urls)
    try:
        r = c.get("https://administracion.gob.es/pag_Home/en/Tu-espacio-europeo/derechos-obligaciones/ciudadanos/residencia.html")
        if r.status_code == 200:
            links = sorted(set(re.findall(r'href="(/en/tu-espacio-europeo/derechos-obligaciones/ciudadanos/[^"#?]+)"', r.text, re.I)))
            wanted_sections = (
                "/residencia/",
                "/trabajo-jubilacion/",
                "/educacion/",
                "/familia/",
                "/asistencia-sanitaria/",
                "/vehiculos/",
                "/impuestos/",
            )
            for lk in links:
                if not any(sec in lk.lower() for sec in wanted_sections):
                    continue
                if lk.rstrip("/").count("/") < 6:
                    continue
                full_url = f"https://administracion.gob.es{lk.rstrip('/')}"
                if full_url in seen or EXCLUDE_PATTERNS.search(full_url):
                    continue
                seen.add(full_url)
                out.append(
                    {
                        "service_key": make_key("es_admin", full_url),
                        "url": full_url,
                        "category": infer_category(full_url),
                        "tags": ["西班牙官方", "Administración"],
                    }
                )
                if len(out) >= target:
                    break
    except Exception as exc:
        print("  [ES warn]", exc)
    return out[:target]


def discover_it(c: httpx.Client, existing_urls: set[str], target: int = 15) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    seen = set(existing_urls)
    # 1. 意大利国家警察局（居留许可、欧盟长居、续签、签证等官方英文指南）
    polizia_seeds = [
        ("https://www.poliziadistato.it/articolo/10716", "居留与签证"),
        ("https://www.poliziadistato.it/articolo/10717", "入籍与长期居留"),
        ("https://www.poliziadistato.it/articolo/10718", "家庭与福利"),
        ("https://www.poliziadistato.it/articolo/10719", "留学与大学"),
        ("https://www.poliziadistato.it/articolo/10720", "工作与蓝卡"),
        ("https://www.poliziadistato.it/articolo/10721", "居留与签证"),
        ("https://www.poliziadistato.it/articolo/10722", "居留与签证"),
        ("https://www.poliziadistato.it/articolo/10723", "居留与签证"),
        ("https://www.poliziadistato.it/articolo/10619", "居留与签证"),
        ("https://www.poliziadistato.it/articolo/10538", "工作与蓝卡"),
        ("https://www.poliziadistato.it/articolo/10582", "家庭与福利"),
        ("https://www.poliziadistato.it/articolo/10136", "居留与签证"),
        ("https://www.poliziadistato.it/articolo/10167", "居留与签证"),
        ("https://www.poliziadistato.it/articolo/11082", "入籍与长期居留"),
    ]
    for u, cat in polizia_seeds:
        if u in seen:
            continue
        try:
            r = c.get(u, timeout=12.0)
            if r.status_code == 200 and len(r.text) > 12000:
                seen.add(u)
                out.append(
                    {
                        "service_key": make_key("it_polizia", u),
                        "url": u,
                        "publisher": "Polizia di Stato (Italian State Police)",
                        "source_name": "意大利国家警察局（移民居留）",
                        "category": cat,
                        "tags": ["意大利官方", "Permesso di soggiorno"],
                    }
                )
        except Exception:
            pass

    # 2. 意大利税务局英文指南目录
    try:
        r_tax = c.get("https://www.agenziaentrate.gov.it/portale/web/english/nse/individuals")
        if r_tax.status_code == 200:
            links = sorted(set(re.findall(r'href="(/portale/web/english/nse/individuals/[a-z0-9/_-]+)"', r_tax.text)))
            for lk in links[:8]:
                full_url = f"https://www.agenziaentrate.gov.it{lk}"
                if full_url in seen:
                    continue
                seen.add(full_url)
                out.append(
                    {
                        "service_key": make_key("it_entrate", full_url),
                        "url": full_url,
                        "publisher": "Agenzia delle Entrate (Italian Revenue Agency)",
                        "source_name": "意大利税务局 Agenzia delle Entrate",
                        "category": "税务与社保",
                        "tags": ["意大利官方", "Codice Fiscale", "税务"],
                    }
                )
    except Exception as exc:
        print("  [IT tax warn]", exc)

    # 3. 意大利卫生部外籍医保
    salute_url = "https://www.salute.gov.it/portale/assistenzaSanitaria/dettaglioContenutiAssistenzaSanitaria.jsp?lingua=english&id=1764&area=Assistenza%20sanitaria&menu=stranieri"
    if salute_url not in seen:
        out.append(
            {
                "service_key": "it_salute_foreign_healthcare",
                "url": salute_url,
                "publisher": "Ministero della Salute (Italian Ministry of Health)",
                "source_name": "意大利卫生部",
                "category": "医保与保险",
                "tags": ["意大利官方", "SSN医保", "Tessera Sanitaria"],
            }
        )
    return out[:target]


def main() -> None:
    cfg = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    sources_by_cc: dict[str, dict[str, Any]] = {s["country_code"]: s for s in cfg["sources"]}

    # 确保 SE / ES / IT 块存在
    new_country_blocks = [
        {
            "country_code": "SE",
            "source_lang": "en",
            "adapter": "official_html",
            "source_name": "瑞典移民局 Migrationsverket & 税务局",
            "publisher": "Swedish Migration Agency (Migrationsverket)",
            "region_level": "国家级",
            "region_name": "瑞典",
            "enabled": True,
            "entries": [],
        },
        {
            "country_code": "ES",
            "source_lang": "en",
            "adapter": "official_html",
            "source_name": "西班牙政府公共行政门户 Administración",
            "publisher": "Government of Spain (administracion.gob.es)",
            "region_level": "国家级",
            "region_name": "西班牙",
            "enabled": True,
            "entries": [],
        },
        {
            "country_code": "IT",
            "source_lang": "en",
            "adapter": "official_html",
            "source_name": "意大利国家警察局 & 税务局",
            "publisher": "Italian State Police / Agenzia delle Entrate",
            "region_level": "国家级",
            "region_name": "意大利",
            "enabled": True,
            "entries": [],
        },
    ]
    for blk in new_country_blocks:
        if blk["country_code"] not in sources_by_cc:
            cfg["sources"].append(blk)
            sources_by_cc[blk["country_code"]] = blk

    existing_urls: set[str] = set()
    existing_keys: set[str] = set()
    for s in cfg["sources"]:
        for e in s.get("entries", []):
            existing_urls.add(e["url"])
            existing_keys.add(e["service_key"])

    discoverers = [
        ("UK", discover_uk, 40),
        ("FR", discover_fr, 34),
        ("NL", discover_nl, 28),
        ("EU", discover_eu, 24),
        ("CH", discover_ch, 24),
        ("IE", discover_ie, 24),
        ("SE", discover_se, 22),
        ("AT", discover_at, 18),
        ("ES", discover_es, 22),
        ("IT", discover_it, 16),
    ]

    total_added = 0
    with httpx.Client(headers=HEADERS, follow_redirects=True, timeout=18.0) as c:
        for cc, fn, cap in discoverers:
            print(f"Discovering {cc} (target +{cap})...")
            found = fn(c, existing_urls, target=cap)
            added_cc = 0
            for item in found:
                if item["url"] in existing_urls or item["service_key"] in existing_keys:
                    continue
                sources_by_cc[cc]["entries"].append(item)
                existing_urls.add(item["url"])
                existing_keys.add(item["service_key"])
                added_cc += 1
                total_added += 1
            print(f"  -> {cc}: +{added_cc} (total in registry: {len(sources_by_cc[cc]['entries'])})")

    CONFIG_PATH.write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nDONE: added {total_added} new official entries to {CONFIG_PATH}")
    print("Registry totals by country:")
    for s in cfg["sources"]:
        print(f"  {s['country_code']}: {len(s['entries'])}")


if __name__ == "__main__":
    main()
