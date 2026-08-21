import { initializeApp } from "https://www.gstatic.com/firebasejs/12.17.1/firebase-app.js";
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/12.17.1/firebase-auth.js";
import {
  getFirestore, collection, query, orderBy, onSnapshot,
  doc, updateDoc, deleteDoc
} from "https://www.gstatic.com/firebasejs/12.17.1/firebase-firestore.js";
import { firebaseConfig, ADMIN_UID } from "./firebase-config.js";

const loginView = document.getElementById("loginView");
const dashboardView = document.getElementById("dashboardView");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const logoutBtn = document.getElementById("logoutBtn");
const forgotBtn = document.getElementById("forgotBtn");
const list = document.getElementById("applicationsList");
const emptyState = document.getElementById("emptyState");
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let unsubscribe;
let applications = [];

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  loginMessage.textContent = "Signing in...";

  try {
    const result = await signInWithEmailAndPassword(auth, email, password);

    if (result.user.uid !== ADMIN_UID) {
      await signOut(auth);
      loginMessage.textContent = `Login worked, but this account is not the UA admin. UID: ${result.user.uid}`;
      return;
    }

    loginMessage.textContent = "✓ Login successful.";
  } catch (error) {
    console.error("Firebase Auth Error:", error);
    const code = error?.code || "unknown-error";

    const friendly = {
      "auth/invalid-credential": "Firebase rejected the email/password. Reset the password and try again.",
      "auth/invalid-login-credentials": "Firebase rejected the email/password. Reset the password and try again.",
      "auth/user-not-found": "No Firebase Authentication user exists with that email.",
      "auth/wrong-password": "The password does not match this Firebase account.",
      "auth/invalid-email": "The email address format is invalid.",
      "auth/user-disabled": "This Firebase account is disabled.",
      "auth/too-many-requests": "Too many failed attempts. Wait a little, or reset the password.",
      "auth/network-request-failed": "Network request failed. Check your internet connection."
    };

    loginMessage.textContent = `ERROR: ${code} — ${friendly[code] || error.message}`;
  }
});

forgotBtn.addEventListener("click", async () => {
  const email = document.getElementById("email").value.trim();

  if (!email) {
    loginMessage.textContent = "Enter your Firebase admin email first, then click Forgot Password.";
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    loginMessage.textContent = "✓ Password reset email sent. Check your inbox/spam folder.";
  } catch (error) {
    console.error(error);
    loginMessage.textContent = `RESET ERROR: ${error.code || "unknown"} — ${error.message}`;
  }
});

logoutBtn.addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, (user) => {
  if (user && user.uid === ADMIN_UID) {
    loginView.classList.add("hidden");
    dashboardView.classList.remove("hidden");
    startRealtimeList();
  } else {
    dashboardView.classList.add("hidden");
    loginView.classList.remove("hidden");
    if (unsubscribe) unsubscribe();
  }
});

function startRealtimeList() {
  if (unsubscribe) unsubscribe();

  const q = query(collection(db, "applications"), orderBy("createdAt", "desc"));

  unsubscribe = onSnapshot(q, (snapshot) => {
    applications = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    render();
  }, (error) => {
    console.error(error);
    list.innerHTML = `<div class="empty">Firestore error: ${esc(error.code || "")} ${esc(error.message || error)}</div>`;
  });
}

function render() {
  const term = searchInput.value.toLowerCase().trim();
  const filter = statusFilter.value;

  const filtered = applications.filter(a => {
    const haystack = `${a.ign||""} ${a.role||""} ${a.rank||""} ${a.contact||""} ${a.mlbbId||""}`.toLowerCase();
    return (!term || haystack.includes(term)) && (filter === "all" || a.status === filter);
  });

  document.getElementById("totalCount").textContent = applications.length;
  document.getElementById("pendingCount").textContent = applications.filter(a => a.status === "Pending").length;
  document.getElementById("acceptedCount").textContent = applications.filter(a => a.status === "Accepted").length;
  document.getElementById("rejectedCount").textContent = applications.filter(a => a.status === "Rejected").length;

  list.innerHTML = "";
  emptyState.classList.toggle("hidden", filtered.length > 0);

  filtered.forEach(a => {
    const card = document.createElement("article");
    card.className = "app-card";
    const date = a.createdAt?.toDate ? a.createdAt.toDate().toLocaleString() : "Just submitted";

    card.innerHTML = `
      <div class="app-top">
        <div>
          <h3>${esc(a.ign)}</h3>
          <div class="app-meta">Submitted: ${esc(date)}</div>
        </div>
        <span class="status ${esc(a.status)}">${esc(a.status)}</span>
      </div>

      <div class="details">
        <div><small>MLBB ID</small><b>${esc(a.mlbbId)}</b></div>
        <div><small>Rank</small><b>${esc(a.rank)}</b></div>
        <div><small>Main Role</small><b>${esc(a.role)}</b></div>
        <div><small>Secondary Role</small><b>${esc(a.secondRole || "None")}</b></div>
        <div><small>Contact</small><b>${esc(a.contact)}</b></div>
        <div><small>Status</small><b>${esc(a.status)}</b></div>
      </div>

      <div class="reason"><b>Reason:</b><br>${esc(a.reason)}</div>

      <div class="card-actions">
        <button class="small-btn" data-status="Pending">Pending</button>
        <button class="small-btn accept" data-status="Accepted">Accept</button>
        <button class="small-btn reject" data-status="Rejected">Reject</button>
        <button class="small-btn delete" data-delete="1">Delete</button>
      </div>
    `;

    card.querySelectorAll("[data-status]").forEach(btn => {
      btn.addEventListener("click", async () => {
        await updateDoc(doc(db, "applications", a.id), { status: btn.dataset.status });
      });
    });

    card.querySelector("[data-delete]").addEventListener("click", async () => {
      if (confirm(`Delete ${a.ign}'s application?`)) {
        await deleteDoc(doc(db, "applications", a.id));
      }
    });

    list.appendChild(card);
  });
}

searchInput.addEventListener("input", render);
statusFilter.addEventListener("change", render);

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
