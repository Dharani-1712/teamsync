// ============================================================
//  auth.js — Login, Register, Logout  [FIXED]
// ============================================================
import { auth, db } from './firebase-config.js';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  doc, setDoc, getDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// ── INPUT VALIDATION ──────────────────────────────────────
export function validateRegisterInputs({ name, email, password, role, sport }) {
  if (!name || name.trim().length < 2)
    throw new Error('Name must be at least 2 characters.');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error('Please enter a valid email address.');
  if (!password || password.length < 6)
    throw new Error('Password must be at least 6 characters.');
  if (!['coach', 'player', 'manager'].includes(role))
    throw new Error('Please select a valid role.');
  if (!sport || sport.trim().length === 0)
    throw new Error('Please select a sport.');
}

// ── REGISTER new user ──────────────────────────────────────
export async function registerUser({ name, email, password, role, sport, teamCode }) {
  // Validate before calling Firebase
  validateRegisterInputs({ name, email, password, role, sport });

  // 1. Create Firebase Auth account
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  const uid  = cred.user.uid;

  // 2. Build user profile document
  const profileData = {
    uid,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role,
    sport,
    teamCode: teamCode ? teamCode.trim().toUpperCase() : null,
    createdAt: serverTimestamp(),
    // Player-specific defaults
    ...(role === 'player' ? {
      position: '', jerseyNumber: '',
      age: '', height: '', weight: '',
      goals: 0, assists: 0, matchesPlayed: 0,
      fitnessScore: 0, status: 'Active'
    } : {}),
    // Coach-specific defaults
    ...(role === 'coach' ? {
      specialization: '', experience: ''
    } : {}),
    // Manager-specific defaults
    ...(role === 'manager' ? {
      department: ''
    } : {})
  };

  // 3. Save to Firestore users collection
  await setDoc(doc(db, 'users', uid), profileData);

  // 4. Also add to role-specific collection
  if (role === 'player') {
    await setDoc(doc(db, 'players', uid), profileData);
  } else if (role === 'coach') {
    await setDoc(doc(db, 'coaches', uid), profileData);
  } else if (role === 'manager') {
    await setDoc(doc(db, 'managers', uid), profileData);
  }

  return { uid, role };
}

// ── LOGIN existing user ────────────────────────────────────
export async function loginUser(email, password) {
  if (!email || !password) throw new Error('Email and password are required.');

  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  const uid  = cred.user.uid;

  // Always fetch role from Firestore — single source of truth
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) throw new Error("User profile not found. Contact admin.");

  const data = snap.data();

  // Store minimal cache in sessionStorage (Firestore is authoritative)
  sessionStorage.setItem('ch_uid',  uid);
  sessionStorage.setItem('ch_role', data.role);
  sessionStorage.setItem('ch_name', data.name);

  return data;
}

// ── LOGOUT ────────────────────────────────────────────────
export async function logoutUser() {
  await signOut(auth);
  sessionStorage.clear();
  window.location.href = 'index.html';
}

// ── AUTH GUARD — call on every protected page ──────────────
// Always verifies against Firestore, not just sessionStorage
export function requireAuth(allowedRoles = []) {
  return new Promise((resolve, reject) => {
    onAuthStateChanged(auth, async (user) => {
      if (!user) {
        window.location.href = 'index.html';
        return reject('Not logged in');
      }
      // FIX: always fetch from Firestore, not sessionStorage, for security
      const snap = await getDoc(doc(db, 'users', user.uid));
      if (!snap.exists()) {
        window.location.href = 'index.html';
        return reject('No profile');
      }
      const data = snap.data();

      // FIX: check role from Firestore, not from sessionStorage
      if (allowedRoles.length && !allowedRoles.includes(data.role)) {
        redirectToDashboard(data.role);
        return reject('Wrong role');
      }

      // Update sessionStorage cache from authoritative Firestore data
      sessionStorage.setItem('ch_uid',  user.uid);
      sessionStorage.setItem('ch_role', data.role);
      sessionStorage.setItem('ch_name', data.name);

      resolve(data);
    });
  });
}

// ── REDIRECT helper ────────────────────────────────────────
export function redirectToDashboard(role) {
  const map = {
    coach:   'dashboard-coach.html',
    player:  'dashboard-player.html',
    manager: 'dashboard-manager.html'
  };
  window.location.href = map[role] || 'index.html';
}
