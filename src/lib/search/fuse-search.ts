'use client';

import Fuse from 'fuse.js';

// Default Fuse.js options
const DEFAULT_OPTIONS = {
  keys: ['nama'],
  threshold: 0.3,
  includeScore: true,
  includeMatches: true,
  minMatchCharLength: 2,
  ignoreLocation: true,
  shouldSort: true,
  findAllMatches: false,
  tokenize: false,
  matchAllOnWordQuery: false
};

/**
 * Create a Fuse instance for searching
 * @param data - The data to search
 * @param options - Fuse.js options
 * @returns A Fuse instance
 */
export function createFuse<T>(data: T[], options = {}) {
  const fuseOptions = { ...DEFAULT_OPTIONS, ...options };
  return new Fuse(data, fuseOptions);
}

/**
 * Search for items using Fuse.js
 * @param data - The data to search
 * @param query - The search query
 * @param options - Fuse.js options
 * @returns An array of search results
 */
export function searchWithFuse<T>(data: T[], query: string, options = {}) {
  if (!query.trim()) return data;
  
  const fuse = createFuse(data, options);
  const results = fuse.search(query);
  
  return results.map(result => result.item);
}

/**
 * Search for products with specific Fuse.js options
 * @param products - The products to search
 * @param query - The search query
 * @returns An array of matching products
 */
export function searchProducts<T>(products: T[], query: string) {
  const productOptions = {
    keys: [
      { name: 'nama', weight: 0.7 },
      { name: 'barcode', weight: 0.9 },
      { name: 'tags', weight: 0.5 },
      { name: 'supplier', weight: 0.3 }
    ],
    threshold: 0.3,
    includeScore: true,
    includeMatches: true,
    minMatchCharLength: 2
  };
  
  return searchWithFuse(products, query, productOptions);
}

/**
 * Search for services with specific Fuse.js options
 * @param services - The services to search
 * @param query - The search query
 * @returns An array of matching services
 */
export function searchServices<T>(services: T[], query: string) {
  const serviceOptions = {
    keys: [
      { name: 'nama', weight: 0.8 },
      { name: 'deskripsi', weight: 0.5 },
      { name: 'tags', weight: 0.3 }
    ],
    threshold: 0.3,
    includeScore: true,
    includeMatches: true,
    minMatchCharLength: 2
  };
  
  return searchWithFuse(services, query, serviceOptions);
}

/**
 * Search for customers with specific Fuse.js options
 * @param customers - The customers to search
 * @param query - The search query
 * @returns An array of matching customers
 */
export function searchCustomers<T>(customers: T[], query: string) {
  const customerOptions = {
    keys: [
      { name: 'nama', weight: 0.7 },
      { name: 'no_hp', weight: 0.5 },
      { name: 'no_kendaraan', weight: 0.6 },
      { name: 'alamat', weight: 0.3 }
    ],
    threshold: 0.3,
    includeScore: true,
    includeMatches: true,
    minMatchCharLength: 2
  };
  
  return searchWithFuse(customers, query, customerOptions);
}

/**
 * Search for transactions with specific Fuse.js options
 * @param transactions - The transactions to search
 * @param query - The search query
 * @returns An array of matching transactions
 */
export function searchTransactions<T>(transactions: T[], query: string) {
  const transactionOptions = {
    keys: [
      { name: 'nomor_transaksi', weight: 0.9 },
      { name: 'customer_nama', weight: 0.5 },
      { name: 'tanggal', weight: 0.3 }
    ],
    threshold: 0.3,
    includeScore: true,
    includeMatches: true,
    minMatchCharLength: 2
  };
  
  return searchWithFuse(transactions, query, transactionOptions);
}

/**
 * Highlight the matching text in search results
 * @param text - The text to highlight
 * @param matches - The Fuse.js matches array
 * @param className - The CSS class to apply to highlighted text
 * @returns The highlighted text as a React component
 */
export function highlightMatches(
  text: string,
  matches: readonly { value: string; indices: readonly [number, number][] }[],
  className = 'bg-yellow-200'
) {
  if (!matches || matches.length === 0) return text;
  
  // Find the match for this text
  const match = matches.find(m => m.value === text);
  if (!match) return text;
  
  // Sort indices in descending order to avoid changing positions
  const indices = [...match.indices].sort((a, b) => b[0] - a[0]);
  
  let highlightedText = text;
  
  // Apply highlighting
  for (const [start, end] of indices) {
    const before = highlightedText.substring(0, start);
    const matchText = highlightedText.substring(start, end + 1);
    const after = highlightedText.substring(end + 1);
    
    highlightedText = `${before}<span class="${className}">${matchText}</span>${after}`;
  }
  
  return highlightedText;
}

/**
 * Create a debounced search function
 * @param func - The function to debounce
 * @param delay - The delay in milliseconds
 * @returns A debounced function
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout>;
  
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func(...args), delay);
  };
}