"""Generate static English pages from root HTML, preserving shared tool logic."""
import json
from locales import PAGES, build_locales
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EN = ROOT / 'en'
BASE = 'https://www.freetools.best/'
WORDS = json.loads((ROOT / 'scripts/en.json').read_text('utf8'))
WORDS.update({'转换方式':'Mode','复制结果':'Copy result','复制':'Copy ','统计':'counts','当前北京时间：':'Local time: '})
PATTERN = re.compile('|'.join(map(re.escape, sorted(WORDS, key=len, reverse=True))))
GUIDES = {
    'markdown-editor': 'Open a UTF-8 file or paste up to 200,000 characters. Raw HTML and image markup are shown as text to avoid loading outside content. Download your work before leaving. Drafts are not stored.',
    'id-photo': 'At 300 pixels per inch, 35 × 45 mm gives 413 × 531 pixels and 2 × 2 inches gives 600 × 600. Set the print size manually. Check the issuing authority’s framing and background requirements.',
    'background-remover': 'Start with a logo or product on a plain background. The initial sample comes from the top left. Increase tolerance for uneven colors. Edge selection protects enclosed areas. Complex scenes and hair may need manual editing.',
    'random-name-picker': 'Blank lines and surrounding spaces are ignored. Identical entries count once. Add numbers to distinguish people with the same name. Each new draw starts with the full list.',
    'json-to-yaml': 'Use strings for identifiers such as "0012". Arrays and nested objects are supported. Use unique keys because duplicate keys keep only the last value.',
    'time-zone-converter': 'Choose a source city and a local time. A skipped time has no result. If clocks move back and a time occurs twice, choose the earlier or later occurrence. Rules come from your browser.',
    'bulk-image-compressor': 'Use WebP to keep transparency. JPG uses a white background. The size limit only shrinks larger images. Numbered names keep duplicate filenames separate.',
    'heic-to-jpg': 'Choose one HEIC or HEIF file. The first still image is exported without the motion clip or original camera metadata. Lower quality to reduce file size.',
    'pdf-compress': 'Try Balanced for photos and High detail for small print. Keep the original for signatures, forms and links. Text PDFs may grow when rasterized.',
    'zh': 'Set a size limit in KB to adjust quality automatically. If the file is still too large, the tool reduces pixel dimensions. Choose Manual to keep the original dimensions.',
    'image-convert': 'Use PNG or WebP to preserve transparency. For JPG, transparent pixels are placed on a white background. Adjust quality to balance size and detail.',
    'image-resize': 'Lock the aspect ratio to calculate the second dimension automatically. Unlock it only when stretching the image is acceptable.',
    'image-crop': 'Choose 1:1 for a profile photo or 16:9 for a landscape cover. Zoom in to make room for moving the crop horizontally or vertically.',
    'image-to-pdf': 'Add photos together or in several batches. Use Up and Down to set the page order. Each source image gets its own page with the original aspect ratio.',
    'pdf-merge': 'Select at least two unencrypted PDFs. Reorder them before merging. Keep the originals because page copying may not preserve forms, signatures or bookmarks.',
    'pdf-split': 'Enter 1,3-5 to keep pages 1, 3, 4 and 5. To change the order, enter 3,1-2. The selected pages are saved together in one PDF.',
    'pdf-to-image': 'Leave the page field blank for the entire PDF. For selected pages enter a range such as 1,3-5. Choose PNG for fine text or JPG for photos. If you run out of memory, lower the DPI or export smaller batches.',
    'word-count': 'Character totals count Unicode code points. A single emoji may contain several of them. English words are groups of letters with optional internal apostrophes.',
    'remove-duplicates': 'The first occurrence of each line is kept. Ignoring surrounding spaces changes how lines are compared but preserves the original spacing in the output.',
    'text_diff': 'Paste the original in A and the revised version in B. Red marks removed text and green marks additions. Swap the panes to reverse the comparison.',
    'json': 'Paste JSON into either pane to check syntax. Format both documents to make structural changes easier to spot, then compare the highlighted lines.',
    'code-formatter': 'Select the language that matches your input. This tool uses simple text rules. Review comments, quoted strings and whitespace before using the result in production.',
    'url-encode': 'Encode a single parameter value before adding it to a URL. For example, a space becomes %20. Decoding preserves a literal plus sign.',
    'text-base64': 'For example, hello becomes aGVsbG8=. Decoding expects standard Base64 representing UTF-8 text. Base64 is reversible and does not encrypt the content.',
    'timestamp': 'Use a ten-digit Unix timestamp in seconds or a thirteen-digit value in milliseconds. The date field uses your device’s local time zone.',
    'password': 'Set the length and choose at least one character group. Generate a new password for each account. Copy it to your password manager before leaving this page.',
    'qrcode': 'Paste your text or a complete URL and select a size. Higher error correction makes a denser code. Scan the saved PNG before printing it.',
    'timer': 'Select a preset or click the clock to enter a custom duration in minutes. Use the play button to pause or resume the countdown.',
    'amount-to-chinese': 'Enter the amount in yuan. The result uses formal Chinese financial numerals, including jiao and fen for the fractional part. Verify the amount before copying it.',
    'audio': 'Play a note and choose the corresponding piano key. Use Replay to hear the same pitch again before trying another note.',
    'case-converter': 'Choose uppercase, lowercase or title case. Only English letters change. Title case capitalizes each word, so review acronyms separately.',
    'date-difference': 'The difference between two identical dates is zero days. Include both dates to count it as one day. Reversing the dates gives the same positive interval.',
    'csv-json': 'Paste cells from Excel or import a UTF-8 file. Check the detected delimiter. Use unique, nonempty headers or turn off the header option. CSV values stay as strings, including leading zeros. For JSON, supply an array of objects. Missing and null values become empty cells. Nested values become JSON text. Quote long IDs to preserve precision. Only open trusted data in spreadsheets because some cells may run as formulas.',
    'unit-converter': 'Choose a measurement and set both units. For storage, one MB equals 1,000,000 bytes while one MiB equals 1,048,576 bytes. Results show up to 12 significant digits.',
    'uuid-generator': 'Enter a quantity from 1 to 1,000. Each line contains one UUID. Changing letter case or hyphens preserves the current identifiers.',
    'base64': 'Select an image and copy its data URL or the corresponding HTML or CSS snippet. Small icons are a good fit because encoding increases the data size.'
}


SEARCH_TITLES = {
    'background-remover': 'Remove Solid Backgrounds Online – Transparent PNG',
    'id-photo': 'ID Photo Maker – Crop 35 × 45 mm and 2 × 2 Photos',
    'markdown-editor': 'Markdown Editor – Live Preview and HTML Export',
    'pdf-compress': 'Compress PDF Online – Reduce Scanned PDF Size',
    'heic-to-jpg': 'HEIC to JPG Converter for iPhone Photos',
    'bulk-image-compressor': 'Bulk Image Compressor – JPG, PNG and WebP to ZIP',
    'time-zone-converter': 'Time Zone Converter – World Meeting Planner',
    'json-to-yaml': 'JSON to YAML Converter – Format and Download YAML',
    'random-name-picker': 'Random Name Picker – Draw Multiple Winners',
}


EXAMPLES = {
    'timestamp': ('Seconds or milliseconds?', 'Try 1704067200 and 1704067200000. Both represent midnight UTC on January 1, 2024. The converter displays local time, so in UTC+8 you will see 08:00.'),
    'json': ('Why does valid-looking JSON fail?', 'Try {"id":42,} in the first pane. Remove the comma after 42 and format again. Compare it with {"id":"42"} in the second pane. The quotes change the value from a number to a string.'),
    'base64': ('Should I keep the data URL prefix?', 'For an HTML image source, keep the entire data URL, including data:image/png;base64, for PNG files. If an API asks for raw Base64, send only the part after the first comma.'),
    'pdf-to-image': ('How can I export a cover and three pages?', 'Enter 1,3-5 to export pages 1, 3, 4 and 5. Count from the first page of the file, including the cover. Choose PNG for fine text or JPG for photos.'),
}


def translate(source):
    source = re.sub(r'^\s*//[^\n]*[一-鿿][^\n]*', '', source, flags=re.M)
    source = re.sub(r'/\*[^*]*[一-鿿][^*]*\*/', '', source)
    return PATTERN.sub(lambda m: WORDS[m[0]], source)


def build():
    (EN / 'ui').mkdir(parents=True, exist_ok=True)
    for name in ['nav.js','ui/text.js','ui/image.js','ui/pdf-render.js','ui/pdf-to-image.js','ui/pdf.js']:
        code = translate((ROOT / name).read_text('utf8'))
        code = code.replace("'ui/pdf-lib.min.js'", "'../ui/pdf-lib.min.js'").replace("new URL('pdfjs/'", "new URL('../../ui/pdfjs/'")
        code = code.replace(" + ' pages ' + format", " + ' as ' + format").replace(" + ' pages' : 'Start conversion'", " + (numbers.length === 1 ? ' page' : ' pages') : 'Start conversion'")
        code = code.replace("count + ' tools'", "count + (count === 1 ? ' tool' : ' tools')")
        code = code.replace("'Page ' + number + ' pages'", "'Page ' + number")
        code = code.replace("+ ' .", "+ '.").replace(" + ' images'", " + (files.length === 1 ? ' image' : ' images')")
        code = code.replace("files.length + ' images · '", "files.length + (files.length === 1 ? ' image · ' : ' images · ')")
        (EN / name).write_text(code,'utf8')
    for page in ROOT.glob('*.html'):
        if page.stem not in GUIDES and page.stem!='index':
            continue
        home = page.stem=='index'
        slug = 'image-compressor.html' if page.stem=='zh' else page.name
        zh = BASE + ('' if home else page.name)
        en = BASE + 'en/' + ('' if home else slug)
        languages = {'zh-CN':zh, 'en':en}
        if home or page.stem in PAGES:
            for code in ('es','pt'):
                languages[code] = BASE + code + '/' + ('' if home else slug)
        languages['x-default'] = zh
        alts = '\n'.join(f'    <link rel="alternate" hreflang="{lang}" href="{url}">' for lang,url in languages.items())
        zh_link = '../' if home else '../' + page.name
        en_link = 'en/' if home else 'en/' + slug
        src = page.read_text('utf8')
        src = re.sub(r'    <link rel="alternate" hreflang=.*\n','',src)
        src = src.replace('</title>', '</title>\n'+alts,1)
        src = re.sub(r'<div id="nav-placeholder">.*?</div>',f'<div id="nav-placeholder"><a class="language" lang="en" hreflang="en" href="{en_link}">English</a></div>',src)
        if src != page.read_text('utf8'):
            page.write_text(src,'utf8')
        body = src.split('</head>',1)[1]
        body = re.sub('<article.*?</article>', '',body,flags=re.S)
        body = re.sub(r'<div id="nav-placeholder">.*?</div>', '<div id="nav-placeholder"></div>',body)
        body = translate(body)
        body = body.replace('href="zh.html"', 'href="image-compressor.html"')
        body = body.replace('src="ui/toolbox.svg"', 'src="../ui/toolbox.svg"')
        body = re.sub(r'src="ui/(workspace.js|extra.js|diff.min.js|qrcode.min.js)"',r'src="../ui/\1"',body)
        body = body.replace('<div id="nav-placeholder"></div>', f'<div id="nav-placeholder"><a class="language" lang="zh-CN" hreflang="zh-CN" href="{zh_link}">中文</a></div>')
        name = re.search(r'<h1[^>]*>(.*?)</h1>',body,re.S)[1].strip()
        if home:
            name='FreeTools'
            desc='Free browser tools for images, PDFs, text, code and everyday calculations. Search by task and save your favorites.'
            title='Free Online Tools for Images, PDFs, Text and Code'
        else:
            title=SEARCH_TITLES.get(page.stem, name.replace('&','&amp;')+' Online')
            desc=re.search(r'<header.*?<p[^>]*>(.*?)</p>',body,re.S)
            desc=re.sub('<.*?>','',desc[1]).strip() if desc else ''
            if len(desc)<54 or 'Loading' in desc: desc=GUIDES[page.stem]
            guide=f'<article class="bg-white"><h2>Usage tips</h2><p>{GUIDES[page.stem]}</p></article>'
            if page.stem in EXAMPLES:
                question, answer = EXAMPLES[page.stem]
                guide = guide.replace('</article>', f'<h2>{question}</h2><p>{answer}</p></article>')
            body=body.replace('<section class="related">',guide+'\n    <section class="related">')
        schema={'@context':'https://schema.org','@type':'WebSite' if home else 'WebApplication','name':name,'url':en,'description':desc,'inLanguage':'en'}
        if not home:
            schema.update(applicationCategory='UtilitiesApplication',operatingSystem='Web',offers={'@type':'Offer','price':'0','priceCurrency':'USD'})
        head=src.split('</head>')[0]
        head=re.sub(r'<script type="application/ld\+json">.*?</script>|<script src="ui/language.js"></script>|<title>.*?</title>|<(?:meta (?:name="(?:description|keywords)"|property="og:[^"]+")|link rel="(?:alternate|canonical)")[^>]*>', '',head,flags=re.S)
        head=head.replace('lang="zh-CN"','lang="en"').replace('href="ui/', 'href="../ui/')
        head=re.sub(r'src="ui/(workspace|extra|photo-tools|markdown-editor|markdown-it\.min|csv-json|media-tools|list-tools|time-zone-converter|js-yaml\.min|diff\.min|qrcode\.min)\.js"',r'src="../ui/\1.js"',head)
        head=re.sub(r'\n\s*\n','\n',head)
        head+=f'''
    <title>{title} - FreeTools</title>
    <meta name="description" content="{desc}">
    <link rel="canonical" href="{en}">
{alts}
    <meta property="og:title" content="{title}">
    <meta property="og:description" content="{desc}">
    <meta property="og:url" content="{en}">
    <meta property="og:type" content="website">
    <script type="application/ld+json">{json.dumps(schema,ensure_ascii=False)}</script>
</head>'''
        (EN / slug).write_text(re.sub(r'[ \t]+$', '', head+body, flags=re.M),'utf8')

    build_locales(BASE)


if __name__=='__main__':
    build()
