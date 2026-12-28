import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useAuth } from '@/contexts/auth-context';
import {
  addCartItem,
  CART_MAX_QUANTITY,
  fetchCart,
  removeCartItem,
  updateCartItem,
  type AddCartItemInput,
  type CartItem,
} from '@/data/cart';

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  /** Melempar error bila gagal supaya layar pemanggil bisa menampilkannya. */
  addItem: (input: AddCartItemInput) => Promise<void>;
  setQuantity: (id: number, quantity: number) => void;
  removeItems: (ids: number[]) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : 'Gagal memperbarui keranjang.';
}

/** Keranjang milik akun yang sedang masuk; server sumber kebenarannya. */
export function CartProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [items, setItems] = useState<CartItem[]>([]);
  const [ownerId, setOwnerId] = useState<number | null>(userId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeUser = useRef<number | null>(userId);
  const latestRequest = useRef(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  // Ganti akun / keluar: isi keranjang lama tidak boleh sempat terlihat.
  if (ownerId !== userId) {
    setOwnerId(userId);
    setItems([]);
    setError(null);
    setLoading(false);
  }

  /**
   * Request dijalankan berurutan supaya ketukan +/- yang cepat tidak saling
   * mendahului di server, dan hanya respons terakhir yang dipakai.
   */
  const run = useCallback((request: () => Promise<CartItem[]>): Promise<void> => {
    const owner = activeUser.current;
    if (owner === null) return Promise.resolve();

    const requestId = ++latestRequest.current;

    const task = queue.current.then(async () => {
      if (activeUser.current !== owner) return;
      const next = await request();
      if (activeUser.current === owner && latestRequest.current === requestId) {
        setItems(next);
        setError(null);
      }
    });
    queue.current = task.catch(() => undefined);
    return task;
  }, []);

  const refresh = useCallback(async (): Promise<void> => {
    const owner = activeUser.current;
    if (owner === null) return;

    setLoading(true);
    try {
      await run(fetchCart);
    } catch (cause) {
      if (activeUser.current === owner) setError(messageOf(cause));
    } finally {
      if (activeUser.current === owner) setLoading(false);
    }
  }, [run]);

  /** Perubahan optimistis yang gagal dikembalikan ke isi keranjang di server. */
  const mutate = useCallback(
    async (request: () => Promise<CartItem[]>): Promise<void> => {
      const owner = activeUser.current;
      try {
        await run(request);
      } catch (cause) {
        await refresh();
        if (activeUser.current === owner) setError(messageOf(cause));
      }
    },
    [refresh, run]
  );

  useEffect(() => {
    activeUser.current = userId;
    if (userId === null) return;
    run(fetchCart).catch((cause: unknown) => {
      if (activeUser.current === userId) setError(messageOf(cause));
    });
  }, [userId, run]);

  const addItem = useCallback(
    (input: AddCartItemInput): Promise<void> => {
      // Sesi bisa berakhir sebelum ketukan diproses; tanpa ini `run` selesai
      // diam-diam dan layar mengira produk sudah masuk keranjang.
      if (activeUser.current === null) {
        return Promise.reject(new Error('Silakan masuk dulu untuk menambah ke keranjang.'));
      }
      return run(() => addCartItem(input));
    },
    [run]
  );

  const setQuantity = useCallback(
    (id: number, quantity: number): void => {
      const next = Math.min(CART_MAX_QUANTITY, Math.max(1, quantity));
      setItems((current) =>
        current.map((item) => (item.id === id ? { ...item, quantity: next } : item))
      );
      void mutate(() => updateCartItem(id, next));
    },
    [mutate]
  );

  const removeItems = useCallback(
    (ids: number[]): void => {
      if (ids.length === 0) return;
      setItems((current) => current.filter((item) => !ids.includes(item.id)));
      void mutate(async () => {
        let next: CartItem[] = [];
        for (const id of ids) next = await removeCartItem(id);
        return next;
      });
    },
    [mutate]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
      subtotal: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
      loading,
      error,
      refresh,
      addItem,
      setQuantity,
      removeItems,
    }),
    [items, loading, error, refresh, addItem, setQuantity, removeItems]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside CartProvider');
  return context;
}
