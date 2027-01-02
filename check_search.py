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
from generate_sitemap import site_pages

ROOT = Path(__file__).resolve().parent
BASE = 'https://www.freetools.best/'
SITEMAP = 'https://www.freetools.best/sitemap.xml'


class Page(HTMLParser):
    def __init__(self, source, url):
        super().__init__()
        self.url = url
        self.alternates = {}
        self.title = ''
        self.language = None
        self.metadata = {}
        self.social = {}
        self.schemas = []
        self.links = set()
        self.canonical = []
        self.headings = 0
        self.capture = None
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        if tag == 'html':
            self.language = fields.get('lang')
        elif tag == 'meta' and 'property' in fields:
            self.social[fields['property']] = fields.get('content', '')
        elif tag == 'link' and fields.get('rel') == 'canonical':
            self.canonical.append(fields['href'])
        elif tag == 'link' and fields.get('rel') == 'alternate':
            self.alternates[fields['hreflang']] = fields['href']
        elif tag == 'meta' and 'name' in fields:
            self.metadata[fields['name']] = fields.get('content', '')
        elif tag == 'h1':
            self.headings += 1
        elif tag == 'a' and 'href' in fields:
            self.links.add(urljoin(self.url, fields['href']))
        elif tag == 'title':
            self.capture = 'title'
        elif tag == 'script' and fields.get('type') == 'application/ld+json':
            self.capture = 'json'

    def handle_data(self, data):
        if self.capture == 'title':
            self.title += data
        if self.capture == 'json':
            self.schemas.append(json.loads(data))

    def handle_endtag(self, tag):
        if tag in ('script', 'title'):
            self.capture = None


def locations(xml):
    return [el.text for el in ElementTree.fromstring(xml).findall('.//{*}loc')]


def validate():
    urls = locations((ROOT / 'sitemap.xml').read_bytes())
    pages = {url: Page(p.read_text('utf8'), url) for url, p in site_pages()}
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
        language = next((lang for lang in ('en','es','pt') if url.startswith(BASE+lang+'/')), 'zh-CN')
        home = BASE if language == 'zh-CN' else BASE+language+'/'
        if page.language != language:
            raise ValueError('Wrong HTML language at ' + url)
        if (page.social.get('og:url') != url or not page.social.get('og:title')
                or not page.social.get('og:description') or page.social.get('og:type') != 'website'):
            raise ValueError('Check Open Graph metadata at ' + url)
        kind = 'WebSite' if url == home else 'WebApplication'
        if not any(item.get('@type') == kind and item.get('url') == url
                   and item.get('inLanguage') == language for item in page.schemas):
            raise ValueError('Check structured data URL, type and language at ' + url)
        if url != home and url not in pages[home].links:
            raise ValueError('Missing homepage link to ' + url)
        slug = url[len(home):]
        zh = BASE + ('zh.html' if slug == 'image-compressor.html' else slug)
        en = BASE + 'en/' + ('image-compressor.html' if slug == 'zh.html' else slug)
        expected = {'zh-CN':zh, 'en':en, 'x-default':zh}
        for lang in ('es','pt'):
            localized = BASE+lang+'/'+slug
            if localized in pages:
                expected[lang] = localized
        if page.alternates != expected or not {zh, en} <= pages.keys():
            raise ValueError('Broken language pair at ' + url)
        for link in page.links:
            if link.startswith(BASE) and link.endswith('.html') and link not in pages and link.removesuffix('index.html') not in pages:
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
