// firebase.js
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDOeibglzzqr8mtDmkCrhVE5XNvMoHlATU",
  authDomain: "rwat-ca2-7bda8.firebaseapp.com",
  projectId: "rwat-ca2-7bda8",
  storageBucket: "rwat-ca2-7bda8.firebasestorage.app",
  messagingSenderId: "917435959684",
  appId: "1:917435959684:web:3a76420d40d2026e88b5d1"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
