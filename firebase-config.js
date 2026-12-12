const firebaseConfig = {
  apiKey: "AIzaSyCgMqociaRQxAzUqpNIN_4Ke4S7IkEOhlg",
  authDomain: "lucky-draw-f7ab6.firebaseapp.com",
  projectId: "lucky-draw-f7ab6",
  storageBucket: "lucky-draw-f7ab6.firebasestorage.app",
  messagingSenderId: "350231223758",
  appId: "1:350231223758:web:bc34faae49b7ebd0de9f9f",
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const EVENT_ID = 'main';