"""Graba get_next_line y genera docs/index.html, sin dependencias."""

import base64
import json
import subprocess
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
SIZES = (3, 7, 12)
FONTS = (("Lilita", 400), ("Nunito", 700), ("Nunito", 800))


def record(size: int, folder: Path) -> dict[str, object]:
    """Compila el código original con ese BUFFER_SIZE y graba su ejecución."""
    program = folder / f"record{size}"
    subprocess.run(
        ["cc", "-Wall", "-Wextra", "-Werror", f"-DBUFFER_SIZE={size}",
         str(HERE / "record.c"), str(ROOT / "get_next_line_utils.c"),
         "-o", str(program)],
        check=True)
    run = subprocess.run([str(program), str(HERE / "mensaje.txt")],
                         check=True, capture_output=True, text=True)
    data: dict[str, object] = json.loads(run.stdout)
    return data


def font(name: str, weight: int) -> str:
    """Incrusta una fuente en la página."""
    raw = (HERE / "fonts" / f"{name.lower()}-{weight}.woff2").read_bytes()
    code = base64.b64encode(raw).decode()
    return (f"@font-face{{font-family:{name};font-weight:{weight};"
            f"src:url(data:font/woff2;base64,{code}) format('woff2')}}")


def main() -> None:
    """Graba los tres tamaños y monta la página."""
    with tempfile.TemporaryDirectory() as folder:
        data = [record(size, Path(folder)) for size in SIZES]
    page = (HERE / "template.html").read_text(encoding="utf-8")
    parts = {
        "/*FONTS*/": "\n".join(font(*one) for one in FONTS),
        "/*WORLD*/": (HERE / "world.bundle.js").read_text(encoding="utf-8"),
        "/*DATA*/[]": json.dumps(data, ensure_ascii=False),
    }
    for mark, text in parts.items():
        page = page.replace(mark, text)
    out = ROOT / "docs" / "index.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(page, encoding="utf-8")
    print(f"docs/index.html: {len(page) // 1024} KB")


if __name__ == "__main__":
    main()
