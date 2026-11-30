/** Simulação mínima de "firebase/app" usada somente nos testes. */
export class FirebaseError extends Error {
  constructor(code, message = code) {
    super(message);
    this.name = "FirebaseError";
    this.code = code;
  }
}

const apps = [];
export const getApps = () => apps;
export const getApp = () => apps[0];
export function initializeApp(config) {
  apps.push({ config });
  return apps[0];
}
