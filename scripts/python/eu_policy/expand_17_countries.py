# -*- coding: utf-8 -*-
"""
欧洲政策展台 v3.1 — 17 国跨部委基础政策库扩展器

目标：
1. 针对现有 11 国/区（DE/UK/FR/NL/EU/IE/CH/SE/ES/AT/IT）精准填平
   「交通与驾照」「医保与保险」「税务与社保」「留学与大学」「宠物与犬税」「生活行政」六大盲区。
2. 全新接入 6 个高热度欧洲国家（FI/DK/NO/BE/PT/PL），实现 17 国全覆盖。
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
    "Accept-Language": "en-GB,en;q=0.9,de;q=0.8,fr;q=0.7",
}

EXCLUDE_RE = re.compile(
    r"(asylum|refugee|ukraine|afghan|stateless|traffick|detention|deport|removal|"
    r"seafar|diplomat|caribbean|overseas-territor|windrush|brexit|armed-forces|prison|"
    r"domestic-abuse|modern-slavery|fishing|minister-of-religion|india-young|"
    r"asile|refugie|expulsion|eloignement|apoli|mineur-isole|asyl|fluecht|"
    r"contact|cookie|accessibility|privacy|about-us|about-the-service|sitemap|search|"
    r"feedback|login|sign-in|terms-of-use|disclaimer|newsletter|press-release|news/)",
    re.I,
)


def make_key(prefix: str, url: str) -> str:
    p = urlparse(url)
    path_clean = re.sub(r"[^a-z0-9]+", "_", p.path.lower()).strip("_")
    h = hashlib.md5(url.encode("utf-8")).hexdigest()[:6]
    if len(path_clean) > 48:
        path_clean = path_clean[:48].rstrip("_")
    return f"{prefix}_{path_clean}_{h}"


def infer_cat(text: str, fallback: str = "生活行政") -> str:
    t = text.lower()
    if any(k in t for k in ("pet", "dog", "cat", "animal", "hund", "tier", "animaux", "ferret")):
        return "宠物与犬税"
    if any(k in t for k in ("driv", "licence", "license", "vehicle", "car", "dvla", "mot", "permis", "traffic", "motor", "road", "vehicul", "auto", "fahrerlaubnis")):
        return "交通与驾照"
    if any(k in t for k in ("health", "nhs", "ihs", "medical", "doctor", "sanita", "sante", "ameli", "kranken", "helsenorge", "zorg", "care-insurance", "hospital", "sns")):
        return "医保与保险"
    if any(k in t for k in ("citizen", "naturalis", "nationality", "indefinite-leave", "permanent-residen", "long-term-eu", "long-term-residen", "carte-de-resident", "settle")):
        return "入籍与长期居留"
    if any(k in t for k in ("student", "study", "universit", "educat", "etudiant", "tuition", "scholar", "school", "academic", "researcher", "phd")):
        return "留学与大学"
    if any(k in t for k in ("tax", "hmrc", "self-assessment", "national-insurance", "pension", "social-security", "impot", "steuer", "fiscal", "ppsn", "skatt", "retire", "ruling", "income", "rente", "salary", "payroll")):
        return "税务与社保"
    if any(k in t for k in ("family", "partner", "spouse", "child", "marriage", "parent", "maternity", "famil", "housing-benefit", "apl", "caf", "allowance", "childcare", "elterngeld", "kindergeld", "kinder", "baby")):
        return "家庭与福利"
    if any(k in t for k in ("work", "employ", "blue-card", "highly-skilled", "skilled-worker", "graduate", "talent", "orientation-year", "start-up", "startup", "self-employed", "salarie", "travail", "red-white-red", "job", "career")):
        return "工作与蓝卡"
    if any(k in t for k in ("visa", "residence", "evisa", "eta", "entry", "mvv", "sejour", "permit", "immigration", "soggiorno", "uppehall", "ophold", "opphold")):
        return "居留与签证"
    if any(k in t for k in ("housing", "rent", "tenant", "register", "address", "moving", "living", "bank", "consumer", "digital", "accommodation", "cpr", "mitid", "bsn", "municipality", "daily-life")):
        return "生活行政"
    return fallback


def add_item(
    bucket: list[dict[str, Any]],
    seen_urls: set[str],
    seen_keys: set[str],
    prefix: str,
    url: str,
    category: str,
    tags: list[str],
    extra: dict[str, Any] | None = None,
) -> bool:
    url = url.split("#")[0].strip()
    if not url.startswith("http") or url in seen_urls or EXCLUDE_RE.search(url):
        return False
    sk = make_key(prefix, url)
    if sk in seen_keys:
        return False
    item: dict[str, Any] = {
        "service_key": sk,
        "url": url,
        "category": category,
        "tags": tags,
    }
    if extra:
        item.update(extra)
    bucket.append(item)
    seen_urls.add(url)
    seen_keys.add(sk)
    return True


def scrape_links(c: httpx.Client, url: str, pattern: str, base: str | None = None) -> list[str]:
    try:
        r = c.get(url, timeout=16.0)
        if r.status_code != 200:
            return []
        raw = sorted(set(re.findall(pattern, r.text, re.I)))
        b = base or str(r.url)
        return [urljoin(b, lk) for lk in raw]
    except Exception:
        return []


def build_gap_fills(c: httpx.Client, sources_by_cc: dict[str, dict[str, Any]], seen_urls: set[str], seen_keys: set[str]) -> dict[str, int]:
    added: dict[str, int] = {}

    def push(cc: str, prefix: str, url: str, cat: str, tags: list[str], extra: dict[str, Any] | None = None) -> bool:
        ok = add_item(sources_by_cc[cc]["entries"], seen_urls, seen_keys, prefix, url, cat, tags, extra)
        if ok:
            added[cc] = added.get(cc, 0) + 1
        return ok

    # --- 1. DE 德国补齐缺失部委源（家庭福利/税务/医保/驾照） ---
    de_fam_links = scrape_links(c, "https://familienportal.de/familienportal/familienleistungen", r'href="(/familienportal/familienleistungen/[a-z0-9-]+)"')
    for u in de_fam_links[:12]:
        push("DE", "de_fam", u, "家庭与福利", ["德国家庭部", "育儿福利"], {
            "publisher": "Bundesministerium für Familie (Familienportal)",
            "source_name": "德国联邦家庭部 Familienportal",
            "region_level": "联邦",
            "region_name": "Deutschland",
        })
    de_direct = [
        ("https://bmdv.bund.de/SharedDocs/EN/Articles/StV/Roadtraffic/validity-foreign-driving-licences-in-germany.html", "交通与驾照", ["德国换驾照", "联邦交通部"], "德国联邦交通部 BMDV"),
        ("https://gesund.bund.de/en/krankenversicherung", "医保与保险", ["德国医保", "法定公保", "联邦卫生部"], "德国联邦卫生部 gesund.bund.de"),
        ("https://gesund.bund.de/en/gesetzliche-krankenversicherung", "医保与保险", ["法定医保GKV", "联邦卫生部"], "德国联邦卫生部 gesund.bund.de"),
        ("https://gesund.bund.de/en/private-krankenversicherung", "医保与保险", ["私立医保PKV", "联邦卫生部"], "德国联邦卫生部 gesund.bund.de"),
        ("https://www.bundesfinanzministerium.de/Web/EN/Issues/Taxation/taxation.html", "税务与社保", ["德国税务", "联邦财政部"], "德国联邦财政部 BMF"),
        ("https://www.deutsche-rentenversicherung.de/DRV/EN/Home/home_node.html", "税务与社保", ["德国养老金", "DRV社保"], "德国联邦养老保险 DRV"),
    ]
    for u, cat, tags, sname in de_direct:
        push("DE", "de_fed", u, cat, tags, {
            "publisher": sname,
            "source_name": sname,
            "region_level": "联邦",
            "region_name": "Deutschland",
        })

    # --- 2. UK 英国补齐：驾照/车辆、租房生活、带宠入境、NHS 医保 ---
    uk_queries = [
        ("https://www.gov.uk/api/search.json?filter_organisations=driver-and-vehicle-licensing-agency&filter_content_store_document_type=guide&count=25", "交通与驾照", 10),
        ("https://www.gov.uk/api/search.json?q=private+renting+tenancy+deposit+council+tax+housing&filter_content_store_document_type=guide&count=25", "生活行政", 10),
        ("https://www.gov.uk/api/search.json?q=bring+pet+dog+cat+animal+travel+microchip&filter_content_store_document_type=guide&count=15", "宠物与犬税", 4),
        ("https://www.gov.uk/api/search.json?q=student+finance+university+tuition+postgraduate+loan&filter_content_store_document_type=guide&count=15", "留学与大学", 5),
    ]
    for q_url, cat, cap in uk_queries:
        try:
            r = c.get(q_url, timeout=15.0)
            if r.status_code != 200:
                continue
            cnt = 0
            for item in r.json().get("results", []):
                link = str(item.get("link") or "").strip()
                if not link.startswith("/") or link.count("/") > 2:
                    continue
                full_url = f"https://www.gov.uk{link}"
                if push("UK", "uk_gov", full_url, cat, ["英国官方", "GOV.UK"], {"api_path": link}):
                    cnt += 1
                    if cnt >= cap:
                        break
        except Exception:
            pass
    # 明确确保带宠物入英 API & NHS 医保页在列
    push("UK", "uk_gov", "https://www.gov.uk/bring-pet-to-great-britain", "宠物与犬税", ["带宠物入英", "DEFRA"], {"api_path": "/bring-pet-to-great-britain"})
    # UK NHS 官方英文页（单独走 official_html，放入独立 source 或由 UK_HTML source 承载）
    nhs_urls = [
        "https://www.nhs.uk/nhs-services/visiting-or-moving-to-england/how-to-access-nhs-services-in-england-if-you-are-visiting-from-abroad/",
        "https://www.nhs.uk/nhs-services/gps/how-to-register-with-a-gp-surgery/",
        "https://www.nhs.uk/nhs-services/prescriptions/nhs-prescription-charges/",
        "https://www.nhs.uk/nhs-services/dentists/how-to-find-an-nhs-dentist/",
        "https://www.nhs.uk/nhs-services/hospitals/going-into-hospital/",
    ]
    for u in nhs_urls:
        add_item(sources_by_cc["UK_NHS"]["entries"], seen_urls, seen_keys, "uk_nhs", u, "医保与保险", ["英国NHS", "GP注册", "英国医保"])
        added["UK"] = added.get("UK", 0) + 1

    # --- 3. FR 法国补齐：医保(N418)、驾照(N19126)、租房(N292)、留学(N19808)、宠物(N18944) ---
    fr_hubs = [
        ("https://www.service-public.gouv.fr/particuliers/vosdroits/N418", "医保与保险", 10),
        ("https://www.service-public.gouv.fr/particuliers/vosdroits/N19126", "交通与驾照", 8),
        ("https://www.service-public.gouv.fr/particuliers/vosdroits/N292", "生活行政", 8),
        ("https://www.service-public.gouv.fr/particuliers/vosdroits/N19808", "留学与大学", 7),
        ("https://www.service-public.gouv.fr/particuliers/vosdroits/N18944", "宠物与犬税", 6),
    ]
    for hub, cat, cap in fr_hubs:
        try:
            r = c.get(hub, timeout=15.0)
            if r.status_code != 200:
                continue
            soup = BeautifulSoup(r.text, "lxml")
            cnt = 0
            for a in soup.find_all("a", href=True):
                m = re.search(r"(/particuliers/vosdroits/F\d+)", a["href"])
                if not m:
                    continue
                label = a.get_text(" ", strip=True)
                if len(label) < 8 or EXCLUDE_RE.search(label):
                    continue
                full_url = f"https://www.service-public.gouv.fr{m.group(1)}"
                sk = f"fr_sp_{m.group(1).split('/')[-1].lower()}"
                if full_url in seen_urls or sk in seen_keys:
                    continue
                sources_by_cc["FR"]["entries"].append({
                    "service_key": sk,
                    "url": full_url,
                    "category": cat,
                    "tags": ["法国官方", "Service-Public"],
                })
                seen_urls.add(full_url)
                seen_keys.add(sk)
                added["FR"] = added.get("FR", 0) + 1
                cnt += 1
                if cnt >= cap:
                    break
        except Exception:
            pass

    # --- 4. NL 荷兰补齐：government.nl 医保/驾照/税务/租房 + nvwa 宠物入境 ---
    nl_gov_hubs = [
        ("https://www.government.nl/topics/health-insurance", "医保与保险", 8),
        ("https://www.government.nl/topics/driving-licence", "交通与驾照", 7),
        ("https://www.government.nl/topics/income-tax", "税务与社保", 7),
        ("https://www.government.nl/topics/housing", "生活行政", 7),
    ]
    for hub, cat, cap in nl_gov_hubs:
        lks = scrape_links(c, hub, r'href="(/themes/[a-z0-9/_-]+|/topics/[a-z0-9/_-]+)"', "https://www.government.nl")
        cnt = 0
        for u in lks:
            if u.rstrip("/").count("/") < 5:
                continue
            if push("NL", "nl_gov", u, cat, ["荷兰中央政府", "Government.nl"], {
                "publisher": "Government of the Netherlands",
                "source_name": "荷兰中央政府 Government.nl",
            }):
                cnt += 1
                if cnt >= cap:
                    break
    push("NL", "nl_nvwa", "https://english.nvwa.nl/topics/travelling-to-the-netherlands-with-your-dog-or-cat", "宠物与犬税", ["带宠入荷", "NVWA检疫"], {
        "publisher": "Netherlands Food and Consumer Product Safety Authority (NVWA)",
        "source_name": "荷兰食品与消费品安全局 NVWA",
    })

    # --- 5. EU 欧盟补齐：带宠旅行、驾照细则、社保医保 ---
    eu_direct = [
        ("https://europa.eu/youreurope/citizens/travel/carry/animal-plant/index_en.htm", "宠物与犬税", ["欧盟宠物护照", "带宠跨国"]),
        ("https://europa.eu/youreurope/citizens/vehicles/driving-licence/get-driving-licence/index_en.htm", "交通与驾照", ["欧盟考驾照", "Your Europe"]),
        ("https://europa.eu/youreurope/citizens/vehicles/driving-licence/driving-licence-renewal-exchange/index_en.htm", "交通与驾照", ["欧盟驾照更新", "Your Europe"]),
        ("https://europa.eu/youreurope/citizens/vehicles/registration/registration-abroad/index_en.htm", "交通与驾照", ["欧盟车辆上牌", "Your Europe"]),
        ("https://europa.eu/youreurope/citizens/vehicles/insurance/validity/index_en.htm", "交通与驾照", ["欧盟车险", "Your Europe"]),
        ("https://europa.eu/youreurope/citizens/work/social-security-and-benefits/social-security-cover-abroad/index_en.htm", "税务与社保", ["跨国社保", "Your Europe"]),
    ]
    for u, cat, tags in eu_direct:
        push("EU", "eu_ye", u, cat, tags)

    # --- 6. IE 爱尔兰补齐：医保、留学、驾照、签证/工作深层 ---
    ie_urls = scrape_links(c, "https://www.citizensinformation.ie/sitemap.xml", r"<loc>(https://www\.citizensinformation\.ie/en/[^<]+)</loc>")
    ie_quotas = [
        ("https://www.citizensinformation.ie/en/health/", "医保与保险", 8),
        ("https://www.citizensinformation.ie/en/education/third-level-education/", "留学与大学", 7),
        ("https://www.citizensinformation.ie/en/travel-and-recreation/motoring/driver-licensing/", "交通与驾照", 6),
        ("https://www.citizensinformation.ie/en/moving-country/visas-for-ireland/", "居留与签证", 6),
        ("https://www.citizensinformation.ie/en/moving-country/working-in-ireland/", "工作与蓝卡", 6),
    ]
    for pref, cat, cap in ie_quotas:
        cnt = 0
        for u in ie_urls:
            if not u.startswith(pref) or u.rstrip("/").count("/") < 6:
                continue
            if push("IE", "ie_cit", u, cat, ["爱尔兰官方", "Citizens Information"]):
                cnt += 1
                if cnt >= cap:
                    break

    # --- 7. CH 瑞士补齐：教育留学、交通驾照、工作 ---
    ch_urls = scrape_links(c, "https://www.ch.ch/sitemap.xml", r"<loc>(https://www\.ch\.ch/en/[^<]+)</loc>")
    ch_quotas = [
        ("https://www.ch.ch/en/vehicles-and-traffic/", "交通与驾照", 8),
        ("https://www.ch.ch/en/school-and-education/", "留学与大学", 7),
        ("https://www.ch.ch/en/work/", "工作与蓝卡", 7),
    ]
    for pref, cat, cap in ch_quotas:
        cnt = 0
        for u in ch_urls:
            if not u.startswith(pref) or u.rstrip("/").count("/") < 5:
                continue
            if push("CH", "ch_chch", u, cat, ["瑞士官方", "ch.ch"]):
                cnt += 1
                if cnt >= cap:
                    break

    # --- 8. SE 瑞典补齐：税务/人口号、社保医保、驾照、宠物 ---
    se_skatte_lks = scrape_links(
        c,
        "https://www.skatteverket.se/servicelankar/otherlanguages/inenglishengelska/individualsandemployees.4.7be5268414bea064694c40c.html",
        r'href="(/servicelankar/otherlanguages/inenglishengelska/individualsandemployees/[a-z0-9/_.-]+\.html)"',
        "https://www.skatteverket.se",
    )
    for u in se_skatte_lks[:10]:
        push("SE", "se_skatte", u, infer_cat(u, "税务与社保"), ["瑞典税务局", "Skatteverket"], {
            "publisher": "Skatteverket (Swedish Tax Agency)",
            "source_name": "瑞典税务局 Skatteverket",
        })
    se_fk_lks = scrape_links(
        c,
        "https://www.forsakringskassan.se/english/moving-to-working-studying-or-newly-arrived-in-sweden",
        r'href="(/english/[a-z0-9/_-]+)"',
        "https://www.forsakringskassan.se",
    )
    cnt_fk = 0
    for u in se_fk_lks:
        if u.rstrip("/").count("/") < 4:
            continue
        if push("SE", "se_fk", u, infer_cat(u, "医保与保险"), ["瑞典社保局", "Försäkringskassan"], {
            "publisher": "Försäkringskassan (Swedish Social Insurance Agency)",
            "source_name": "瑞典社会保险局 Försäkringskassan",
        }):
            cnt_fk += 1
            if cnt_fk >= 8:
                break
    push("SE", "se_drive", "https://www.transportstyrelsen.se/en/road/driving-licences/i-have-a-driving-licence/foreign-driving-licences-in-sweden/", "交通与驾照", ["瑞典换驾照", "Transportstyrelsen"], {
        "publisher": "Transportstyrelsen (Swedish Transport Agency)",
        "source_name": "瑞典交通局 Transportstyrelsen",
    })
    push("SE", "se_pet", "https://jordbruksverket.se/languages/english/swedish-board-of-agriculture/animals/pets---trade-and-travel/movement-of-dogs-cats-and-ferrets", "宠物与犬税", ["带宠入瑞典", "农业署检疫"], {
        "publisher": "Jordbruksverket (Swedish Board of Agriculture)",
        "source_name": "瑞典农业署 Jordbruksverket",
    })

    # --- 9. ES 西班牙放开 administracion.gob.es 全主题（184 篇里补居留/工作/入籍/税务/交通/生活） ---
    es_lks = scrape_links(
        c,
        "https://administracion.gob.es/pag_Home/en/Tu-espacio-europeo/derechos-obligaciones/ciudadanos/residencia.html",
        r'href="(/en/tu-espacio-europeo/derechos-obligaciones/ciudadanos/[^"#?]+)"',
        "https://administracion.gob.es",
    )
    es_quotas = [
        ("/residencia/", "居留与签证", 8),
        ("/trabajo-jubilacion/", "工作与蓝卡", 8),
        ("/impuestos/", "税务与社保", 7),
        ("/vehiculos/", "交通与驾照", 6),
        ("/consumidores/", "生活行政", 5),
        ("/asistencia-sanitaria/", "医保与保险", 5),
    ]
    for sec, cat, cap in es_quotas:
        cnt = 0
        for u in es_lks:
            if sec not in u.lower() or u.rstrip("/").count("/") < 6:
                continue
            if push("ES", "es_admin", u.rstrip("/"), cat, ["西班牙官方", "Administración"]):
                cnt += 1
                if cnt >= cap:
                    break

    # --- 10. AT 奥地利补齐：留学、交通、生活、医保 ---
    at_hubs = [
        ("https://www.oesterreich.gv.at/en/themen/bildung_und_ausbildung", "留学与大学", 6),
        ("https://www.oesterreich.gv.at/en/themen/mobilitaet", "交通与驾照", 6),
        ("https://www.oesterreich.gv.at/en/themen/bauen_und_wohnen", "生活行政", 5),
        ("https://www.oesterreich.gv.at/en/themen/gesundheit", "医保与保险", 5),
    ]
    for hub, cat, cap in at_hubs:
        lks = scrape_links(c, hub, r'href="(/en/themen/[a-z0-9_/-]+)"', "https://www.oesterreich.gv.at")
        cnt = 0
        for u in lks:
            if u.rstrip("/").count("/") < 4:
                continue
            if push("AT", "at_oegv", u.rstrip("/"), cat, ["奥地利官方", "oesterreich.gv.at"], {
                "publisher": "Austrian Federal Chancellery (oesterreich.gv.at)",
                "source_name": "奥地利联邦政务门户 oesterreich.gv.at",
            }):
                cnt += 1
                if cnt >= cap:
                    break

    # --- 11. IT 意大利补齐：税务局 + INPS 社保 + EURAXESS Italy 全主题 ---
    push("IT", "it_entrate", "https://www.agenziaentrate.gov.it/portale/web/english/nse/individuals/tax-identification-number-for-foreign-citizens", "税务与社保", ["意大利税号", "Codice Fiscale"], {
        "publisher": "Agenzia delle Entrate (Italian Revenue Agency)",
        "source_name": "意大利税务局 Agenzia delle Entrate",
    })
    it_inps_lks = scrape_links(c, "https://www.inps.it/it/en.html", r'href="(/it/en/[a-z0-9/_-]+\.html)"', "https://www.inps.it")
    for u in it_inps_lks[:6]:
        push("IT", "it_inps", u, infer_cat(u, "税务与社保"), ["意大利社保局", "INPS"], {
            "publisher": "INPS (Italian National Social Security Institute)",
            "source_name": "意大利国家社保局 INPS",
        })
    it_euraxess = scrape_links(c, "https://www.euraxess.it/italy/information-assistance", r'href="(/italy/information-assistance/[a-z0-9/_-]+)"', "https://www.euraxess.it")
    for u in it_euraxess[:12]:
        push("IT", "it_euraxess", u, infer_cat(u, "生活行政"), ["意大利官方人才门户", "EURAXESS"], {
            "publisher": "EURAXESS Italy (Ministry of University & Research)",
            "source_name": "意大利官方外籍落地门户 EURAXESS Italy",
        })

    return added


def build_new_6_countries(c: httpx.Client, sources_by_cc: dict[str, dict[str, Any]], seen_urls: set[str], seen_keys: set[str]) -> dict[str, int]:
    added: dict[str, int] = {}

    def push(cc: str, prefix: str, url: str, cat: str, tags: list[str], extra: dict[str, Any] | None = None) -> bool:
        ok = add_item(sources_by_cc[cc]["entries"], seen_urls, seen_keys, prefix, url, cat, tags, extra)
        if ok:
            added[cc] = added.get(cc, 0) + 1
        return ok

    # --- 1. FI 芬兰：infofinland.fi/en (全主题官方多语种百科) + migri.fi ---
    fi_infofin = scrape_links(c, "https://www.infofinland.fi/en", r'href="(/en/[a-z0-9-]+/[a-z0-9/_-]+)"', "https://www.infofinland.fi")
    fi_sections = [
        ("/en/moving-to-finland/", "居留与签证", 8),
        ("/en/work-and-enterprise/", "工作与蓝卡", 6),
        ("/en/education/", "留学与大学", 5),
        ("/en/health/", "医保与保险", 5),
        ("/en/housing/", "生活行政", 5),
        ("/en/family/", "家庭与福利", 5),
        ("/en/settling-in-finland/", "生活行政", 6),
    ]
    for sec, cat, cap in fi_sections:
        cnt = 0
        for u in fi_infofin:
            if sec not in u.lower():
                continue
            if push("FI", "fi_info", u, infer_cat(u, cat), ["芬兰官方", "InfoFinland"]):
                cnt += 1
                if cnt >= cap:
                    break
    # 补充几个 migri.fi 核心直链
    migri_lks = scrape_links(c, "https://migri.fi/en/first-residence-permit", r'href="(/en/(?:working-in-finland|studying-in-finland|moving-to-finland-to-be-with-a-family-member|permanent-residence-permit|citizenship-for-adults)[^"#?]*)"', "https://migri.fi")
    for u in migri_lks[:8]:
        push("FI", "fi_migri", u, infer_cat(u, "居留与签证"), ["芬兰移民局", "Migri"], {
            "publisher": "Finnish Immigration Service (Migri)",
            "source_name": "芬兰移民局 Migri",
        })

    # --- 2. DK 丹麦：lifeindenmark.borger.dk/sitemap.xml (409 篇全主题一站式官站) ---
    dk_urls = scrape_links(c, "https://lifeindenmark.borger.dk/sitemap.xml", r"<loc>(https://lifeindenmark\.borger\.dk/[^<]+)</loc>")
    dk_quotas = [
        ("/coming-to-denmark/", "居留与签证", 7),
        ("/working/", "工作与蓝卡", 7),
        ("/school-and-education/", "留学与大学", 5),
        ("/health-and-sickness/", "医保与保险", 6),
        ("/housing-and-moving/", "生活行政", 6),
        ("/family-and-children/", "家庭与福利", 5),
        ("/pension/", "税务与社保", 4),
        ("/driving-and-transport/", "交通与驾照", 5),
    ]
    for sec, cat, cap in dk_quotas:
        cnt = 0
        for u in dk_urls:
            if sec not in u.lower() or u.rstrip("/").count("/") < 5:
                continue
            if push("DK", "dk_life", u, infer_cat(u, cat), ["丹麦官方", "Life in Denmark"]):
                cnt += 1
                if cnt >= cap:
                    break

    # --- 3. NO 挪威：UDI 移民局 + Skatteetaten 税务局 + Helsenorge 医保 ---
    no_udi_hubs = [
        ("https://www.udi.no/en/want-to-apply/work-immigration/", "工作与蓝卡", 6),
        ("https://www.udi.no/en/want-to-apply/studies/", "留学与大学", 4),
        ("https://www.udi.no/en/want-to-apply/family-immigration/", "家庭与福利", 4),
        ("https://www.udi.no/en/want-to-apply/permanent-residence/", "入籍与长期居留", 4),
        ("https://www.udi.no/en/want-to-apply/citizenship/", "入籍与长期居留", 4),
        ("https://www.udi.no/en/want-to-apply/visit-and-holiday/", "居留与签证", 3),
    ]
    for hub, cat, cap in no_udi_hubs:
        push("NO", "no_udi", hub, cat, ["挪威移民局", "UDI"])
        lks = scrape_links(c, hub, r'href="(/en/want-to-apply/[a-z0-9/_-]+/)"', "https://www.udi.no")
        cnt = 0
        for u in lks:
            if u.rstrip("/").count("/") < 5:
                continue
            if push("NO", "no_udi", u, cat, ["挪威移民局", "UDI"]):
                cnt += 1
                if cnt >= cap - 1:
                    break
    no_skatt = scrape_links(c, "https://www.skatteetaten.no/en/person/foreign/", r'href="(/en/person/foreign/[a-z0-9/_-]+/)"', "https://www.skatteetaten.no")
    for u in no_skatt[:8]:
        push("NO", "no_skatt", u, "税务与社保", ["挪威税务局", "Skatteetaten"], {
            "publisher": "Skatteetaten (Norwegian Tax Administration)",
            "source_name": "挪威税务局 Skatteetaten",
        })
    no_helse = scrape_links(c, "https://www.helsenorge.no/en/foreigners-in-norway/", r'href="(/en/foreigners-in-norway/[a-z0-9/_-]+/)"', "https://www.helsenorge.no")
    for u in no_helse[:8]:
        push("NO", "no_helse", u, "医保与保险", ["挪威医保", "Helsenorge"], {
            "publisher": "Helsenorge (Norwegian Directorate of Health)",
            "source_name": "挪威国家医疗门户 Helsenorge",
        })

    # --- 4. BE 比利时：布鲁塞尔外籍事务署 + 弗拉芒政务英文网 + 外交部签证 ---
    be_brussels = scrape_links(c, "https://www.commissioner.brussels/i-am-an-expat/", r'href="(/i-am-an-expat/[a-z0-9/_-]+/)"', "https://www.commissioner.brussels")
    for hub in be_brussels[:10]:
        push("BE", "be_bxl", hub, infer_cat(hub, "生活行政"), ["比利时官方", "布鲁塞尔外籍署"])
        sub = scrape_links(c, hub, r'href="(/i-am-an-expat/[a-z0-9-]+/[a-z0-9/_-]+/)"', "https://www.commissioner.brussels")
        for su in sub[:3]:
            push("BE", "be_bxl", su, infer_cat(su, "生活行政"), ["比利时官方", "布鲁塞尔外籍署"])
    be_vl = scrape_links(c, "https://www.vlaanderen.be/en/moving-housing-and-energy", r'href="(/en/[a-z0-9-]+/[a-z0-9/_-]+)"', "https://www.vlaanderen.be")
    for u in be_vl[:8]:
        push("BE", "be_vl", u, infer_cat(u, "生活行政"), ["比利时弗拉芒政府", "Vlaanderen"], {
            "publisher": "Government of Flanders (vlaanderen.be)",
            "source_name": "比利时弗拉芒政府门户",
        })
    push("BE", "be_dip", "https://diplomatie.belgium.be/en/travel-belgium/visa-belgium", "居留与签证", ["比利时外交部", "签证申请"], {
        "publisher": "FPS Foreign Affairs Belgium",
        "source_name": "比利时联邦外交部",
    })

    # --- 5. PT 葡萄牙：EURAXESS Portugal (16大落地主题) + SNS 医保 + 留学 ---
    pt_eur = scrape_links(c, "https://www.euraxess.pt/portugal/information-assistance", r'href="(/portugal/information-assistance/[a-z0-9/_-]+)"', "https://www.euraxess.pt")
    for hub in pt_eur[:18]:
        push("PT", "pt_eur", hub, infer_cat(hub, "生活行政"), ["葡萄牙官方", "EURAXESS Portugal"])
        sub = scrape_links(c, hub, r'href="(/portugal/information-assistance/[a-z0-9-]+/[a-z0-9/_-]+)"', "https://www.euraxess.pt")
        for su in sub[:3]:
            push("PT", "pt_eur", su, infer_cat(su, "生活行政"), ["葡萄牙官方", "EURAXESS Portugal"])

    # --- 6. PL 波兰：EURAXESS Poland (14大落地主题) + Study.gov.pl ---
    pl_eur = scrape_links(c, "https://www.euraxess.pl/poland/information-assistance", r'href="(/poland/information-assistance/[a-z0-9/_-]+)"', "https://www.euraxess.pl")
    for hub in pl_eur[:18]:
        push("PL", "pl_eur", hub, infer_cat(hub, "生活行政"), ["波兰官方", "EURAXESS Poland"])
        sub = scrape_links(c, hub, r'href="(/poland/information-assistance/[a-z0-9-]+/[a-z0-9/_-]+)"', "https://www.euraxess.pl")
        for su in sub[:3]:
            push("PL", "pl_eur", su, infer_cat(su, "生活行政"), ["波兰官方", "EURAXESS Poland"])
    pl_study = scrape_links(c, "https://study.gov.pl/", r'href="(/(?:why-poland|how-apply|tuition-fees|visas-and-permits|cost-living|scholarships)[^"#?]*)"', "https://study.gov.pl")
    for u in pl_study[:6]:
        push("PL", "pl_study", u, infer_cat(u, "留学与大学"), ["波兰教育部NAWA", "Study in Poland"], {
            "publisher": "Polish National Agency for Academic Exchange (NAWA)",
            "source_name": "波兰官方留学门户 Study.gov.pl",
        })

    return added


def main() -> None:
    cfg = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    sources_by_cc: dict[str, dict[str, Any]] = {}
    for s in cfg["sources"]:
        k = s.get("block_id") or s["country_code"]
        sources_by_cc[k] = s

    # 确保新增块存在（DE联邦补充、UK_NHS HTML源、以及 6 个新国家 FI/DK/NO/BE/PT/PL）
    extra_blocks = [
        {
            "block_id": "DE",
            "country_code": "DE",
            "source_lang": "de",
            "adapter": "official_html",
            "source_name": "德国联邦各部委官方门户",
            "publisher": "German Federal Ministries",
            "region_level": "联邦",
            "region_name": "Deutschland",
            "enabled": True,
            "entries": [],
        },
        {
            "block_id": "UK_NHS",
            "country_code": "UK",
            "source_lang": "en",
            "adapter": "official_html",
            "source_name": "英国国民医疗服务体系 NHS",
            "publisher": "National Health Service (NHS England)",
            "region_level": "国家级",
            "region_name": "英国",
            "enabled": True,
            "entries": [],
        },
        {
            "country_code": "FI",
            "source_lang": "en",
            "adapter": "official_html",
            "source_name": "芬兰官方综合指南 InfoFinland & 移民局 Migri",
            "publisher": "InfoFinland / Finnish Immigration Service",
            "region_level": "国家级",
            "region_name": "芬兰",
            "enabled": True,
            "entries": [],
        },
        {
            "country_code": "DK",
            "source_lang": "en",
            "adapter": "official_html",
            "source_name": "丹麦官方门户 Life in Denmark (borger.dk)",
            "publisher": "Danish Agency for Digital Government (borger.dk)",
            "region_level": "国家级",
            "region_name": "丹麦",
            "enabled": True,
            "entries": [],
        },
        {
            "country_code": "NO",
            "source_lang": "en",
            "adapter": "official_html",
            "source_name": "挪威移民局 UDI & 税务局 & 国家医疗门户",
            "publisher": "Norwegian Directorate of Immigration (UDI)",
            "region_level": "国家级",
            "region_name": "挪威",
            "enabled": True,
            "entries": [],
        },
        {
            "country_code": "BE",
            "source_lang": "en",
            "adapter": "official_html",
            "source_name": "比利时布鲁塞尔外籍事务署 & 政府门户",
            "publisher": "Commissioner.brussels / Belgian Authorities",
            "region_level": "国家级",
            "region_name": "比利时",
            "enabled": True,
            "entries": [],
        },
        {
            "country_code": "PT",
            "source_lang": "en",
            "adapter": "official_html",
            "source_name": "葡萄牙官方外籍落地门户 EURAXESS Portugal",
            "publisher": "FCT / EURAXESS Portugal",
            "region_level": "国家级",
            "region_name": "葡萄牙",
            "enabled": True,
            "entries": [],
        },
        {
            "country_code": "PL",
            "source_lang": "en",
            "adapter": "official_html",
            "source_name": "波兰官方外籍落地门户 EURAXESS Poland & NAWA",
            "publisher": "NAWA / EURAXESS Poland",
            "region_level": "国家级",
            "region_name": "波兰",
            "enabled": True,
            "entries": [],
        },
    ]

    for blk in extra_blocks:
        k = blk.get("block_id") or blk["country_code"]
        if k not in sources_by_cc:
            cfg["sources"].append(blk)
            sources_by_cc[k] = blk

    seen_urls: set[str] = set()
    seen_keys: set[str] = set()
    for s in cfg["sources"]:
        for e in s.get("entries", []):
            seen_urls.add(e["url"])
            seen_keys.add(e["service_key"])

    with httpx.Client(headers=HEADERS, follow_redirects=True, timeout=18.0) as c:
        print("=== Phase A: 11 国跨部委盲区定向补齐 ===")
        g_added = build_gap_fills(c, sources_by_cc, seen_urls, seen_keys)
        print("Gap fills added:", g_added, "subtotal:", sum(g_added.values()))

        print("\n=== Phase B: 新增 6 个欧洲国家（FI/DK/NO/BE/PT/PL）===")
        n_added = build_new_6_countries(c, sources_by_cc, seen_urls, seen_keys)
        print("New 6 countries added:", n_added, "subtotal:", sum(n_added.values()))

    CONFIG_PATH.write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8")
    totals: dict[str, int] = {}
    for s in cfg["sources"]:
        cc = s["country_code"]
        totals[cc] = totals.get(cc, 0) + len(s.get("entries", []))
    print("\n=== Final Registry Totals (17 Countries/Regions) ===")
    for cc, cnt in sorted(totals.items(), key=lambda kv: -kv[1]):
        print(f"  {cc}: {cnt}")
    print("Total registry entries:", sum(totals.values()))


if __name__ == "__main__":
    main()
