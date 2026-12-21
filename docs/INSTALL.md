# Installation and recovery

**Cardputer ADV only.** Pre-release firmware; no boot has been verified on a physical device. Preserve your current firmware/settings where possible and copy data off the microSD before flashing. The installer writes device flash. Do not choose an erase-all option as a troubleshooting shortcut.

1. Use a Windows, macOS, or Linux computer with a USB-C **data** cable and PlatformIO Core.
2. Switch the Cardputer ADV off. Hold **G0** while connecting USB to the computer, then release after it powers on. See [M5Stack's ADV documentation](https://docs.m5stack.com/en/core/Cardputer-Adv).
3. List serial ports with `pio device list`; confirm the Cardputer by comparing before and after connecting it. Disconnect other serial targets if uncertain.
4. With the correct target selected, use `pio run -e cardputer_adv -t upload --upload-port PORT` (replace `PORT` with its actual value).
5. Disconnect USB, power-cycle, and check [validation](VALIDATION.md). Do not erase flash if the menu fails to appear.

## Recovery
Repeat the G0 procedure and flash the Cardputer ADV factory firmware using [M5Stack's documented M5Burner restore](https://docs.m5stack.com/en/guide/cardputer_adv/restore_factory). Factory recovery can replace existing settings. If no port appears, try a known data cable and a direct USB port before retrying with the correct target. No factory firmware is redistributed here.

## Inspecting the development bundle
Run `python tools/verify_bundle.py binaries` to check the included images against their manifest. It does not connect to the device. The manifest records the project flash layout; prefer PlatformIO upload for the first test. None of these development images is an M5Stack factory image.
