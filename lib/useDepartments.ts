import { useEffect, useState } from 'react';

export interface Department {
  slug: string;
  name: string;
  count: number;
  image: string;
  brands: string[];
  subcategories: { name: string; count: number; image: string }[];
}

/** The shopping categories, the same ones as in the mobile app. Empty until they are loaded. */
export function useDepartments(): Department[] {
  const [departments, setDepartments] = useState<Department[]>([]);
  useEffect(() => {
    let current = true;
    fetch('/api/categories?view=departments')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => current && setDepartments(d?.categories || []))
      .catch((err) => console.error('Could not load categories:', err));
    return () => {
      current = false;
    };
  }, []);
  return departments;
}
