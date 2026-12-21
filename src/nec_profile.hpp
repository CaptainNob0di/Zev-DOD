#pragma once
#include <cstddef>
#include <cstdint>

struct NecProfile { uint8_t address; uint8_t command; };

inline int hexNibble(char c) {
  if(c>='0' && c<='9') return c-'0';
  if(c>='A' && c<='F') return c-'A'+10;
  if(c>='a' && c<='f') return c-'a'+10;
  return -1;
}
inline bool parseNec(const char* s, std::size_t n, NecProfile& out) {
  while(n && (s[n-1]=='\n' || s[n-1]=='\r')) --n;
  if(n!=5 || s[2]!=',') return false;
  const int a=hexNibble(s[0]), b=hexNibble(s[1]), c=hexNibble(s[3]), d=hexNibble(s[4]);
  if(a<0 || b<0 || c<0 || d<0) return false;
  out={static_cast<uint8_t>(a*16+b),static_cast<uint8_t>(c*16+d)};
  return true;
}
inline uint32_t necBits(NecProfile p) {
  return uint32_t(p.address) | (uint32_t(p.address^0xFFU)<<8U) |
         (uint32_t(p.command)<<16U) | (uint32_t(p.command^0xFFU)<<24U);
}
