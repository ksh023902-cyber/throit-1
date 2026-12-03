/** Firebase로 구글·애플 로그인을 처리해요. 설정이 있을 때만 불러와서, 설정이 없으면 앱 크기에 영향을 주지 않아요. */
import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, browserPopupRedirectResolver, deleteUser, getAdditionalUserInfo, getRedirectResult, GoogleAuthProvider, initializeAuth, indexedDBLocalPersistence, OAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, type User, type UserCredential } from 'firebase/auth';
import { firebaseConfig } from './authConfig';
import type { AuthAdapter, AuthProviderId, AuthUser } from './auth';

const toUser = (u: User): AuthUser => {
  const p = u.providerData.find(x => x.providerId === 'google.com' || x.providerId === 'apple.com');
  return { uid: u.uid, name: u.displayName || p?.displayName || '', email: u.email || p?.email || '', photo: u.photoURL || p?.photoURL || '', provider: p?.providerId === 'apple.com' ? 'apple' : 'google' };
};
const provider = (id: AuthProviderId) => {
  if (id === 'google') { const g = new GoogleAuthProvider(); g.setCustomParameters({ prompt: 'select_account' }); return g; }
  const a = new OAuthProvider('apple.com'); a.addScope('email'); a.addScope('name'); return a;
};

export function createFirebaseAuth(): AuthAdapter {
  const app = initializeApp(firebaseConfig);
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
  const done = (r: UserCredential) => ({ user: toUser(r.user), isNew: !!getAdditionalUserInfo(r)?.isNewUser });
  return {
    onChange: cb => onAuthStateChanged(auth, u => cb(u ? toUser(u) : null)),
    redirectResult: async () => { const r = await getRedirectResult(auth); return r ? done(r) : null; },
    signIn: async id => {
      try { return done(await signInWithPopup(auth, provider(id))); }
      catch (e) {
        const code = (e as { code?: string }).code;
        // 팝업이 막힌 브라우저(인앱 브라우저 등)에서는 페이지를 넘겨서 로그인해요. 돌아오면 redirectResult가 결과를 알려줘요.
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') { await signInWithRedirect(auth, provider(id)); return null; }
        throw e;
      }
    },
    signOut: () => signOut(auth),
    deleteAccount: async () => { if (auth.currentUser) await deleteUser(auth.currentUser); },
  };
}
