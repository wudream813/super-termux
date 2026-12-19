"""Exercise the built executable without a TTY or a real user profile."""
import configparser
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile


def run(*args, status=0):
    result = subprocess.run([str(binary), *args], cwd=root, stdin=subprocess.DEVNULL,
                            env=dict(os.environ, HOME=str(root), USERPROFILE=str(root)),
                            capture_output=True, text=True, encoding='utf-8', timeout=5)
    assert result.returncode == status, (args, result)
    assert not (result.stdout if status else result.stderr), (args, result)
    assert result.stderr if status else result.stdout, args
    return result.stdout


with tempfile.TemporaryDirectory() as folder:
    root = Path(folder).resolve()
    binary = Path(shutil.copy2(sys.argv[1], root))
    assert run('-h') == run('--help')
    assert run('-V') == run('--version')
    keys = dict(line.split('\t') for line in run('--list-keys').splitlines())
    assert keys['new-pane'] == 'Ctrl+B c'
    rows = [line.split('\t') for line in run('--list-keys', '--labels').splitlines()]
    assert [(name, combo) for name, combo, label in rows] == list(keys.items())
    assert all(label.strip() for _, _, label in rows)
    assert any(not label.isascii() for _, _, label in rows)
    run('--list-keys', '--bad', status=2)
    run('--list-keys', '--labels', 'extra', status=2)
    names = run('--list-themes').splitlines()
    assert 'nord' in names and len(set(names)) == len(names)
    for name in names:
        ini = configparser.ConfigParser()
        ini.read_string(run('--export-theme', name))
        assert ini['general']['theme'] == name
        assert len(ini['theme']) == 16
        assert all(re.fullmatch('#[0-9a-f]{6}', c) for c in ini['theme'].values())
        if name == 'nord':
            assert ini['theme']['background'] == '#1e232c'
    run('--export-theme', status=2)
    run('--export-theme', 'missing', status=2)
    run('--version', 'extra', status=2)
    run('--unknown', status=2)
    assert list(root.iterdir()) == [binary]
    print(f'CLI passed: {len(names)} themes, {len(keys)} actions')
