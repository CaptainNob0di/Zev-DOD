#include <Arduino.h>
#include <M5Cardputer.h>
#include <SPI.h>
#include <SD.h>
#include <esp_system.h>
#include <driver/rmt.h>
#include <Preferences.h>
#include "nec_profile.hpp"
#include "phantom_theme.h"

namespace {
// --- Constants (ZEV DOD PHANTOM theme palette) ---
constexpr int W=240, H=135, kSD=12;
constexpr uint16_t Bg=PhantomTheme::BACKGROUND, Ink=PhantomTheme::TEXT,
  Muted=PhantomTheme::MUTED, Accent=PhantomTheme::PURPLE, Gold=PhantomTheme::GOLD,
  Panel=PhantomTheme::PANEL, Crimson=PhantomTheme::CRIMSON, Success=PhantomTheme::SUCCESS;

// --- Enums ---
enum class Screen { Home, Device, Motion, Storage, Remote, Game };
enum class Round { Ready, Waiting, Go, Early, Result };
Screen screen=Screen::Home;
Round roundState=Round::Ready;
bool toolsMode=true, dirty=true, sdOK=false;
uint32_t updated=0, started=0, waitMs=0, score=0, best=0;
const char* irStatus="ENTER: Send saved code";
bool irInitialized=false, enterHeld=false;
uint32_t lastIR=0;
char sdStatus[28]="Press R to mount";
Preferences prefs;
uint8_t rot=1;  // display rotation, persisted; adjust on-device with the 0 key

auto& lcd=M5Cardputer.Display;

void line(int x,int y,const char* str,uint16_t c=Ink) {
  lcd.setTextColor(c,Bg); lcd.setCursor(x,y); lcd.print(str);
}

void swap(Screen s) { screen=s; dirty=true; }

void storage() {
  if(sdOK) SD.end();
  SPI.begin(40,39,14,kSD);
  sdOK=SD.begin(kSD,SPI,10000000) && SD.cardType()!=CARD_NONE;
  if(!sdOK) SD.end();
  snprintf(sdStatus,sizeof(sdStatus),"%s",sdOK ? "Mounted" : "No readable card");
  dirty=true;
}

bool sendIR(NecProfile profile) {
  constexpr rmt_channel_t channel=RMT_CHANNEL_0;
  if(!irInitialized) {
    rmt_config_t conf=RMT_DEFAULT_CONFIG_TX(GPIO_NUM_44,channel);
    conf.clk_div=80;
    conf.tx_config.carrier_en=true;
    conf.tx_config.carrier_freq_hz=38000;
    conf.tx_config.carrier_duty_percent=33;
    conf.tx_config.carrier_level=RMT_CARRIER_LEVEL_HIGH;
    conf.tx_config.idle_output_en=true;
    conf.tx_config.idle_level=RMT_IDLE_LEVEL_LOW;
    if(rmt_config(&conf)!=ESP_OK || rmt_driver_install(channel,0,0)!=ESP_OK) return false;
    irInitialized=true;
  }
  rmt_item32_t wave[34]{};
  auto pulse=[&](int i,uint16_t on,uint16_t off) {
    wave[i].level0=1; wave[i].duration0=on;
    wave[i].level1=0; wave[i].duration1=off;
  };
  pulse(0,9000,4500);
  const uint32_t bits=necBits(profile);
  for(unsigned n=0;n<32;n++) pulse(n+1,562,(bits&(uint32_t(1)<<n))?1687:562);
  pulse(33,562,1000);
  return rmt_write_items(channel,wave,34,true)==ESP_OK;
}

void remote() {
  if(lastIR && millis()-lastIR<800) return;
  if(!sdOK) { irStatus="Mount card in Device mode"; dirty=true; return; }
  auto f=SD.open("/PHANTOM/REMOTE.TXT",FILE_READ);
  if(!f || f.isDirectory() || f.size()>12) {
    irStatus="Add PHANTOM/REMOTE.TXT"; dirty=true; return;
  }
  char buf[12];
  const auto n=f.read(reinterpret_cast<uint8_t*>(buf),sizeof buf);
  f.close();
  NecProfile p{};
  if(n<=0 || !parseNec(buf,static_cast<size_t>(n),p)) irStatus="Use NEC format: AA,CC";
  else {
    lastIR=millis();
    irStatus=sendIR(p)?"Sent; check your device":"IR hardware error";
  }
  dirty=true;
}

void goHome() { roundState=Round::Ready; swap(Screen::Home); }

void input() {
  auto& keys=M5Cardputer.Keyboard;
  if(!keys.isChange()) return;
  const auto& k=keys.keysState();
  const bool enterPressed=k.enter && !enterHeld;
  enterHeld=k.enter;
  if(!keys.isPressed()) return;

  if(k.backspace || k.del) { goHome(); return; }

  // Cycle display rotation (works on any screen); persists across reboots.
  if(k.word.size()==1 && k.word[0]=='0') {
    rot=(rot+1)&3; lcd.setRotation(rot); prefs.putUChar("rot",rot); dirty=true; return;
  }

  if(enterPressed && screen==Screen::Remote) { remote(); return; }
  if(enterPressed && screen==Screen::Game) {
    if(roundState==Round::Waiting) roundState=Round::Early;
    else if(roundState==Round::Go) {
      score=millis()-started;
      if(!best || score<best) best=score;
      roundState=Round::Result;
    } else {
      started=millis();
      waitMs=1200U+esp_random()%2201U;
      roundState=Round::Waiting;
    }
    dirty=true;
    return;
  }
  if(k.word.size()!=1) return;
  const char c=k.word[0];
  if(screen==Screen::Home) {
    if(c=='m'||c=='M') {toolsMode=!toolsMode;dirty=true;}
    else if(c=='1') swap(toolsMode ? Screen::Device : Screen::Game);
    else if(c=='2' && toolsMode) swap(Screen::Motion);
    else if(c=='3' && toolsMode) swap(Screen::Storage);
    else if(c=='4' && toolsMode) swap(Screen::Remote);
  } else if(screen==Screen::Storage && (c=='r'||c=='R')) storage();
  else if(screen==Screen::Device && (c=='t'||c=='T')) M5Cardputer.Speaker.tone(880,130);
}

// Draw the ZEV DOD logo from the SD card if present; return true on success.
// Looked-for paths (first match wins): /zev-logo.png, /PHANTOM/zev-logo.png
bool drawLogo(int top,int maxH) {
  if(!sdOK) return false;
  const char* paths[]={"/zev-logo.png","/PHANTOM/zev-logo.png","/PHANTOM/ZEV-LOGO.PNG"};
  for(const char* p: paths) {
    File f=SD.open(p,FILE_READ);
    if(!f || f.isDirectory()) { if(f) f.close(); continue; }
    const size_t n=f.size();
    if(n==0 || n>60000) { f.close(); continue; }
    uint8_t* buf=(uint8_t*)malloc(n);
    if(!buf) { f.close(); return false; }
    const size_t rd=f.read(buf,n);
    f.close();
    bool ok=false;
    if(rd==n) { lcd.drawPng(buf,n,0,top,W,maxH); ok=true; }
    free(buf);
    if(ok) return true;
  }
  return false;
}

void splash() {
  lcd.fillScreen(Bg);
  lcd.drawRect(6,6,W-12,H-12,Accent);
  lcd.drawRect(8,8,W-16,H-16,Panel);
  if(drawLogo(16,56)) {
    lcd.setTextSize(1);
    { const char* t="LOOK BIG, STAY LOCAL"; lcd.setTextColor(Muted,Bg); lcd.setCursor((W-lcd.textWidth(t))/2,96); lcd.print(t); }
    { const char* t="DEV 0.1.0"; lcd.setTextColor(Muted,Bg); lcd.setCursor((W-lcd.textWidth(t))/2,110); lcd.print(t); }
    return;
  }
  lcd.setTextSize(3);
  { const char* t="ZEV DOD"; lcd.setTextColor(Gold,Bg); lcd.setCursor((W-lcd.textWidth(t))/2,28); lcd.print(t); }
  lcd.setTextSize(2);
  { const char* t="PHANTOM OS ADV"; lcd.setTextColor(Accent,Bg); lcd.setCursor((W-lcd.textWidth(t))/2,64); lcd.print(t); }
  lcd.setTextSize(1);
  { const char* t="LOOK BIG, STAY LOCAL"; lcd.setTextColor(Muted,Bg); lcd.setCursor((W-lcd.textWidth(t))/2,92); lcd.print(t); }
  { const char* t="DEV 0.1.0"; lcd.setTextColor(Muted,Bg); lcd.setCursor((W-lcd.textWidth(t))/2,106); lcd.print(t); }
}

void draw() {
  lcd.fillScreen(Bg);
  lcd.fillRect(0,0,W,20,Panel);
  lcd.fillRect(0,20,W,2,Accent);
  lcd.setTextSize(2); line(8,3,"PHANTOM OS ADV",Gold);
  lcd.setTextSize(1); line(11,26,"ZEV DOD  |  LOOK BIG, STAY LOCAL",Muted);
  lcd.drawFastHLine(10,40,W-20,Panel);
  char buf[48];

  switch(screen) {
    case Screen::Home:
      line(11,55,toolsMode?"DEVICE MODE":"PLAY MODE",Gold);
      if(toolsMode) {
        line(11,72,"1  Device & speaker");
        line(11,85,"2  Motion monitor");
        line(11,96,"3  microSD status");
        line(11,108,"4  IR remote (NEC)");
      } else line(11,72,"1  Reaction Grid");
      line(125,106,"0  Rotate screen",Muted);
      line(125,119,"M  Switch mode",Muted);
      break;

    case Screen::Device: {
      const int level=M5Cardputer.Power.getBatteryLevel();
      if(level<0 || level>100) snprintf(buf,sizeof(buf),"Battery: unavailable");
      else snprintf(buf,sizeof(buf),"Battery: %d%%",level);
      line(11,58,buf);
      snprintf(buf,sizeof(buf),"Free heap: %lu B",(unsigned long)ESP.getFreeHeap()); line(11,73,buf);
      line(11,91,"T  Speaker test");
      break;
    }

    case Screen::Motion: {
      float x=0,y=0,z=0;
      if(M5.Imu.getAccel(&x,&y,&z)) {
        snprintf(buf,sizeof(buf),"X %+0.2fg   Y %+0.2fg",x,y); line(11,62,buf);
        snprintf(buf,sizeof(buf),"Z %+0.2fg",z); line(11,78,buf);
      } else line(11,62,"No IMU sample",Muted);
      break;
    }
    case Screen::Storage:
      line(11,58,sdStatus);
      if(sdOK) {
        snprintf(buf,sizeof(buf),"Card: %llu MiB",(unsigned long long)(SD.cardSize()/1048576ULL));
        line(11,74,buf);
        line(11,87,SD.exists("/PHANTOM/WELCOME.TXT")?"PHANTOM files found":"PHANTOM files not found");
      }
      line(11,102,"R  Mount or check again");
      break;
    case Screen::Remote:
      line(11,57,"IR REMOTE  |  NEC",Accent);
      line(11,76,irStatus);
      line(11,95,"Use with your own equipment.",Muted);
      break;
    case Screen::Game:
      if(roundState==Round::Ready) line(11,61,"Reaction Grid: ENTER to start");
      if(roundState==Round::Waiting) line(11,61,"Wait for GO...");
      if(roundState==Round::Go) {lcd.setTextSize(2);line(11,61,"GO!",Accent);lcd.setTextSize(1);}
      if(roundState==Round::Early) line(11,61,"Too early. ENTER to retry.");
      if(roundState==Round::Result) {
        snprintf(buf,sizeof(buf),"Your time: %lu ms",(unsigned long)score); line(11,59,buf);
        line(11,77,"ENTER to play again");
      }
      if(best) {snprintf(buf,sizeof(buf),"Best this session: %lu ms",(unsigned long)best);line(11,96,buf);}
      break;
  }
  if(screen!=Screen::Home) line(11,119,"BACKSPACE  Home",Muted);
  updated=millis();dirty=false;
}

} // namespace

void setup() {
  auto cfg=M5.config();
  cfg.internal_imu=true;
  cfg.internal_mic=false;
  cfg.internal_spk=true;
  M5Cardputer.begin(cfg,true);
  M5Cardputer.Speaker.setVolume(48);
  prefs.begin("phantom", false);
  rot = prefs.getUChar("rot", 1);
  lcd.setRotation(rot);
  lcd.setTextWrap(false);
  storage();      // best-effort microSD mount so the boot logo/splash can load
  splash();
  delay(1800);    // theme bootMs
}

void loop() {
  M5Cardputer.update();

  if(screen==Screen::Game && roundState==Round::Waiting && millis()-started>=waitMs) {
    roundState=Round::Go;
    dirty=true;
    draw();
    started=millis();
  }

  input();
  if(dirty || (screen==Screen::Motion && millis()-updated>=200) ||
      (screen==Screen::Device && millis()-updated>=2000)) draw();
  delay(2);
}
