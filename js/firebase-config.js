/* Firebase settings for live play on real devices. Empty = test mode
   (tabs in one browser share the room through localStorage).
   Fill these in from the Firebase console: Project settings > Your apps >
   Web app > SDK setup and configuration > Config. They aren't secret:
   every visitor's browser gets them. The security rules
   (database.rules.json) are what protect the game and the DM vault.
   Add ?test to any page's address to use test mode anyway (it stays on
   for that tab; ?test=0 turns it off). The tests in tests/ need it. */
window.QUESTKIT_FIREBASE = {
  "apiKey": "AIzaSyCWFWOK1ethsWHSMNiSH-XDQL0OANnpUgU",
  "authDomain": "quest-kit.firebaseapp.com",
  "databaseURL": "https://quest-kit-default-rtdb.firebaseio.com",
  "projectId": "quest-kit",
  "appId": "1:575446583124:web:f77cc44986983d7969eac1"
};
