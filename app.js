import { initializeApp } from "https://www.gstatic.com/firebasejs/12.17.1/firebase-app.js";
import {
  getFirestore, collection, addDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.17.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const form = document.getElementById("applicationForm");
const submitBtn = document.getElementById("submitBtn");
const message = document.getElementById("formMessage");

let db;

try {
  const app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  console.log("UA Firebase initialized:", firebaseConfig.projectId);
} catch (error) {
  console.error("Firebase initialization error:", error);
  message.textContent = `Firebase initialization failed: ${error.code || ""} ${error.message || error}`;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!db) {
    message.textContent = "Firebase is not initialized. Open debug.html to test the connection.";
    return;
  }

  const application = {
    ign: document.getElementById("ign").value.trim(),
    mlbbId: document.getElementById("mlbbId").value.trim(),
    rank: document.getElementById("rank").value,
    role: document.getElementById("role").value,
    secondRole: document.getElementById("secondRole").value,
    contact: document.getElementById("contact").value.trim(),
    reason: document.getElementById("reason").value.trim(),
    status: "Pending",
    createdAt: serverTimestamp()
  };

  submitBtn.disabled = true;
  submitBtn.textContent = "SUBMITTING...";
  message.textContent = "Connecting to Firebase...";

  try {
    const ref = await addDoc(collection(db, "applications"), application);
    console.log("Application saved with ID:", ref.id);
    form.reset();
    message.textContent = `✓ Application submitted successfully! ID: ${ref.id}`;
  } catch (error) {
    console.error("Firestore submit error:", error);
    const code = error?.code || "unknown-error";
    const text = error?.message || String(error);
    message.textContent = `ERROR: ${code} — ${text}`;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "SUBMIT APPLICATION";
  }
});
