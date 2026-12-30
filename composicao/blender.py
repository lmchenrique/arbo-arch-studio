"""Import an ArboREAL two-piece browser export using only local GLBs. No network."""
import json
import math
from pathlib import Path
import re
import struct
import sys

import bpy
from mathutils import Matrix, Vector


def check(ok, message):
    if not ok:
        raise ValueError(message)


def number(value, minimum=0, maximum=3000):
    check(type(value) in (float, int) and math.isfinite(value)
          and minimum <= value <= maximum, "Invalid measurement")
    return value


def source(root, item):
    code = item["modelo_id"]
    check(re.fullmatch(r"[a-z0-9-]{1,80}", code), "Invalid block id")
    check(re.fullmatch(r"[A-Za-z0-9_-]{1,80}", item["sku"]), "Invalid SKU")
    match = re.fullmatch(r"https://www\.arboreal\.com\.br/modelos/arquivos/((?:[a-z]+/)?models/"
                         + code + r"\.glb)", item["glb_referencia"])
    check(match, "Invalid catalogue path")
    for candidate in (root / match[1], root / (code + ".glb")):
        path = candidate.resolve()
        if not path.is_relative_to(root) or not path.is_file():
            continue
        check(path.stat().st_size <= 32_000_000, "Oversize GLB")
        with path.open("rb") as f:
            sig, version, size, length, kind = struct.unpack("<4sIII4s", f.read(20))
            check(sig == b"glTF" and version == 2 and size == path.stat().st_size
                  and kind == b"JSON" and length <= size - 20, "Invalid GLB")
            gltf = json.loads(f.read(length))
            for obj in gltf.get("images", []) + gltf.get("buffers", []):
                check("uri" not in obj, "External GLB resource")
        return path
    raise FileNotFoundError(code + ".glb")


def bounds(objects):
    points = [o.matrix_world @ v.co for o in objects if o.type == "MESH" for v in o.data.vertices]
    check(points, "Empty block")
    return tuple(Vector([f(v[k] for v in points) for k in range(3)]) for f in (min, max))


def place(item, path, label, w, h):
    before = set(bpy.data.objects)
    check("FINISHED" in bpy.ops.import_scene.gltf(filepath=str(path)), "GLB import failed")
    bpy.context.view_layer.update()
    objs = set(bpy.data.objects) - before
    check(all(o.type in ("MESH", "EMPTY") for o in objs), "Unexpected object")
    lower, upper = bounds(objs)
    ref = item["medidas_referencia_cm"]
    size = [number(ref[k], 0.01) / 100 for k in ("comprimento", "largura", "altura")]
    check(all(abs(a - b) <= .0051 for a, b in zip(upper - lower, size)), "GLB size mismatch")
    x, z = item["centro_cm"]
    target = Vector((number(x, 0, w) / 100, -number(z, 0, h) / 100, 0))
    angle = item["rotacao_graus"]
    check(angle in (0, 90, 180), "Unsupported orientation")
    origin = (upper + lower) / 2
    origin.z = lower.z
    parent = bpy.data.objects.new(label + " · " + item["sku"] + " · " + path.stem, None)
    bpy.context.scene.collection.objects.link(parent)
    parent.empty_display_size = .12
    for o in objs:
        if o.parent is None:
            o.parent = parent
            o.matrix_basis = Matrix.Translation(-origin) @ o.matrix_basis
    parent.location = target
    parent.rotation_euler.z = -math.radians(angle)
    parent["sku"] = item["sku"]
    parent["referencia"] = path.stem
    parent["produto"] = "https://www.arboreal.com.br/loja/" + item["sku"]
    parent["centro_cm"] = [float(x), float(z)]
    parent["giro_horario"] = angle
    parent["medidas_estoque_cm"] = [number(item["medidas_estoque_cm"][k], .01)
                                    for k in ("comprimento", "largura", "altura")]
    bpy.context.view_layer.update()
    lo, hi = bounds(objs)
    center = (lo + hi) / 2
    check(abs(lo.z) < .0001 and (center - target).xy.length < .0001, "Pose mismatch")
    check(lo.x >= -.0001 and hi.x <= w / 100 + .0001 and hi.y <= .0001 and lo.y >= -h / 100 - .0001,
          "Outside floor")
    print("ArboREAL", item["sku"], "XYZ m", list(map(lambda v: round(v, 4), target)), "angle", angle)


def main():
    check(bpy.app.background and not bpy.data.filepath, "Start a fresh Blender background session")
    file, root, dest = (Path(a).expanduser().resolve() for a in sys.argv[sys.argv.index("--") + 1:])
    check(file.suffix == ".json" and file.stat().st_size <= 64_000, "Invalid JSON file")
    check(root.is_dir() and dest.suffix == ".blend" and not dest.exists(), "Choose an unused .blend path")
    data = json.loads(file.read_text(encoding="utf-8"))
    items = data["pecas"]
    check(data["versao"] == 1 and len(items) == 2 and items[0]["sku"] != items[1]["sku"], "Invalid pair")
    w, h = number(data["largura_cm"], 100), number(data["profundidade_cm"], 100)
    files = [source(root, item) for item in items]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene["credito"] = "ArboREAL · Estudo de projeto. Confira o SKU. Sem licença de fabricação."
    scene["area_cm"] = [float(w), float(h)]
    scene["folga_cm"] = number(data["folga_cm"], 1, 500)
    scene["reserva_cadeiras_cm"] = number(data["reserva_cadeiras_cm"], 0, 150)
    for label, item, path in zip("AB", items, files):
        place(item, path, label, w, h)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(w / 200, -h / 200, -.001))
    floor = bpy.context.object
    floor.name = "Piso livre · ArboREAL"
    floor.scale = (w / 100, h / 100, 1)
    bpy.ops.object.select_all(action="DESELECT")
    for image in bpy.data.images:
        if image.source == "FILE" and image.has_data:
            if not image.packed_file:
                image.pack()
            image.filepath_raw = "//" + Path(image.filepath).name
    # Blender's default Shading workspace stores the local home in its file browser.
    for screen in bpy.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                if space.type == "FILE_BROWSER" and space.params:
                    space.params.directory = b"//"
    check("FINISHED" in bpy.ops.wm.save_as_mainfile(filepath=str(dest), compress=True), "Save failed")


if __name__ == "__main__":
    main()
