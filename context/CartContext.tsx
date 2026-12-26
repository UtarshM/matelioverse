'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { Product, CartItem } from '@/types';
import { WEB_FREE_DELIVERY_FROM, unitPrice as priceFor, webDeliveryFee } from '@/lib/pricing';

interface CartContextType {
  items: CartItem[];
  cartCount: number;
  subtotal: number;
  savings: number;
  deliveryFee: number;
  totalAmount: number;
  freeDeliveryThreshold: number;
  amountNeededForFreeDelivery: number;
  isCartOpen: boolean;
  isCheckoutOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  setIsCheckoutOpen: (open: boolean) => void;
  addToCart: (product: Product, quantity?: number) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  getItemQuantity: (productId: string) => number;
}

/** The order API lowers a larger quantity to this. */
const MAX_QUANTITY = 10000;

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  // Load from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('matelio_cart');
      if (saved) {
        const cart: CartItem[] = JSON.parse(saved);
        setItems(cart);
        if (cart.length) {
          // Prices may have changed since the cart was saved
          fetch(`/api/products?ids=${encodeURIComponent(cart.map((i) => i.product.id).join(','))}`)
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
              const today = new Map<string, Product>((data?.products || []).map((p: Product) => [p.id, p]));
              setItems((now) =>
                now.map((i) => {
                  const product = today.get(i.product.id);
                  return product ? { ...i, product, unitPrice: priceFor(product, i.quantity) } : i;
                })
              );
            })
            .catch(() => {}); // offline: the order is still priced by the server
        }
      }
    } catch {
      // ignore
    }
  }, []);

  // Save to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('matelio_cart', JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items]);

  const addToCart = (product: Product, quantity: number = 1) => {
    setItems((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      const newQty = Math.min((existing?.quantity || 0) + quantity, MAX_QUANTITY);
      const unitPrice = priceFor(product, newQty);

      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: newQty, unitPrice }
            : item
        );
      }
      return [...prev, { product, quantity: newQty, unitPrice }];
    });
  };

  const updateQuantity = (productId: string, wanted: number) => {
    const quantity = Math.min(wanted, MAX_QUANTITY);
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setItems((prev) =>
      prev.map((item) => {
        if (item.product.id === productId) {
          const unitPrice = priceFor(item.product, quantity);
          return { ...item, quantity, unitPrice };
        }
        return item;
      })
    );
  };

  const removeFromCart = (productId: string) => {
    setItems((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const clearCart = () => {
    setItems([]);
  };

  const getItemQuantity = (productId: string): number => {
    const item = items.find((i) => i.product.id === productId);
    return item ? item.quantity : 0;
  };

  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);

  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  const totalMrp = items.reduce(
    (sum, item) => sum + item.product.mrp * item.quantity,
    0
  );

  const savings = Math.max(0, totalMrp - subtotal);
  const deliveryFee = webDeliveryFee(subtotal);
  const totalAmount = subtotal + deliveryFee;
  const amountNeededForFreeDelivery = Math.max(0, WEB_FREE_DELIVERY_FROM - subtotal);

  return (
    <CartContext.Provider
      value={{
        items,
        cartCount,
        subtotal,
        savings,
        deliveryFee,
        totalAmount,
        freeDeliveryThreshold: WEB_FREE_DELIVERY_FROM,
        amountNeededForFreeDelivery,
        isCartOpen,
        isCheckoutOpen,
        setIsCartOpen,
        setIsCheckoutOpen,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        getItemQuantity,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
