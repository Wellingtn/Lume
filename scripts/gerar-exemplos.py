"""Gera um PDF (12 páginas) e um EPUB (3 capítulos) de exemplo para o autoteste.

Uso: python3 scripts/gerar-exemplos.py PASTA_DE_SAIDA
"""
import os
import sys
import zipfile

out = sys.argv[1] if len(sys.argv) > 1 else "."
os.makedirs(out, exist_ok=True)
lorem = ("O vento soprava devagar sobre a planicie enquanto a cidade acordava. "
         "Cada janela acendia uma historia diferente, e o leitor seguia as linhas "
         "como quem atravessa uma ponte antiga, sem pressa, ouvindo a madeira ranger.").split()

# ---------- PDF mínimo ----------
objs = []


def add(b):
    objs.append(b)
    return len(objs)


font = add(b"<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >>")
fontb = add(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>")
root = len(objs) + 1
objs.append(None)
N = 12
kids = []
for i in range(1, N + 1):
    if i == 1:
        content = ("0.13 0.23 0.2 rg 0 0 420 595 re f 0.79 0.65 0.33 RG 3 w 30 30 360 535 re S "
                   "BT /F2 34 Tf 0.95 0.93 0.86 rg 60 380 Td (Livro de Teste) Tj ET "
                   "BT /F1 18 Tf 0.85 0.82 0.75 rg 60 340 Td (Capitulo unico em doze paginas) Tj ET")
    else:
        parts = [f"BT /F2 22 Tf 0.1 0.1 0.1 rg 50 545 Td (Pagina {i}) Tj ET"]
        y = 520
        for l in range(26):
            words = " ".join(lorem[(l * 5 + i) % len(lorem):][:9])
            parts.append(f"BT /F1 12 Tf 0.15 0.15 0.15 rg 50 {y} Td ({words}) Tj ET")
            y -= 18
        parts.append(f"0.79 0.65 0.33 rg 50 40 {int(320 * i / N)} 4 re f")
        content = " ".join(parts)
    cs = content.encode()
    cid = add(b"<< /Length %d >>\nstream\n" % len(cs) + cs + b"\nendstream")
    kids.append(add(b"<< /Type /Page /Parent %d 0 R /MediaBox [0 0 420 595] /Contents %d 0 R "
                    b"/Resources << /Font << /F1 %d 0 R /F2 %d 0 R >> >> >>" % (root, cid, font, fontb)))
objs[root - 1] = b"<< /Type /Pages /Kids [%s] /Count %d >>" % (b" ".join(b"%d 0 R" % k for k in kids), N)
cat = add(b"<< /Type /Catalog /Pages %d 0 R >>" % root)
info = add(b"<< /Title (Livro de Teste em PDF) /Author (Estante) >>")
data = b"%PDF-1.4\n"
offs = []
for n, o in enumerate(objs, 1):
    offs.append(len(data))
    data += b"%d 0 obj\n" % n + o + b"\nendobj\n"
xref = len(data)
data += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objs) + 1)
for o in offs:
    data += b"%010d 00000 n \n" % o
data += b"trailer\n<< /Size %d /Root %d 0 R /Info %d 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objs) + 1, cat, info, xref)
with open(os.path.join(out, "livro-teste.pdf"), "wb") as f:
    f.write(data)

# ---------- EPUB ----------
with zipfile.ZipFile(os.path.join(out, "conto-teste.epub"), "w") as z:
    z.writestr("mimetype", "application/epub+zip", compress_type=zipfile.ZIP_STORED)
    z.writestr("META-INF/container.xml",
               '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">'
               '<rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
    para = " ".join(lorem)
    caps = [1, 2, 3]
    for c in caps:
        body = f"<h1>Capítulo {c}</h1>" + "".join(f"<p>{para} ({c}.{k})</p>" for k in range(1, 30))
        z.writestr(f"OEBPS/cap{c}.xhtml",
                   f'<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml">'
                   f'<head><title>Cap {c}</title></head><body>{body}</body></html>')
    manifest = "".join(f'<item id="c{c}" href="cap{c}.xhtml" media-type="application/xhtml+xml"/>' for c in caps)
    spine = "".join(f'<itemref idref="c{c}"/>' for c in caps)
    z.writestr("OEBPS/nav.xhtml",
               '<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml" '
               'xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Sumário</title></head><body>'
               '<nav epub:type="toc"><ol>' + "".join(f'<li><a href="cap{c}.xhtml">Capítulo {c}</a></li>' for c in caps) +
               '</ol></nav></body></html>')
    z.writestr("OEBPS/content.opf",
               '<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" '
               'unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/">'
               '<dc:identifier id="uid">teste-1</dc:identifier><dc:title>Conto de Teste em EPUB</dc:title>'
               '<dc:creator>Estante</dc:creator><dc:language>pt-BR</dc:language>'
               '<meta property="dcterms:modified">2026-12-14T00:00:00Z</meta></metadata>'
               f'<manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>{manifest}</manifest>'
               f'<spine>{spine}</spine></package>')
print("Exemplos gerados em", out)
