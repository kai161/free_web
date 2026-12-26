"""Local SEO checks. --submit requires a published sitemap and an OAuth token
with https://www.googleapis.com/auth/webmasters in GSC_ACCESS_TOKEN.
"""
import argparse
import json
import os
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, urljoin
from urllib.request import Request, urlopen
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parent
BASE = 'https://freetools.best/'
SITEMAP = BASE + 'sitemap.xml'


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.title = ''
        self.metadata = {}
        self.links = set()
        self.canonical = []
        self.headings = 0
        self.capture = None
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        if tag == 'link' and fields.get('rel') == 'canonical':
            self.canonical.append(fields['href'])
        elif tag == 'meta' and 'name' in fields:
            self.metadata[fields['name']] = fields.get('content', '')
        elif tag == 'h1':
            self.headings += 1
        elif tag == 'a' and 'href' in fields:
            self.links.add(urljoin(BASE, fields['href']))
        elif tag == 'title':
            self.capture = 'title'
        elif tag == 'script' and fields.get('type') == 'application/ld+json':
            self.capture = 'json'

    def handle_data(self, data):
        if self.capture == 'title':
            self.title += data
        if self.capture == 'json':
            json.loads(data)

    def handle_endtag(self, tag):
        if tag in ('script', 'title'):
            self.capture = None


def locations(xml):
    return [el.text for el in ElementTree.fromstring(xml).findall('.//{*}loc')]


def validate():
    urls = locations((ROOT / 'sitemap.xml').read_bytes())
    pages = {
        BASE + ('' if p.name == 'index.html' else p.name): Page(p.read_text('utf8'))
        for p in ROOT.glob('*.html') if p.name not in {'404.html', 'nav.html'}
    }
    if set(urls) != pages.keys() or len(urls) != len(pages):
        raise ValueError('Regenerate sitemap.xml with generate_sitemap.py')
    if 'Sitemap: ' + SITEMAP not in (ROOT / 'robots.txt').read_text('utf8').splitlines():
        raise ValueError('Wrong robots.txt sitemap URL')
    titles, descriptions = set(), set()
    for url, page in pages.items():
        desc = page.metadata.get('description')
        if not page.title or not desc or page.title in titles or desc in descriptions:
            raise ValueError('Missing or duplicate title/description at ' + url)
        titles.add(page.title)
        descriptions.add(desc)
        if page.canonical != [url] or page.headings != 1 or 'noindex' in page.metadata.get('robots', '').lower():
            raise ValueError('Check canonical, H1 and robots at ' + url)
        if url != BASE and url not in pages[BASE].links:
            raise ValueError('Missing homepage link to ' + url)
        for link in page.links:
            if link.startswith(BASE) and link.endswith('.html') and link not in pages and link != BASE + 'index.html':
                raise ValueError('Broken tool link ' + link)
    print(f'{len(pages)} pages passed local SEO checks')
    return urls


def submit(urls):
    token = os.environ.get('GSC_ACCESS_TOKEN')
    if not token:
        raise SystemExit('Set GSC_ACCESS_TOKEN locally with the webmasters scope.')
    with urlopen(SITEMAP, timeout=15) as response:
        if response.url != SITEMAP or sorted(locations(response.read())) != sorted(urls):
            raise SystemExit('Published sitemap differs from the checked local sitemap.')
    site = quote('sc-domain:freetools.best', safe='')
    path = quote(SITEMAP, safe='')
    endpoint = f'https://www.googleapis.com/webmasters/v3/sites/{site}/sitemaps/{path}'
    request = Request(endpoint, method='PUT', headers={'Authorization': 'Bearer ' + token})
    with urlopen(request, timeout=20) as response:
        print(f'Sitemap submitted (HTTP {response.status}). Indexing is determined by Google.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--submit', action='store_true', help='Submit the published sitemap to Google Search Console')
    args = parser.parse_args()
    checked = validate()
    if args.submit:
        submit(checked)
