"use client";

import { useEffect, useSyncExternalStore } from "react";

import type { PdvCustomer } from "../components/search-customers";

const STORAGE_KEY = "admin-pdv-selected-customer";
const STORAGE_EVENT = "admin-pdv-customer-change";

const subscribe = (callback: () => void) => {
  window.addEventListener(STORAGE_EVENT, callback);
  return () => window.removeEventListener(STORAGE_EVENT, callback);
};

const getSnapshot = () => sessionStorage.getItem(STORAGE_KEY);
const getServerSnapshot = () => null;

export const usePdvCustomerSelection = (
  customers: PdvCustomer[],
  selectedCustomerId?: string,
) => {
  const storedCustomerId = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const selectedCustomer = customers.find(
    (customer) => customer.id === (storedCustomerId ?? selectedCustomerId),
  ) ?? null;

  useEffect(() => {
    if (storedCustomerId || !selectedCustomerId) return;

    sessionStorage.setItem(STORAGE_KEY, selectedCustomerId);
    window.dispatchEvent(new Event(STORAGE_EVENT));
  }, [selectedCustomerId, storedCustomerId]);

  const setSelectedCustomer = (customer: PdvCustomer | null) => {
    if (customer) {
      sessionStorage.setItem(STORAGE_KEY, customer.id);
    } else {
      sessionStorage.removeItem(STORAGE_KEY);
    }
    window.dispatchEvent(new Event(STORAGE_EVENT));
  };

  return [selectedCustomer, setSelectedCustomer] as const;
};