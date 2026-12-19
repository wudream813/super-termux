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

catalog = {
    'themes': themes,
    'keys': dict(line.split('\t') for line in cli('--list-keys').splitlines()),
    'version': cli('--version').split()[-1],
}
Path(__file__).with_name('src').joinpath('catalog.json').write_text(
    json.dumps(catalog, indent=2) + '\n', encoding='utf-8')
