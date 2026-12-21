# ZEV DOD — PHANTOM OS ADV

**0.1.0 development build**, for the M5Stack Cardputer ADV (K132-Adv), not the original Cardputer. The target is real ESP32-S3 hardware. Do not flash an unverified build on a device holding data you cannot replace.

## Use
- **M** changes between Device and Play modes on the home screen.
- **Device → 1** shows battery and free memory. **T** plays a short tone.
- **Device → 2** reads the BMI270 accelerometer. It reports when a sample is unavailable.
- **Device → 3 → R** mounts microSD and checks for `/PHANTOM/WELCOME.TXT`.
- **Device → 4** sends one standard NEC infrared code when you press **Enter**. Use your own equipment. Mount the microSD first; save a single address/command line in `/PHANTOM/REMOTE.TXT`: two hex digits, comma, two hex digits (no 0x or spaces). This build does not learn remote codes or send other protocols.
- **Play → 1** opens Reaction Grid. **Enter** starts; wait for GO and press **Enter** again.
- **Backspace** returns home.

## Build
Install PlatformIO Core and run `pio run -e cardputer_adv` from this directory. Compiler output and flash images appear in `.pio/build/cardputer_adv/`. Use the exact card variant; do not use application binary alone as a full flash image.

Read [installation and recovery](docs/INSTALL.md), [checklist](docs/CHECKLIST.md), and [validation](docs/VALIDATION.md). The microSD files are optional; copy the contents of `microsd/` to the card root. The original logo, emulators, additional IR profiles, and a standalone read-only device dashboard are not included in this milestone. No ROMs are distributed. No Bruce source is included.
