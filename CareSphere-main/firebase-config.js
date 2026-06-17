const firebaseConfig = {
  apiKey: "AIzaSyDN6yV1TaywQjm4hBGp1hP-lo_5l561OHs",
  authDomain: "ceresphere-project.firebaseapp.com",
  projectId: "ceresphere-project",
  storageBucket: "ceresphere-project.firebasestorage.app",
  messagingSenderId: "1003985941107",
  appId: "1:1003985941107:web:538071dade2e031d763006",
  measurementId: "G-PMH2XP2R2E"
};

// Initialize Firebase
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}
