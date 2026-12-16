import { useState, ReactNode, useEffect, useCallback } from 'react';
import { useAuth } from './useAuth';
import { CartContext, CartItem } from './cartContext';

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const storageKey = user ? `cart_${user.id}` : 'cart_guest';
  const [items, setItems] = useState<CartItem[]>([]);
  const [cartKey, setCartKey] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      setItems(saved ? JSON.parse(saved) : []);
    } catch {
      setItems([]);
    }
    setCartKey(storageKey);
  }, [storageKey]);

  useEffect(() => {
    if (cartKey !== storageKey) return;
    localStorage.setItem(storageKey, JSON.stringify(items));
  }, [storageKey, cartKey, items]);

  const addItem = useCallback((item: CartItem) => {
    setItems(prev => {
      const existing = prev.find(i => i.productId === item.productId);
      if (existing) {
        return prev.map(i => i.productId === item.productId ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, item];
    });
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems(prev => prev.filter(i => i.productId !== productId));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalPrice = items.reduce((sum, i) => sum + Number(i.price) * i.quantity, 0);

  return (
    <CartContext.Provider value={{ items, addItem, removeItem, clearCart, totalItems, totalPrice }}>
      {children}
    </CartContext.Provider>
  );
}
