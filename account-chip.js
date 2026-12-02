/* ZEV account button for the website header.
   Any <a class="zacct"> becomes "Sign in" for guests, or "My account" with the email for signed-in players.
   Reads the same 'ps_auth' sign-in the Perci games and perci-game/account.html use. */
(function () {
  function paint() {
    var s = null; try { s = JSON.parse(localStorage.getItem('ps_auth') || 'null'); } catch (e) {}
    var em = s && s.email;
    document.querySelectorAll('a.zacct').forEach(function (a) {
      a.textContent = em ? 'My account' : 'Sign in';
      a.title = em ? 'Signed in as ' + em : 'Sign in or create a ZEV account';
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint); else paint();
  addEventListener('storage', paint); addEventListener('pageshow', paint);
})();
