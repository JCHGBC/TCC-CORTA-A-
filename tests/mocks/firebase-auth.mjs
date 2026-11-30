/** Simulação em memória de "firebase/auth" usada somente nos testes. */
import { FirebaseError } from "./firebase-app.mjs";

const accounts = new Map();
const auth = { currentUser: null, languageCode: null, authStateReady: async () => {} };

export function resetAuth() {
  accounts.clear();
  auth.currentUser = null;
}

export const getAuth = () => auth;
export const connectAuthEmulator = () => {};
export const browserLocalPersistence = "local";
export const browserSessionPersistence = "session";
export const setPersistence = async () => {};

export async function createUserWithEmailAndPassword(_auth, email, password) {
  if (accounts.has(email)) throw new FirebaseError("auth/email-already-in-use");
  const user = { uid: `uid-${accounts.size + 1}`, email, metadata: {} };
  accounts.set(email, { password, user });
  auth.currentUser = user;
  return { user };
}

export async function signInWithEmailAndPassword(_auth, email, password) {
  const account = accounts.get(email);
  if (!account || account.password !== password) throw new FirebaseError("auth/invalid-credential");
  auth.currentUser = account.user;
  return { user: account.user };
}

export async function signOut() {
  auth.currentUser = null;
}

// Funções importadas pelo serviço de autenticação, mas não exercitadas nestes testes
const notSimulated = async () => {
  throw new Error("Função do Firebase não simulada nos testes.");
};
export const deleteUser = notSimulated;
export const reauthenticateWithCredential = notSimulated;
export const sendPasswordResetEmail = notSimulated;
export const updatePassword = notSimulated;
export const EmailAuthProvider = { credential: () => ({}) };
