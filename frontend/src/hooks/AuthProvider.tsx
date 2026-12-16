import { useState, useEffect, ReactNode } from 'react';
import { authService, tokenStorage } from '../services/api';
import { useNavigate } from 'react-router-dom';
import { AuthContext, User } from './authContext';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    loadUser();
  }, []);

  const loadUser = async () => {
    try {
      const token = tokenStorage.get('access_token');
      if (token) {
        const data = await authService.getProfile();
        setUser(data);
      }
    } catch (error) {
      console.error('Erreur lors du chargement de l\'utilisateur:', error);
      tokenStorage.remove('access_token');
      tokenStorage.remove('refresh_token');
    } finally {
      setLoading(false);
    }
  };

  const login = async (email: string, password: string, remember?: boolean) => {
    const data = await authService.login(email, password, remember);
    setUser(data.user);
    if (data.user.is_staff || data.user.is_superuser) {
      navigate('/admin');
    } else {
      navigate('/espace-utilisateur');
    }
  };

  const register = async (data: Parameters<typeof authService.register>[0]) => {
    await authService.register(data);
  };

  const logout = async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
      navigate('/');
    }
  };

  const updateProfile = async (data: Parameters<typeof authService.updateProfile>[0]) => {
    const response = await authService.updateProfile(data);
    setUser(response.user);
  };

  const uploadAvatar = async (file: File) => {
    const response = await authService.uploadAvatar(file);
    setUser(response.user);
  };

  const refreshUser = async () => {
    await loadUser();
  };

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    updateProfile,
    uploadAvatar,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
