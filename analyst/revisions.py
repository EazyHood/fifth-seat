"""Update URL revisions for local scripts and styles in the HTML entry point."""
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / 'docs'


def refresh():
    page = ROOT / 'index.html'
    content = page.read_text(encoding='utf-8')
    for name in ['desk.js', 'app.js', 'example.js', 'pins.js', 'desk.css']:
        revision = hashlib.sha256((ROOT / name).read_bytes()).hexdigest()[:10]
        pattern = '"' + re.escape(name) + r'(?:\?v=[0-9a-f]+)?"'
        content, n = re.subn(pattern, f'"{name}?v={revision}"', content)
        if n != 1:
            raise ValueError(f'Expected one reference to {name}.')
    page.write_bytes(content.encode('utf-8'))


if __name__ == '__main__':
    refresh()
