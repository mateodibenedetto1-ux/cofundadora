# Genera lib/val-brain.ts a partir de content/val/*.md (correr cuando cambien las skills de Val)
import json, glob, os
parts = [open(f).read().strip() for f in sorted(glob.glob('content/val/*.md'))]
src = "// Generado desde content/val/*.md con: python3 scripts-val-brain.py\n// El cerebro de Val: instrucciones de su Cofundadora, voz, framework, formatos y ofertas.\n\nexport const VAL_BRAIN = %s;\n" % json.dumps('\n\n---\n\n'.join(parts), ensure_ascii=False)
open('lib/val-brain.ts', 'w').write(src)
print(len(src))
