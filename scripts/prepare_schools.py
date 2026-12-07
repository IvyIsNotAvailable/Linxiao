#!/usr/bin/env python3
"""Build the static school dataset for 邻校 (Linxiao).

Sources, both used under the Open Government Licence v3.0:

- Department for Education, Get Information about Schools, all-establishments
  extract ``edubasealldataYYYYMMDD.csv``.
  https://ea-edubase-api-prod.azurewebsites.net/edubase/downloads/public/edubasealldataYYYYMMDD.csv
- Ofsted, Management information — state-funded schools — latest inspections
  as at 31 October 2026.
  https://www.gov.uk/government/statistical-data-sets/monthly-management-information-ofsteds-school-inspections-outcomes

The script keeps open state-funded schools in England (mainstream, state-funded
special, university technical colleges, studio schools and city technology
colleges) and open independent schools in England. It drops Welsh
establishments, British schools overseas, nurseries, pupil referral units,
alternative provision, secure units and 16-19 only institutions.

Independent schools are tagged separately. Ofsted grades are joined only from
the state-funded management-information file. Independent schools inspected by
ISI stay unrated. Boarding and the registered inspectorate are copied from
GIAS when present.

Easting/Northing (OSGB36 / EPSG:27700) are converted to WGS84 with the Ordnance
Survey transverse Mercator formulas and the published OSGB36→WGS84 Helmert
parameters. Checked against pyproj during development; agreement was well
under a metre, which is tighter than the Helmert-versus-OSTN15 difference.

Ofsted overall ratings use the column ``Latest OEIF overall effectiveness``
and only when Ofsted says that graded inspection relates to the school's
current URN.

    1 Outstanding
    2 Good
    3 Requires improvement
    4 Inadequate

``Not judged``, blank, and grades that belong to a previous URN are stored as
no overall rating. Report-card area judgements are not turned into an overall
grade. Nothing in this file is invented.

Usage:
    python3 scripts/prepare_schools.py
    python3 scripts/prepare_schools.py --gias data/raw/gias.csv --ofsted data/raw/ofsted.csv
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import sys
import urllib.request
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUT = ROOT / "public" / "schools.json"

GIAS_FALLBACK_DATE = "20261207"
OFSTED_URL = (
    "https://assets.publishing.service.gov.uk/media/6af2dfeb8b63641b15a5c8ba/"
    "Management_information_-_state-funded_schools_-_latest_inspections_as_at_31_October_2026.csv"
)
OFSTED_AS_AT = "2026-10-31"
USER_AGENT = "linxiao-data-prep/1.0 (school finder demo; Open Government Licence)"

INCLUDE_TYPES = {
    "Community school": "co",
    "Community special school": "co",
    "Voluntary aided school": "vo",
    "Voluntary controlled school": "vo",
    "Foundation school": "fo",
    "Foundation special school": "fo",
    "Academy converter": "ac",
    "Academy sponsor led": "ac",
    "Academy special converter": "ac",
    "Academy special sponsor led": "ac",
    "Free schools": "ac",
    "Free schools special": "ac",
    "University technical college": "ac",
    "Studio schools": "ac",
    "City technology college": "ac",
}

INDEPENDENT_TYPES = {
    "Other independent school": "id",
    "Other independent special school": "id",
}

PHASE_MAP = {
    "Primary": "p",
    "Middle deemed primary": "p",
    "Secondary": "s",
    "Middle deemed secondary": "s",
    "All-through": "a",
}

RATING_MAP = {"1": "o", "2": "g", "3": "r", "4": "i"}

NOT_FAITH = {"", "does not apply", "none", "not applicable"}


def download(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    print(f"downloading {url}", file=sys.stderr)
    with urllib.request.urlopen(req, timeout=180) as response, dest.open("wb") as handle:
        while True:
            chunk = response.read(1024 * 256)
            if not chunk:
                break
            handle.write(chunk)
    print(f"wrote {dest} ({dest.stat().st_size} bytes)", file=sys.stderr)


def gias_url(day: str) -> str:
    return (
        "https://ea-edubase-api-prod.azurewebsites.net/edubase/downloads/public/"
        f"edubasealldata{day}.csv"
    )


def fetch_latest_gias(dest: Path) -> str:
    """Try today, then walk backwards. HEAD on this host returns 500; GET is used."""
    today = datetime.now(timezone.utc).date()
    last_error = "no attempt"
    for back in range(0, 14):
        day = today.fromordinal(today.toordinal() - back).strftime("%Y%m%d")
        url = gias_url(day)
        try:
            download(url, dest)
        except Exception as exc:  # noqa: BLE001 — try the previous day's extract
            last_error = f"{day}: {exc}"
            if dest.exists():
                dest.unlink()
            continue
        if dest.stat().st_size > 1_000_000:
            return day
        dest.unlink(missing_ok=True)
        last_error = f"{day}: file too small"
    raise SystemExit(f"Could not download a GIAS extract. Last error: {last_error}")


def osgb_to_wgs84(easting: float, northing: float) -> tuple[float, float]:
    """Return (latitude, longitude) in WGS84 degrees."""
    a, b = 6377563.396, 6356256.909
    f0 = 0.9996012717
    lat0 = math.radians(49)
    lon0 = math.radians(-2)
    n0, e0 = -100000.0, 400000.0
    e2 = 1 - (b * b) / (a * a)
    n = (a - b) / (a + b)
    n2 = n * n
    n3 = n2 * n

    lat = lat0
    meridional = 0.0
    for _ in range(24):
        lat = (northing - n0 - meridional) / (a * f0) + lat
        dlat = lat - lat0
        ma = (1 + n + (5 / 4) * n2 + (5 / 4) * n3) * dlat
        mb = (3 * n + 3 * n2 + (21 / 8) * n3) * math.sin(dlat) * math.cos(lat + lat0)
        mc = ((15 / 8) * n2 + (15 / 8) * n3) * math.sin(2 * dlat) * math.cos(2 * (lat + lat0))
        md = (35 / 24) * n3 * math.sin(3 * dlat) * math.cos(3 * (lat + lat0))
        meridional = b * f0 * (ma - mb + mc - md)
        if abs(northing - n0 - meridional) < 1e-4:
            break

    sin_lat = math.sin(lat)
    cos_lat = math.cos(lat)
    nu = a * f0 / math.sqrt(1 - e2 * sin_lat * sin_lat)
    rho = a * f0 * (1 - e2) / (1 - e2 * sin_lat * sin_lat) ** 1.5
    eta2 = nu / rho - 1
    tan_lat = math.tan(lat)
    vii = tan_lat / (2 * rho * nu)
    viii = tan_lat / (24 * rho * nu**3) * (5 + 3 * tan_lat**2 + eta2 - 9 * tan_lat**2 * eta2)
    ix = tan_lat / (720 * rho * nu**5) * (61 + 90 * tan_lat**2 + 45 * tan_lat**4)
    x = 1 / (cos_lat * nu)
    xi = 1 / (cos_lat * 6 * nu**3) * (nu / rho + 2 * tan_lat**2)
    xii = 1 / (cos_lat * 120 * nu**5) * (5 + 28 * tan_lat**2 + 24 * tan_lat**4)
    xiia = 1 / (cos_lat * 5040 * nu**7) * (
        61 + 662 * tan_lat**2 + 1320 * tan_lat**4 + 720 * tan_lat**6
    )
    de = easting - e0
    lat_os = lat - vii * de**2 + viii * de**4 - ix * de**6
    lon_os = lon0 + x * de - xi * de**3 + xii * de**5 - xiia * de**7

    tx, ty, tz = 446.448, -125.157, 542.060
    rx, ry, rz = (math.radians(v / 3600) for v in (0.1502, 0.2470, 0.8421))
    scale = -20.4894 * 1e-6
    sin_lat = math.sin(lat_os)
    cos_lat = math.cos(lat_os)
    sin_lon = math.sin(lon_os)
    cos_lon = math.cos(lon_os)
    nu = a / math.sqrt(1 - e2 * sin_lat * sin_lat)
    x1 = nu * cos_lat * cos_lon
    y1 = nu * cos_lat * sin_lon
    z1 = nu * (1 - e2) * sin_lat
    x2 = tx + (1 + scale) * x1 - rz * y1 + ry * z1
    y2 = ty + rz * x1 + (1 + scale) * y1 - rx * z1
    z2 = tz - ry * x1 + rx * y1 + (1 + scale) * z1

    a_w, b_w = 6378137.000, 6356752.3141
    e2_w = 1 - (b_w * b_w) / (a_w * a_w)
    p = math.hypot(x2, y2)
    lat_w = math.atan2(z2, p * (1 - e2_w))
    for _ in range(8):
        nu_w = a_w / math.sqrt(1 - e2_w * math.sin(lat_w) ** 2)
        lat_w = math.atan2(z2 + e2_w * nu_w * math.sin(lat_w), p)
    lon_w = math.atan2(y2, x2)
    return math.degrees(lat_w), math.degrees(lon_w)


def blank(value: str | None) -> str:
    if value is None:
        return ""
    text = value.strip()
    if text.upper() == "NULL":
        return ""
    return text


def to_int(value: str | None) -> int | None:
    text = blank(value).replace(",", "")
    if not text:
        return None
    try:
        return int(float(text))
    except ValueError:
        return None


def to_float(value: str | None) -> float | None:
    text = blank(value).replace(",", "")
    if not text:
        return None
    try:
        return float(text)
    except ValueError:
        return None


def parse_uk_date(value: str) -> str:
    text = blank(value)
    if not text:
        return ""
    separator = "/" if "/" in text else "-" if "-" in text else ""
    if not separator:
        return ""
    parts = text.split(separator)
    if len(parts) < 3:
        return ""
    first, month, last = parts[:3]
    if len(first) == 4:
        year, day = first, last
    else:
        day, year = first, last
    try:
        return f"{int(year):04d}-{int(month):02d}-{int(day):02d}"
    except ValueError:
        return ""


def website(value: str) -> str:
    text = blank(value)
    if not text or " " in text:
        return ""
    lower = text.lower()
    if lower.startswith("https://") or lower.startswith("http://"):
        return text
    if lower.startswith("www.") or "." in text:
        return "https://" + text.lstrip("/")
    return ""


def phase_for(
    official: str,
    low: int | None,
    high: int | None,
    allow_age_fallback: bool,
) -> tuple[str, int] | None:
    """Map a GIAS phase onto primary / secondary / all-through.

    State special schools and independent schools are usually published as
    "Not applicable". The statutory age range is then used only as a filter
    bucket. The official phase string is kept beside it.
    """
    if official in PHASE_MAP:
        return PHASE_MAP[official], 0
    if not allow_age_fallback or official != "Not applicable":
        return None
    if low is None or high is None:
        return "a", 1
    if high <= 11:
        return "p", 1
    if low >= 11:
        return "s", 1
    return "a", 1


def load_ofsted(path: Path) -> dict[int, tuple[str, str]]:
    ratings: dict[int, tuple[str, str]] = {}
    with path.open(newline="", encoding="utf-8-sig") as handle:
        for row in csv.DictReader(handle):
            urn = to_int(row.get("URN"))
            if urn is None:
                continue
            relates = blank(row.get("Does the latest OEIF graded inspection relate to the URN of the current school?"))
            grade = blank(row.get("Latest OEIF overall effectiveness"))
            if relates != "Yes" or grade not in RATING_MAP:
                continue
            inspected = parse_uk_date(row.get("Inspection start date of latest OEIF graded inspection", ""))
            ratings[urn] = (RATING_MAP[grade], inspected)
    return ratings


def address_of(row: dict[str, str]) -> str:
    parts: list[str] = []
    for key in ("Street", "Locality", "Address3", "Town"):
        part = blank(row.get(key))
        if part and part not in parts:
            parts.append(part)
    return ", ".join(parts)


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    radius = 6371.0088
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * radius * math.asin(min(1, math.sqrt(h)))


def postcode_points(postcodes: list[str]) -> dict[str, tuple[float, float]]:
    payload = json.dumps({"postcodes": postcodes}).encode()
    req = urllib.request.Request(
        "https://api.postcodes.io/postcodes",
        data=payload,
        headers={"User-Agent": USER_AGENT, "Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=30) as response:
        body = json.load(response)
    found: dict[str, tuple[float, float]] = {}
    for item in body.get("result", []):
        result = item.get("result")
        query = item.get("query")
        if result and query:
            found[query] = (result["latitude"], result["longitude"])
    return found


def nearest(schools: list[dict], lat: float, lng: float, limit: int = 5) -> list[tuple[float, dict]]:
    ranked = [(haversine_km(lat, lng, s["lat"], s["lng"]), s) for s in schools]
    ranked.sort(key=lambda item: item[0])
    return ranked[:limit]


def build(gias_path: Path, ofsted_path: Path, gias_date: str) -> dict:
    ratings = load_ofsted(ofsted_path)
    schools: list[dict] = []
    skipped: Counter[str] = Counter()
    census_dates: Counter[str] = Counter()
    religions: Counter[str] = Counter()
    seen: set[int] = set()

    with gias_path.open(newline="", encoding="cp1252") as handle:
        for row in csv.DictReader(handle):
            if blank(row.get("EstablishmentStatus (name)")) != "Open":
                skipped["closed"] += 1
                continue
            type_name = blank(row.get("TypeOfEstablishment (name)"))
            if type_name in INCLUDE_TYPES:
                sector = "st"
                type_code = INCLUDE_TYPES[type_name]
            elif type_name in INDEPENDENT_TYPES:
                sector = "in"
                type_code = INDEPENDENT_TYPES[type_name]
            else:
                skipped["type"] += 1
                continue
            if blank(row.get("EstablishmentTypeGroup (name)")) == "Welsh schools":
                skipped["wales"] += 1
                continue
            if blank(row.get("GOR (name)")) == "Wales":
                skipped["wales"] += 1
                continue
            country = blank(row.get("Country (name)"))
            if country not in {"", "United Kingdom"}:
                skipped["overseas"] += 1
                continue

            low = to_int(row.get("StatutoryLowAge"))
            high = to_int(row.get("StatutoryHighAge"))
            special = "special" in type_name.lower()
            official_phase = blank(row.get("PhaseOfEducation (name)"))
            phased = phase_for(official_phase, low, high, special or sector == "in")
            if phased is None:
                skipped["phase"] += 1
                continue
            phase, derived = phased

            easting = to_float(row.get("Easting"))
            northing = to_float(row.get("Northing"))
            if easting is None or northing is None or easting <= 0 or northing <= 0:
                skipped["grid"] += 1
                continue
            lat, lng = osgb_to_wgs84(easting, northing)
            if not (49.8 <= lat <= 55.9 and -6.6 <= lng <= 1.9):
                skipped["bbox"] += 1
                continue

            urn = to_int(row.get("URN"))
            if urn is None or urn in seen:
                skipped["urn"] += 1
                continue
            seen.add(urn)

            religion = blank(row.get("ReligiousCharacter (name)"))
            faith = 0 if religion.lower() in NOT_FAITH else 1
            if not faith:
                religion = ""
            else:
                religions[religion] += 1

            gender = blank(row.get("Gender (name)")).lower()
            gender_code = {"mixed": "m", "boys": "b", "girls": "g"}.get(gender, "x")
            boarding = blank(row.get("Boarders (name)"))
            if boarding.lower() in {"", "not applicable"}:
                boarding = ""
            inspectorate = blank(row.get("InspectorateName (name)"))
            if inspectorate.lower() in {"", "not applicable"}:
                inspectorate = ""
            # Grades come only from the state-funded Ofsted file. ISI inspections
            # are not converted into Outstanding / Good / RI / Inadequate.
            rating, inspected = ratings.get(urn, ("", ""))
            census = parse_uk_date(row.get("CensusDate", ""))
            if census:
                census_dates[census] += 1

            schools.append(
                {
                    "u": urn,
                    "n": blank(row.get("EstablishmentName")),
                    "ph": phase,
                    "pn": official_phase,
                    "pd": derived,
                    "sec": sector,
                    "ty": type_code,
                    "tn": type_name,
                    "sp": 1 if special else 0,
                    "fa": faith,
                    "se": 0 if sector == "in" else (1 if blank(row.get("AdmissionsPolicy (name)")) == "Selective" else 0),
                    "bo": boarding,
                    "ins": inspectorate,
                    "lo": low,
                    "hi": high,
                    "ge": gender_code,
                    "re": religion,
                    "pu": to_int(row.get("NumberOfPupils")),
                    "w": website(row.get("SchoolWebsite", "")),
                    "ad": address_of(row),
                    "pc": blank(row.get("Postcode")),
                    "la": blank(row.get("LA (name)")),
                    "lat": round(lat, 5),
                    "lng": round(lng, 5),
                    "rt": rating,
                    "rd": inspected,
                }
            )

    schools.sort(key=lambda school: school["u"])
    rating_counts = Counter(school["rt"] or "n" for school in schools)
    census_date = census_dates.most_common(1)[0][0] if census_dates else ""
    meta = {
        "name": "邻校 Linxiao",
        "generated": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "giasFile": f"edubasealldata{gias_date}.csv",
        "giasDate": f"{gias_date[:4]}-{gias_date[4:6]}-{gias_date[6:]}",
        "giasUrl": gias_url(gias_date),
        "censusDate": census_date,
        "ofstedAsAt": OFSTED_AS_AT,
        "ofstedTitle": "Management information — state-funded schools — latest inspections as at 31 October 2026",
        "ofstedUrl": OFSTED_URL,
        "licence": "Contains public sector information licensed under the Open Government Licence v3.0",
        "counts": {
            "schools": len(schools),
            "state": sum(1 for school in schools if school["sec"] == "st"),
            "independent": sum(1 for school in schools if school["sec"] == "in"),
            "independentRated": sum(1 for school in schools if school["sec"] == "in" and school["rt"]),
            "rated": sum(rating_counts[key] for key in "ogri"),
            "o": rating_counts["o"],
            "g": rating_counts["g"],
            "r": rating_counts["r"],
            "i": rating_counts["i"],
            "none": rating_counts["n"],
        },
    }
    print("skipped", dict(skipped), file=sys.stderr)
    print("counts", meta["counts"], file=sys.stderr)
    print("sectors", Counter(s["sec"] for s in schools), file=sys.stderr)
    print("phases", Counter(s["ph"] for s in schools), file=sys.stderr)
    print("types", Counter(s["ty"] for s in schools), file=sys.stderr)
    print("top religions", religions.most_common(12), file=sys.stderr)
    print("census", census_date, file=sys.stderr)
    return {"meta": meta, "schools": schools}


def sanity_check(payload: dict) -> None:
    schools = payload["schools"]
    count = len(schools)
    if not 18000 <= count <= 30000:
        raise SystemExit(f"unexpected school count: {count}")
    if payload["meta"]["counts"]["independent"] < 800:
        raise SystemExit("too few independent schools")
    if payload["meta"]["counts"]["state"] < 15000:
        raise SystemExit("too few state-funded schools")
    if payload["meta"]["counts"]["rated"] < 5000:
        raise SystemExit("too few Ofsted ratings joined; refusing to write an empty rating layer")

    anchors = postcode_points(["SW1A 1AA", "M1 1AE", "EC3A 5DE"])
    for label, (lat, lng) in anchors.items():
        closest = nearest(schools, lat, lng, 5)
        print(f"nearest {label}", file=sys.stderr)
        for km, school in closest:
            print(f"  {km:.2f} km  {school['n']}  {school['pc']}  {school['lat']},{school['lng']}", file=sys.stderr)
        if closest[0][0] > 3:
            raise SystemExit(f"no school within 3 km of {label}")

    independents = [school for school in schools if school["sec"] == "in"]
    sw_lat, sw_lng = anchors["SW1A 1AA"]
    nearest_independent = nearest(independents, sw_lat, sw_lng, 3)
    print("nearest independent to SW1A 1AA", file=sys.stderr)
    for km, school in nearest_independent:
        print(f"  {km:.2f} km  {school['n']}  {school['pc']}", file=sys.stderr)
    if not nearest_independent or nearest_independent[0][0] > 3:
        raise SystemExit("no independent school within 3 km of SW1A 1AA")

    sample = [school for school in schools if school["pc"]][:12]
    # Spread the sample through the file so it is not all City of London.
    step = max(1, len(schools) // 12)
    sample = [schools[i] for i in range(0, len(schools), step)][:12]
    looked_up = postcode_points([school["pc"] for school in sample])
    gaps = []
    for school in sample:
        point = looked_up.get(school["pc"])
        if not point:
            continue
        gap = haversine_km(school["lat"], school["lng"], point[0], point[1])
        gaps.append((gap, school["n"], school["pc"]))
    gaps.sort(reverse=True)
    print("postcode centroid gaps km", [(round(g, 2), n, pc) for g, n, pc in gaps[:8]], file=sys.stderr)
    if not gaps:
        raise SystemExit("postcode sanity check returned nothing")
    gaps_only = sorted(g for g, _, _ in gaps)
    median = gaps_only[len(gaps_only) // 2]
    if median > 2:
        raise SystemExit(f"median school-to-postcode gap is {median:.2f} km; coordinates look wrong")

    aldgate = next(school for school in schools if school["n"] == "The Aldgate School")
    aldgate_gap = haversine_km(aldgate["lat"], aldgate["lng"], anchors["EC3A 5DE"][0], anchors["EC3A 5DE"][1])
    print(f"Aldgate gap {aldgate_gap:.3f} km at {aldgate['lat']},{aldgate['lng']}", file=sys.stderr)
    if aldgate_gap > 0.8:
        raise SystemExit("The Aldgate School is too far from EC3A 5DE")


def main() -> None:
    parser = argparse.ArgumentParser(description="Prepare the 邻校 static school file")
    parser.add_argument("--gias", type=Path, help="Existing GIAS CSV")
    parser.add_argument("--ofsted", type=Path, help="Existing Ofsted latest-inspections CSV")
    parser.add_argument("--gias-date", default="", help="YYYYMMDD of the GIAS file, if --gias is set")
    args = parser.parse_args()

    if args.gias:
        gias_path = args.gias
        gias_date = args.gias_date or GIAS_FALLBACK_DATE
    else:
        RAW.mkdir(parents=True, exist_ok=True)
        gias_date = fetch_latest_gias(RAW / "gias.csv")
        gias_path = RAW / "gias.csv"
        # Keep the dated filename alongside the working copy.
        dated = RAW / f"edubasealldata{gias_date}.csv"
        if not dated.exists():
            dated.write_bytes(gias_path.read_bytes())

    if args.ofsted:
        ofsted_path = args.ofsted
    else:
        RAW.mkdir(parents=True, exist_ok=True)
        ofsted_path = RAW / "ofsted-latest-inspections.csv"
        if not ofsted_path.exists():
            download(OFSTED_URL, ofsted_path)

    payload = build(gias_path, ofsted_path, gias_date)
    sanity_check(payload)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {OUT} ({OUT.stat().st_size} bytes, {payload['meta']['counts']['schools']} schools)")


if __name__ == "__main__":
    main()
