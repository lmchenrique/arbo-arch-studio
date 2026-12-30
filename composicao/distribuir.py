"""Build the website's static composition package from a fresh directory."""
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile


def package(target):
    folder = Path(__file__).resolve().parent
    with tempfile.TemporaryDirectory() as temp:
        subprocess.run(["node", str(folder / "empacotar.mjs"), temp], check=True)
        files = sorted(p for p in Path(temp).rglob("*") if p.is_file())
        with zipfile.ZipFile(target, "w") as out:
            for file in files:
                entry = zipfile.ZipInfo(file.relative_to(temp).as_posix(), (2026, 1, 1, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                out.writestr(entry, file.read_bytes(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)


if __name__ == "__main__":
    package(sys.argv[1])
