"""Collect a completed PlatformIO build into a candidate, without flashing."""
import hashlib
import json
from pathlib import Path
import shutil
import sys

project = Path(__file__).resolve().parents[1]
core = Path(sys.argv[1]).expanduser().resolve()
destination = Path(sys.argv[2]).resolve()
build = project / ".pio" / "build" / "cardputer_adv"
inputs = {
    "bootloader.bin": (build / "bootloader.bin", "0x0000"),
    "partitions.bin": (build / "partitions.bin", "0x8000"),
    "boot_app0.bin": (
        core / "packages/framework-arduinoespressif32/tools/partitions/boot_app0.bin",
        "0xe000",
    ),
    "firmware.bin": (build / "firmware.bin", "0x10000"),
}
for source, _ in inputs.values():
    if not source.is_file() or not source.stat().st_size:
        sys.exit(f"Missing build input: {source.name}")
destination.mkdir(parents=True, exist_ok=True)
manifest = {"target": "M5Stack Cardputer ADV (ESP32-S3, 8 MB)", "files": {}}
for name, (source, offset) in inputs.items():
    data = source.read_bytes()
    shutil.copyfile(source, destination / name)
    manifest["files"][name] = {
        "offset": offset, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
    }
(destination / "manifest.json").write_text(json.dumps(manifest, indent=2)+"\n", encoding="utf-8")
