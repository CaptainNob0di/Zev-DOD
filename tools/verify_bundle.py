"""Verify candidate flash files against their manifest; never opens a serial port."""
import hashlib
import json
from pathlib import Path
import sys

base = Path(sys.argv[1] if len(sys.argv) > 1 else "binaries").resolve()
manifest = json.loads((base / "manifest.json").read_text(encoding="utf-8"))
if manifest["target"] != "M5Stack Cardputer ADV (ESP32-S3, 8 MB)":
    sys.exit("Wrong target")
expected = {"bootloader.bin", "partitions.bin", "boot_app0.bin", "firmware.bin"}
if set(manifest["files"]) != expected:
    sys.exit("Unexpected or missing firmware files")
for name, metadata in manifest["files"].items():
    data = (base / name).read_bytes()
    if len(data) != metadata["bytes"] or hashlib.sha256(data).hexdigest() != metadata["sha256"]:
        sys.exit(f"Mismatch: {name}")
    print(f"Verified {name} ({len(data)} bytes)")
print("No device was accessed. This is not an on-device test.")
