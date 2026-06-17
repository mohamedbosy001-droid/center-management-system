import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCZduGFFp5seYZ2Io1YcJtAyWA3gA-5CdM",
  authDomain: "center-management-system-319cf.firebaseapp.com",
  projectId: "center-management-system-319cf",
  storageBucket: "center-management-system-319cf.firebasestorage.app",
  messagingSenderId: "430625925917",
  appId: "1:430625925917:web:2da6052bd6af44f16dcff4",
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);