/* AetherHub config.
   Leave firebase empty = login works on-device only (demo) and Google button shows a setup note.
   Paste your Firebase web-app keys below to turn on REAL email + Google login and cloud-saved history. See README.txt */
window.AH_CONFIG = {
  firebase: {
    apiKey: "",
    authDomain: "",   // e.g. your-project.firebaseapp.com
    projectId: "",
    appId: ""
  }
};
