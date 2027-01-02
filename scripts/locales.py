"""Static Spanish and Portuguese editions of the localized tool collection."""
import json
import re
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HERE = Path(__file__).parent

# Name, catalog text, search description, instructions.
PAGES = {
    'background-remover': [
        ('Quitar fondo de imagen', 'Convierte un fondo liso en transparente',
         'Elimina un fondo de color uniforme en el navegador. Elige el color, ajusta la tolerancia y descarga una imagen PNG transparente.',
         'El color inicial se toma de la esquina superior izquierda. Haz clic en el fondo para cambiarlo. Limita la selección a los bordes para conservar zonas interiores del mismo color. Funciona mejor con logotipos y fondos lisos.'),
        ('Remover fundo de imagem', 'Transforme um fundo liso em transparente',
         'Remova fundos de cor uniforme no navegador. Escolha a cor, ajuste a tolerância e baixe um PNG com fundo transparente.',
         'A cor inicial vem do canto superior esquerdo. Clique no fundo para mudar a cor. Limite a seleção às bordas para preservar áreas internas da mesma cor. Funciona melhor com logotipos e fundos lisos.')],
    'id-photo': [
        ('Fotos para documentos', 'Recorta a 35 × 45 mm o 2 × 2 pulgadas',
         'Crea una foto de carnet de 35 × 45 mm o 2 × 2 pulgadas. Ajusta el encuadre y descarga un JPG calculado a 300 píxeles por pulgada.',
         'Al imprimir, selecciona el tamaño físico deseado. Una foto de 35 × 45 mm tiene 413 × 531 píxeles. Comprueba los requisitos de fondo y encuadre del organismo que solicita la foto.'),
        ('Foto para documento', 'Recorte fotos 3 × 4 ou 35 × 45 mm',
         'Faça uma foto 3 × 4, 35 × 45 mm ou 2 × 2 polegadas. Ajuste o enquadramento e baixe um JPG calculado a 300 pixels por polegada.',
         'Para uma foto 3 × 4, escolha 30 × 40 mm. Defina o tamanho físico ao imprimir e confira os requisitos de fundo e enquadramento do órgão que solicita a foto.')],
    'markdown-editor': [
        ('Editor de Markdown', 'Vista previa y exportación a HTML',
         'Edita Markdown con vista previa de tablas, listas y código. Abre un archivo UTF-8 y descarga el documento en Markdown o HTML.',
         'El HTML y las imágenes externas se muestran como texto para evitar cargar contenido remoto. Se admiten hasta 200 000 caracteres. Descarga el documento antes de cerrar la página.'),
        ('Editor de Markdown', 'Prévia ao vivo e exportação para HTML',
         'Edite Markdown com prévia de tabelas, listas e código. Abra um arquivo UTF-8 e baixe o documento em Markdown ou HTML.',
         'O HTML e as imagens externas aparecem como texto para evitar conteúdo remoto. O limite é de 200.000 caracteres. Baixe o documento antes de fechar a página.')],
    'heic-to-jpg': [
        ('Convertir HEIC a JPG', 'Convierte fotos de iPhone a JPEG',
         'Convierte una foto HEIC o HEIF a JPG sin subirla. Ajusta la calidad y descarga la imagen desde el navegador.',
         'Elige un archivo de hasta 32 MiB. Se exporta la primera imagen fija sin vídeo ni datos originales de la cámara. Reduce la calidad para obtener un archivo más pequeño.'),
        ('Converter HEIC para JPG', 'Converta fotos do iPhone para JPEG',
         'Converta uma foto HEIC ou HEIF para JPG sem enviá-la a um servidor. Ajuste a qualidade e baixe a imagem no navegador.',
         'Escolha um arquivo de até 32 MiB. A primeira imagem é exportada sem vídeo e sem os dados originais da câmera. Diminua a qualidade para reduzir o tamanho.')],
    'bulk-image-compressor': [
        ('Comprimir imágenes en lote', 'Descarga varias imágenes en un ZIP',
         'Comprime fotos JPG, PNG y WebP en lote. Limita el lado mayor y descarga las imágenes en formato JPG o WebP dentro de un ZIP.',
         'Elige WebP para conservar la transparencia. JPG añade un fondo blanco. El límite de tamaño solo reduce las imágenes más grandes. Se numeran los archivos para evitar nombres duplicados.'),
        ('Comprimir imagens em lote', 'Baixe várias imagens em um ZIP',
         'Comprima fotos JPG, PNG e WebP em lote. Limite o lado maior e baixe as imagens em JPG ou WebP em um arquivo ZIP.',
         'Escolha WebP para manter a transparência. JPG aplica fundo branco. O limite de tamanho só reduz imagens maiores. A numeração dos arquivos evita nomes repetidos.')],
    'pdf-compress': [
        ('Comprimir PDF', 'Reduce el tamaño de documentos escaneados',
         'Comprime un PDF escaneado y compara el tamaño final. Las páginas se convierten en imágenes sin texto seleccionable ni búsquedas.',
         'Usa alta calidad para letras pequeñas. Conserva el original porque se pierden firmas, enlaces y formularios. Los documentos de texto pueden aumentar de tamaño.'),
        ('Comprimir PDF', 'Reduza documentos digitalizados',
         'Comprima um PDF digitalizado e compare o tamanho final. As páginas viram imagens sem texto pesquisável ou selecionável.',
         'Use alta qualidade para letras pequenas. Guarde o original porque assinaturas, links e formulários serão perdidos. Documentos de texto podem aumentar de tamanho.')],
    'random-name-picker': [
        ('Sorteo de nombres', 'Elige ganadores sin repetir nombres',
         'Haz un sorteo aleatorio en el navegador. Pega un nombre por línea, elige el número de ganadores y copia el resultado.',
         'Las líneas vacías y los nombres repetidos se ignoran. Añade números para distinguir personas con el mismo nombre. Cada sorteo empieza con la lista completa.'),
        ('Sorteador de nomes', 'Escolha ganhadores sem repetições',
         'Faça um sorteio no navegador. Cole um nome por linha, escolha o número de ganhadores e copie o resultado.',
         'Linhas vazias e nomes repetidos são ignorados. Use números para distinguir pessoas com o mesmo nome. Cada sorteio começa com a lista completa.')],
    'time-zone-converter': [
        ('Conversor de zonas horarias', 'Planifica reuniones entre países',
         'Convierte la hora entre ciudades del mundo. Consulta la fecha local, la diferencia con UTC y los cambios de horario de verano.',
         'Selecciona una ciudad de origen y la hora local. Si la hora ocurre dos veces, elige la primera o la segunda. Si el reloj se adelanta y la hora no existe, elige otra.'),
        ('Conversor de fuso horário', 'Planeje reuniões entre países',
         'Converta horários entre cidades do mundo. Veja a data local, a diferença em relação a UTC e as mudanças de horário de verão.',
         'Selecione a cidade de origem e o horário local. Se o horário ocorrer duas vezes, escolha a primeira ou a segunda ocorrência. Se o relógio pular o horário, escolha outro.')],
    'json-to-yaml': [
        ('Convertir JSON a YAML', 'Genera archivos de configuración YAML',
         'Valida y convierte JSON a YAML en el navegador. Elige la sangría, copia el resultado o descarga un archivo YAML.',
         'Pon los identificadores como "0012" entre comillas para conservar los ceros iniciales. Usa claves únicas. Si se repiten, solo se conserva el último valor.'),
        ('Converter JSON para YAML', 'Crie arquivos de configuração YAML',
         'Valide e converta JSON para YAML no navegador. Escolha o recuo, copie o resultado ou baixe um arquivo YAML.',
         'Use aspas em identificadores como "0012" para manter os zeros iniciais. Use chaves únicas. Se houver repetição, apenas o último valor será mantido.')],
    'csv-json': [
        ('Convertir CSV a JSON y JSON a CSV', 'Convierte tablas de Excel, CSV y TSV',
         'Pega una tabla o abre un archivo UTF-8. Convierte CSV, TSV y JSON, revisa la vista previa y descarga el resultado.',
         'Comprueba el separador y la fila de encabezados. Los valores CSV se conservan como texto. Para JSON usa una lista de objetos. Abre solo datos de confianza en hojas de cálculo porque algunas celdas pueden ejecutarse como fórmulas.'),
        ('Converter CSV para JSON e JSON para CSV', 'Converta tabelas do Excel, CSV e TSV',
         'Cole uma tabela ou abra um arquivo UTF-8. Converta CSV, TSV e JSON, confira a prévia e baixe o resultado.',
         'Confira o separador e a linha de cabeçalho. Valores CSV permanecem como texto. Para JSON use uma lista de objetos. Abra apenas dados confiáveis em planilhas porque algumas células podem executar fórmulas.')]
}

NAV = {
    'Main navigation': ('Navegación principal','Navegação principal'),
    '>Tools<': ('>Catálogo<','>Catálogo<'),
    '}Saved<': ('}Favoritos<','}Favoritos<'),
    '}Recent<': ('}Recientes<','}Recentes<'),
    'Local processing': ('Procesamiento local','Processamento local'),
    'Unsave ': ('Quitar de favoritos ','Remover dos favoritos '),
    'Save ': ('Guardar ','Salvar '),
    "' tool'": ("' herramienta'","' ferramenta'"),
    "' tools'": ("' herramientas'","' ferramentas'"),
    'No results. Try a different search or category.': ('Sin resultados. Prueba otra búsqueda.','Sem resultados. Tente outra busca.'),
    'Star a tool to save it here.': ('Pulsa la estrella para guardar una herramienta.','Marque a estrela para salvar uma ferramenta.'),
    'Tools you open will appear here.': ('Aquí verás las herramientas que abras.','Aqui aparecem as ferramentas que você abrir.')
}
GROUPS = {
    'Images': ('Imágenes','Imagens'), 'PDF': ('PDF','PDF'), 'Text': ('Texto','Texto'),
    'Developer': ('Desarrollo','Código'), 'Everyday': ('Día a día','Dia a dia')
}


def directory(source, i, name, desc):
    def tr(es, pt):
        return (es, pt)[i]
    groups = {k:v[i] for k,v in GROUPS.items()}
    options = ['Todas', *groups.values()]
    buttons = ''.join(f'<button aria-pressed="{str(n==0).lower()}">{x}</button>' for n,x in enumerate(options))
    select = ''.join(f'<option>{x}</option>' for x in options)
    cards = []
    for group, title in groups.items():
        cards.append(f'<h2>{title}</h2>')
        for card in re.findall(r'<div class="entry" data-group="'+group+r'".*?</div>',source,re.S):
            slug = re.search(r'href="([^.]+).html"',card)[1]
            if slug not in PAGES:
                continue
            label, subtitle = PAGES[slug][i][:2]
            card = card.replace(f'data-group="{group}"',f'data-group="{title}"')
            cards.append(re.sub(r'<strong>.*?</small>',f'<strong>{label}</strong><small>{subtitle}</small>',card))
    catalog = '\n'.join(cards)
    search = tr('Buscar herramientas','Buscar ferramentas')
    return f'''<main class="directory">
    <header class="intro"><div><h1>{name}</h1><p>{desc}</p>
    <label class="find"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
    <input type="search" id="query" placeholder="{search}" aria-label="{search}"><kbd>/</kbd></label></div>
    <img src="../ui/toolbox.svg" width="420" height="240" alt=""></header>
    <div class="filter"><div>{buttons}</div><select id="category" aria-label="{tr('Categoría','Categoria')}">{select}</select>
    <span id="total" role="status">{len(PAGES)} {tr('herramientas','ferramentas')}</span></div>
    <div class="catalog">{catalog}</div>
    <div id="empty" hidden><p></p><button>{tr('Mostrar todas','Mostrar todas')}</button></div>
    <section class="related"><a href="../en/" hreflang="en">{tr('Ver todas las herramientas en inglés','Ver todas as ferramentas em inglês')}</a></section>
</main>'''


def build_locales(base):
    english = ROOT / 'en'
    catalog = (english/'index.html').read_text('utf8')
    groups = {slug:group for group,slug in re.findall(
        r'data-group="([^"]+)"[^>]*>\s*<a href="([^.]+)\.html"',catalog)}
    if not PAGES.keys() <= groups.keys():
        raise ValueError(f'Missing catalog entries: {PAGES.keys() - groups.keys()}')
    labels_by_language = {'es':{}, 'pt':{}}
    for line in (HERE/'labels.tsv').read_text('utf8').splitlines():
        key, es, pt = line.split('\t')
        if not es.strip() or not pt.strip() or key in labels_by_language['es']:
            raise ValueError(f'Missing or duplicate translation: {key}')
        labels_by_language['es'][key] = es
        labels_by_language['pt'][key] = pt
    for script in ('list-tools','media-tools','csv-json','time-zone-converter','photo-tools','markdown-editor'):
        code = (ROOT/'ui'/f'{script}.js').read_text('utf8')
        required = {key.strip() for key in re.findall(r"\bt\('[^']*',\s*'([^']*)'\)",code)}
        missing = required - labels_by_language['es'].keys()
        if missing:
            raise ValueError(f'Missing labels in {script}: {missing}')
    for i, lang in enumerate(('es','pt')):
        dest = ROOT / lang
        dest.mkdir(exist_ok=True)
        labels = labels_by_language[lang]
        (dest/'labels.js').write_text('window.toolLabels = '+json.dumps(labels,ensure_ascii=False,indent=2)+';\n','utf8')
        nav = (english/'nav.js').read_text('utf8')
        for key, pair in NAV.items():
            nav = nav.replace(key,pair[i])
        (dest/'nav.js').write_text(nav,'utf8')
        image = (english/'ui/image.js').read_text('utf8')
        for label in sorted(labels,key=len,reverse=True):
            image = image.replace("'"+label+"'", "'"+labels[label]+"'").replace("'"+label+" '", "'"+labels[label]+" '")
            image = image.replace('>'+label+'<','>'+labels[label]+'<')
        image = image.replace('Quality <output',labels['Quality']+' <output').replace('Output preview',labels['Preview'])
        (dest/'image.js').write_text(image,'utf8')
        for slug in ('index',*PAGES):
            home = slug == 'index'
            path = slug+'.html'
            url = base+lang+'/'+('' if home else path)
            source = (english/path).read_text('utf8')
            alts = '\n'.join(re.findall(r'    <link rel="alternate".*',source))
            head = source.split('    <title>')[0].replace('lang="en"',f'lang="{lang}"')
            head = head.replace('src="ui/image.js"','src="image.js"').replace('src="ui/pdf-render.js"','src="../en/ui/pdf-render.js"')
            head = head.replace('<script defer src="../ui/workspace.js">','<script defer src="labels.js"></script>\n    <script defer src="../ui/workspace.js">')
            if home:
                name = ('Herramientas gratuitas','Ferramentas gratuitas')[i]
                desc = ('Edita imágenes, comprime PDF y convierte datos en tu navegador sin subir archivos.',
                        'Edite imagens, comprima PDFs e converta dados no navegador sem enviar arquivos.')[i]
                body = '<script defer src="nav.js"></script>\n'+directory(source,i,name,desc)
                title = name + (' en línea',' online')[i]
            else:
                name,subtitle,desc,guide = PAGES[slug][i]
                title = name + (' en línea',' online')[i]
                related = [key for key in PAGES if key!=slug and groups[key]==groups[slug]]
                links = ''.join(f'<a href="{key}.html">{PAGES[key][i][0]}</a>' for key in dict.fromkeys(related+['bulk-image-compressor','csv-json']) if key!=slug)
                body = f'''<div class="mx-auto workspace">
    <header class="text-center"><h1 class="ts-title">{name}</h1><p>{desc}</p></header>
    <main id="work"><noscript>{('Activa JavaScript','Ative o JavaScript')[i]}</noscript></main>
    <article class="bg-white"><h2>{('Cómo usar la herramienta','Como usar a ferramenta')[i]}</h2><p>{guide}</p></article>
    <section class="related"><h2>{('Herramientas relacionadas','Ferramentas relacionadas')[i]}</h2>{links}</section>
</div>'''
            schema = {'@context':'https://schema.org','@type':'WebSite' if home else 'WebApplication',
                      'name':name,'url':url,'description':desc,'inLanguage':lang}
            if not home:
                schema.update(applicationCategory='UtilitiesApplication',operatingSystem='Web',offers={'@type':'Offer','price':'0','priceCurrency':'USD'})
            page = head+f'''    <title>{escape(title)} - FreeTools</title>
    <meta name="description" content="{escape(desc)}">
    <link rel="canonical" href="{url}">
{alts}
    <meta property="og:title" content="{escape(title)}">
    <meta property="og:description" content="{escape(desc)}">
    <meta property="og:url" content="{url}">
    <meta property="og:type" content="website">
    <script type="application/ld+json">{json.dumps(schema,ensure_ascii=False)}</script>
</head>
<body data-page="{slug}">
<div id="nav-placeholder"><a class="language" lang="en" hreflang="en" href="../en/{'' if home else path}">English</a></div>
{body}
</body>
</html>
'''
            (dest/path).write_text(page,'utf8')
