#include "../src/nec_profile.hpp"
#include <cassert>
int main() {
  NecProfile p{};
  assert(parseNec("12,A5\r\n",7,p));
  assert(p.address==0x12 && p.command==0xA5);
  assert(necBits(p)==0x5AA5ED12U);
  assert(parseNec("ff,ff",5,p) && necBits(p)==0x00FF00FFU);
  assert(!parseNec("12 A5",5,p));
  assert(!parseNec("12,AF\n99",8,p));
  assert(!parseNec("1x,03",5,p));
  assert(!parseNec("",0,p));
}
