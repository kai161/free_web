from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent
BASE = "https://www.freetools.best/"


def site_pages():
    for folder in (ROOT, ROOT / 'en', ROOT / 'es', ROOT / 'pt'):
        for page in sorted(folder.glob("*.html")):
            if page.name not in {"404.html", "nav.html"}:
                path = page.relative_to(ROOT).as_posix()
                if page.name == 'index.html':
                    path = path.removesuffix('index.html')
                yield BASE + path, page


def generate_sitemap():
    urls = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for url, _ in site_pages():
        ET.SubElement(ET.SubElement(urls, "url"), "loc").text = url
    ET.indent(urls)
    ET.ElementTree(urls).write(ROOT / "sitemap.xml", encoding="utf-8", xml_declaration=True)


if __name__ == "__main__":
    generate_sitemap()
