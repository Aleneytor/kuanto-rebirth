/**
 * Datos de pago del usuario (Pago Móvil / cuentas bancarias).
 * Se guardan SOLO en el dispositivo (AsyncStorage, clave '@payment_methods'),
 * igual que en la web.
 */
import { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/rates';

const PaymentContext = createContext(null);
const KEY = STORAGE_KEYS.paymentMethods;

export function PaymentProvider({ children }) {
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [loading, setLoading] = useState(true);

  const refreshPaymentMethods = async () => {
    try {
      const saved = await AsyncStorage.getItem(KEY);
      if (saved) setPaymentMethods(JSON.parse(saved));
    } catch (e) {
      console.error('Error loading payment methods:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((saved) => {
        if (saved) setPaymentMethods(JSON.parse(saved));
      })
      .catch((e) => console.error('Error loading payment methods:', e))
      .finally(() => setLoading(false));
  }, []);

  const persist = async (list) => {
    await AsyncStorage.setItem(KEY, JSON.stringify(list));
    setPaymentMethods(list);
  };

  const savePaymentMethod = async (method) => {
    const now = new Date().toISOString();
    const created = { ...method, id: Date.now().toString(), createdAt: now, updatedAt: now };
    await persist([...paymentMethods, created]);
    return created;
  };

  const updatePaymentMethod = async (id, changes) => {
    await persist(
      paymentMethods.map((m) => (m.id === id ? { ...m, ...changes, updatedAt: new Date().toISOString() } : m))
    );
  };

  const deletePaymentMethod = async (id) => {
    await persist(paymentMethods.filter((m) => m.id !== id));
  };

  return (
    <PaymentContext.Provider
      value={{
        paymentMethods,
        loading,
        savePaymentMethod,
        updatePaymentMethod,
        deletePaymentMethod,
        refreshPaymentMethods,
      }}
    >
      {children}
    </PaymentContext.Provider>
  );
}

export function usePayment() {
  const ctx = useContext(PaymentContext);
  if (!ctx) throw new Error('usePayment must be used within a PaymentProvider');
  return ctx;
}
