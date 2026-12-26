from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent
BASE = "https://freetools.best/"


def generate_sitemap():
    urls = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for page in sorted(ROOT.glob("*.html")):
        if page.name in {"404.html", "nav.html"}:
            continue
        path = "" if page.name == "index.html" else page.name
        ET.SubElement(ET.SubElement(urls, "url"), "loc").text = BASE + path
    ET.indent(urls)
    ET.ElementTree(urls).write(ROOT / "sitemap.xml", encoding="utf-8", xml_declaration=True)


if __name__ == "__main__":
    generate_sitemap()
