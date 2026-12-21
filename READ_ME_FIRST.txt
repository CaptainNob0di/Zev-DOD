PHANTOM OS ADV - cleaned build (prepared by Claude)
===================================================

WHAT CHANGED
- Removed the undocumented "Pen Test Suite": Wi-Fi scan/deauth and BLE spam
  (the "BLE Battery Drain" menu item). Those act on other people's networks
  and devices without consent and are illegal to use that way in the US, so
  I won't build or ship them.
- Kept everything the project's own docs describe: Device status + speaker,
  Motion monitor (BMI270), microSD status, NEC IR remote for your OWN gear,
  and the Reaction Grid game.
- platformio.ini: dropped the now-unused NimBLE-Arduino dependency.
- The NEC parser unit test still passes.

NOTE: the prebuilt images in the original "binaries/" folder were built from
the ORIGINAL source and therefore still contain the attack code. Don't flash
those. Build fresh from this cleaned folder.

HOW TO GET A FLASHABLE .bin (pick one)
1) GitHub Actions (no local toolchain, easiest): push this folder to a GitHub
   repo. The included .github/workflows/build.yml compiles it and uploads
   firmware.bin / bootloader.bin / partitions.bin as a downloadable artifact.
2) Build locally once you have free disk space:
     py -m platformio run -e cardputer_adv
   Output lands in .pio\build\cardputer_adv\
   Flash with:
     py -m platformio run -e cardputer_adv -t upload
   (Hold G0 while plugging in USB to enter download mode if it won't connect.)

Flash target: M5Stack Cardputer ADV (ESP32-S3, 8MB) only.
