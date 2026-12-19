"""Refresh the offline catalog from a freshly built super-termux executable."""
import configparser
import json
from pathlib import Path
import subprocess
import sys


def cli(*args):
    return subprocess.check_output([sys.argv[1], *args], encoding='utf-8').strip()


themes = {}
for name in cli('--list-themes').splitlines():
    config = configparser.ConfigParser()
    config.read_string(cli('--export-theme', name))
    themes[name] = dict(config['theme'])

rows = [line.split('\t') for line in cli('--list-keys', '--labels').splitlines()]
catalog = {
    'themes': themes,
    'keys': {name: combo for name, combo, label in rows},
    'labels': {name: label for name, combo, label in rows},
    'version': cli('--version').split()[-1],
}
Path(__file__).with_name('src').joinpath('catalog.json').write_text(
    json.dumps(catalog, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
