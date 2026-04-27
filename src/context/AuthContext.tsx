import React, { createContext, useContext, useEffect, useState } from 'react';
import { gasRequest } from '../lib/api';

export interface AppUser {
  username: string;
  email?: string;
  name: string;
  role: 'student' | 'admin';
}

interface AuthContextType {
  user: AppUser | null;
  loading: boolean;
  token: string | null;
  signIn: (username: string, password: string, expectedRole?: 'student' | 'admin') => Promise<void>;
  logOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [token, setToken] = useState<string | null>(null); // Kept for compatibility if needed, though we use localStorage state
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      const storedUser = localStorage.getItem('APP_USER');
      if (storedUser) {
        try {
          setUser(JSON.parse(storedUser));
          setToken('fake-token-local');
        } catch (error) {
          console.error("Failed to parse user", error);
        }
      }
      setLoading(false);
    };
    initAuth();
  }, []);

  const signIn = async (username: string, password: string, expectedRole?: 'student' | 'admin') => {
    setLoading(true);
    try {
      const res = await gasRequest('login', { username, password });
      
      if (!res.success) {
        throw new Error(res.error || 'Login failed');
      }

      const loggedUser = res.user;

      if (expectedRole && loggedUser.role !== expectedRole) {
         throw new Error(`Akses ditolak: Akun ini tidak terdaftar sebagai ${expectedRole === 'admin' ? 'Guru/Admin' : 'Siswa'}.`);
      }

      setUser(loggedUser);
      setToken('fake-token-local');
      localStorage.setItem('APP_USER', JSON.stringify(loggedUser));

    } finally {
      setLoading(false);
    }
  };

  const logOut = async () => {
    localStorage.removeItem('APP_USER');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, token, signIn, logOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}