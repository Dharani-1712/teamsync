// ============================================================
//  db.js — Firestore CRUD helpers  [FIXED]
// ============================================================
import { db } from './firebase-config.js';
import {
  collection, doc, getDocs, getDoc,
  addDoc, setDoc, updateDoc, deleteDoc,
  query, where, orderBy, serverTimestamp,
  limit
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// ── USERS ──────────────────────────────────────────────────
export const getUser = (uid) =>
  getDoc(doc(db, 'users', uid)).then(s => s.exists() ? s.data() : null);

export const updateUser = (uid, data) =>
  updateDoc(doc(db, 'users', uid), { ...data, updatedAt: serverTimestamp() });

// ── PLAYERS ───────────────────────────────────────────────
export const getPlayer = (uid) =>
  getDoc(doc(db, 'players', uid)).then(s => s.exists() ? s.data() : null);

export const getAllPlayers = async () => {
  const snap = await getDocs(collection(db, 'players'));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
};

export const getPlayersByTeam = async (teamCode) => {
  if (!teamCode) return [];
  const q = query(collection(db, 'players'), where('teamCode', '==', teamCode));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
};

export const updatePlayer = async (uid, data) => {
  // FIX: validate uid exists before updating
  if (!uid) throw new Error('Player UID is required for update.');
  const update = { ...data, updatedAt: serverTimestamp() };
  // Keep both collections in sync
  await updateDoc(doc(db, 'players', uid), update);
  await updateDoc(doc(db, 'users', uid), update);
};

export const deletePlayer = (uid) => deleteDoc(doc(db, 'players', uid));

// ── COACHES ───────────────────────────────────────────────
export const getAllCoaches = async () => {
  const snap = await getDocs(collection(db, 'coaches'));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
};

// FIX: validate team code belongs to a real coach
export const validateTeamCode = async (teamCode) => {
  if (!teamCode) return false;
  const q = query(
    collection(db, 'coaches'),
    where('teamCode', '==', teamCode.toUpperCase()),
    limit(1)
  );
  const snap = await getDocs(q);
  return !snap.empty;
};

// ── MATCHES ───────────────────────────────────────────────
export const getAllMatches = async () => {
  try {
    const q = query(collection(db, 'matches'), orderBy('date', 'asc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    // FIX: gracefully handle missing index or empty collection
    console.warn('Matches query error:', e.message);
    const snap = await getDocs(collection(db, 'matches'));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }
};

export const addMatch = (data) => {
  // FIX: validate required fields
  if (!data.date || !data.opponent) throw new Error('Date and Opponent are required.');
  return addDoc(collection(db, 'matches'), { ...data, createdAt: serverTimestamp() });
};

export const updateMatch = (id, data) => {
  if (!id) throw new Error('Match ID is required for update.');
  return updateDoc(doc(db, 'matches', id), { ...data, updatedAt: serverTimestamp() });
};

export const deleteMatch = (id) => deleteDoc(doc(db, 'matches', id));

// ── ANNOUNCEMENTS ─────────────────────────────────────────
export const getAnnouncements = async () => {
  try {
    const q = query(collection(db, 'announcements'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    console.warn('Announcements query error:', e.message);
    const snap = await getDocs(collection(db, 'announcements'));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }
};

export const addAnnouncement = (data) => {
  if (!data.title) throw new Error('Announcement title is required.');
  return addDoc(collection(db, 'announcements'), { ...data, createdAt: serverTimestamp() });
};

export const deleteAnnouncement = (id) =>
  deleteDoc(doc(db, 'announcements', id));

// ── TRAINING PLANS ────────────────────────────────────────
export const getTrainingPlans = async () => {
  try {
    const q = query(collection(db, 'training'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    console.warn('Training query error:', e.message);
    const snap = await getDocs(collection(db, 'training'));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }
};

export const addTrainingPlan = (data) => {
  if (!data.title) throw new Error('Training plan title is required.');
  return addDoc(collection(db, 'training'), { ...data, createdAt: serverTimestamp() });
};

export const deleteTrainingPlan = (id) =>
  deleteDoc(doc(db, 'training', id));

// ── LEADERBOARD ───────────────────────────────────────────
export const getLeaderboard = async () => {
  const snap = await getDocs(collection(db, 'players'));
  const players = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  return players
    .filter(p => (p.matchesPlayed || 0) > 0)
    .sort((a, b) => ((b.goals || 0) + (b.assists || 0)) - ((a.goals || 0) + (a.assists || 0)));
};

// ── UTIL: Format Firestore Timestamp ─────────────────────
export const fmtDate = (ts) => {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  if (isNaN(d)) return '—';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const fmtDateTime = (ts) => {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  if (isNaN(d)) return '—';
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};
