import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as fbSignOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(true);
  const claimsFamilyId = useRef(undefined);

  useEffect(() => {
    return onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      setAuthLoading(false);
      if (fbUser) {
        const tokenResult = await fbUser.getIdTokenResult();
        claimsFamilyId.current = tokenResult.claims.familyId ?? null;
      } else {
        claimsFamilyId.current = undefined;
        setProfile(null);
        setProfileLoading(false);
      }
    });
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    setProfileLoading(true);
    // Firestore is the single cross-device source of truth: whichever device the
    // user signs into, this listener reloads the same profile/family state fresh
    // from the cloud rather than trusting anything cached locally.
    return onSnapshot(doc(db, 'users', user.uid), async (snap) => {
      const data = snap.data() ?? null;
      setProfile(data);
      setProfileLoading(false);

      const remoteFamilyId = data?.familyId ?? null;
      if (remoteFamilyId !== claimsFamilyId.current) {
        // A Cloud Function changed our family membership (approval/creation) and
        // updated our custom claims server-side. Force a token refresh so
        // Firestore/Storage security rules see the new familyId/role immediately.
        await user.getIdToken(true);
        const tokenResult = await user.getIdTokenResult();
        claimsFamilyId.current = tokenResult.claims.familyId ?? null;
      }
    });
  }, [user]);

  const signIn = () => signInWithPopup(auth, googleProvider);
  const signOut = () => fbSignOut(auth);

  const value = {
    user,
    profile,
    loading: authLoading || (!!user && profileLoading),
    signIn,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
