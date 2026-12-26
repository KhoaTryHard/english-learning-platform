import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Schema } from '../../shared/api/client';
import { ApiFailure, resetCsrf } from '../../shared/api/client';
import { api } from '../../shared/api/platform';
import { useToast } from '../../shared/ui/Primitives';
import { ErrorState, Loading } from '../../shared/ui/States';
import { notifySessionChange, restoreSession, watchSession } from './session';
import { discardLegacyAnkiStore } from '../vocabulary/ankiStore';

interface AuthContextValue {
  user: Schema<'Profile'> | null;
  setUser: (user: Schema<'Profile'> | null) => void;
  logout: () => Promise<void>;
}
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  useEffect(discardLegacyAnkiStore, []);
  const { push, clear } = useToast();
  const [user, setUser] = useState<Schema<'Profile'> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>();
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    restoreSession(controller.signal).then(
      (p) => {
        if (!controller.signal.aborted) {
          setUser(p);
          setLoading(false);
          setError(undefined);
        }
      },
      (e) => {
        if (!controller.signal.aborted) {
          const invalid = e instanceof ApiFailure && [401, 403, 404].includes(e.status);
          setUser(null);
          setError(invalid ? undefined : e);
          setLoading(false);
        }
      },
    );
    return () => controller.abort();
  }, [version]);
  useEffect(
    () =>
      watchSession(() => {
        clear();
        resetCsrf();
        setUser(null);
        setLoading(true);
        setVersion((v) => v + 1);
      }),
    [clear],
  );
  useEffect(() => {
    const expire = () => {
      if (user) {
        clear();
        push('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để tiếp tục.', 'warning');
      }
      setUser(null);
      resetCsrf();
      notifySessionChange();
    };
    window.addEventListener('linguatrack:session-expired', expire);
    return () => window.removeEventListener('linguatrack:session-expired', expire);
  }, [user, push, clear]);
  const logout = useCallback(async () => {
    await api.logout();
    clear();
    push('Đã đăng xuất.', 'info');
    setUser(null);
    notifySessionChange();
  }, [push, clear]);
  if (loading) return <Loading text="Đang kiểm tra phiên học…" />;
  if (error)
    return (
      <ErrorState
        error={error}
        retry={() => {
          setLoading(true);
          setVersion((v) => v + 1);
        }}
      />
    );
  return <AuthContext value={{ user, setUser, logout }}>{children}</AuthContext>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('AuthProvider missing');
  return value;
}
