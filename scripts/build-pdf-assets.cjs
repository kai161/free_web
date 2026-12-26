// Rebuild from the pinned npm packages listed in ui/README.md. No runtime CDN.
const fs = require('node:fs');
const path = require('node:path');
const modules = path.resolve(process.argv[2] || 'node_modules');
const pdf = path.join(modules, 'pdfjs-dist');
const target = path.resolve(__dirname, '../ui/pdfjs');
const esbuild = require(path.join(modules, 'esbuild'));
const version = require(path.join(pdf, 'package.json')).version;
fs.mkdirSync(target, { recursive: true });

function copy(file, name) {
    const source = fs.readFileSync(path.join(pdf, file), 'utf8');
    fs.writeFileSync(path.join(target, name), source.replace(/[ \t]+$/gm, '').trimEnd() + '\n');
}

// Classic scripts also run when a local copy is opened via file://.
// Both PDF.js bundles expose their API on globalThis.
for (const name of ['pdf', 'pdf.worker']) {
    const source = fs.readFileSync(path.join(pdf, 'legacy/build', name + '.mjs'), 'utf8');
    const {code} = esbuild.transformSync(source, {
        format: 'iife',
        minify: true,
        define: { 'import.meta.url': 'globalThis.location.href' },
        banner: '/*! PDF.js ' + version + ' | Mozilla Foundation | Apache-2.0 | Repackaged as a classic script, see LICENSE */',
    });
    fs.writeFileSync(path.join(target, name + '.min.js'), code);
}
copy('LICENSE', 'LICENSE');

// Group the many small binary files by purpose. The renderer requests each
// pack only if a document needs that kind of resource, including offline.
function pack(folder, key, include) {
    const root = path.join(pdf, folder);
    const assets = {};
    for (const name of fs.readdirSync(root).sort()) {
        if (name.startsWith('LICENSE') && !name.includes('QUICKJS')) {
            copy(folder + '/' + name, folder + '-' + name + '.txt');
        } else if (include.test(name)) {
            assets[name] = fs.readFileSync(path.join(root, name)).toString('base64');
        }
    }
    fs.writeFileSync(path.join(target, folder + '.js'),
        '/* PDF.js ' + version + ' static resources */\nglobalThis.pdfAssets.' + key + '=' + JSON.stringify(assets) + ';\n');
}
pack('cmaps', 'cMapUrl', /\.bcmap$/);
pack('standard_fonts', 'standardFontDataUrl', /\.(ttf|pfb)$/);
pack('wasm', 'wasmUrl', /^(jbig2|openjpeg)\.wasm$/);
for (const codec of ['jbig2', 'openjpeg']) {
    const file = codec + '_nowasm_fallback.js';
    copy('wasm/' + file, file);
}

const fflate = path.join(modules, 'fflate');
fs.copyFileSync(path.join(fflate, 'LICENSE'), path.join(target, 'fflate-LICENSE.txt'));
esbuild.buildSync({
    stdin: {contents: 'export {Zip, ZipPassThrough} from "fflate";', resolveDir: modules},
    format: 'iife', globalName: 'pdfZip', bundle: true, minify: true,
    banner: {js:'/*! fflate | Arjun Barrett | MIT | see fflate-LICENSE.txt */'},
    outfile: path.join(target, 'zip.min.js')
});
