import { createContext } from 'react';
import { authService } from '../services/api';

export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  avatar?: string;
  phone_number?: string | null;
  loyalty_points: number;
  loyalty_tier: string;
  total_purchases: number;
  is_staff?: boolean;
  is_superuser?: boolean;
}

export interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string, remember?: boolean) => Promise<void>;
  register: (data: Parameters<typeof authService.register>[0]) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: Parameters<typeof authService.updateProfile>[0]) => Promise<void>;
  uploadAvatar: (file: File) => Promise<void>;
  refreshUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);
