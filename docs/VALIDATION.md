# Feature validation — 0.1.0 development
| Feature | Verified | Still to check on Cardputer ADV |
|---|---|---|
| Mode UI and keyboard | Source uses M5Cardputer keyboard/display APIs | M, digits, Enter and Backspace on the 240×135 LCD |
| Battery and speaker | Source uses real power and speaker APIs | Compare level; hear one brief tone |
| Motion | Source requests real accelerometer samples | Tilt and confirm X/Y/Z values change |
| microSD | ADV pins verified against official documentation | Empty slot error, template detected with a card, no file changes |
| Infrared | Host tests pass for malformed records, hexadecimal parsing, complement bytes | One real press to an owned NEC receiver; no send on missing or malformed profile |
| Reaction Grid | Source uses actual device time | Early press, scored press after GO, best score, exit |
| USB recovery | Official method documented | Confirm enumerating in ROM download mode; factory restore only if needed |

Host parser test: `g++ -std=c++17 -Wall -Wextra -Werror test/nec_profile.cpp -o /tmp/phantom-nec-test && /tmp/phantom-nec-test`.

**Build outcome:** PlatformIO 6.2.0, ESP32 Arduino 2.0.16, and pinned library revisions built the ESP32-S3 candidate successfully. Static build use: 594,513 bytes application flash and 24,080 bytes RAM before runtime allocation. The first build caught an RMT initializer type error; the typed configuration fixed it. Physical boot and peripheral behavior remain unverified. This is not V1.0.
