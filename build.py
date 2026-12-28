"""Assemble the self-contained page from its editable, dependency-free sources."""
import json, pathlib, argparse
root = pathlib.Path(__file__).parent
web = root/'web'
def page(kind='device'):
    def read(n):
        return (web/n).read_text(encoding='utf-8')
    return (read('index.html').replace('/*STYLE*/',read('style.css'))
        .replace('/*MODEL*/',read('model.js'))
        .replace('/*APP*/','\n'.join(read(x) for x in ('art.js','app.js','sync.js')))
        .replace('/*MODE*/{"kind":"device"}','/*MODE*/'+json.dumps({'kind':kind},separators=(',',':'))))
if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--screen',type=pathlib.Path,help='Optional output module for the private demo')
    a=parser.parse_args()
    (root/'app'/'index.html').write_text(page(),encoding='utf-8')
    if a.screen:
        a.screen.write_text("export const html="+json.dumps(page('site'))+";\n")
