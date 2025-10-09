/**
 * Generate tags from product name
 * @param productName The product name to generate tags from
 * @param existingTags Optional existing tags to merge with generated tags
 * @returns Array of tags
 */
export function generateTagsFromProductName(productName: string, existingTags: string[] = []): string[] {
  if (!productName || productName.trim() === '') {
    return existingTags.filter(tag => tag && tag.trim() !== '');
  }

  // Get existing tags that are not empty
  const manualTags = existingTags
    .filter(tag => tag && tag.trim() !== '')
    .map(tag => tag.trim());

  // If manual tags are provided, respect them but ensure no duplicates
  if (manualTags.length > 0) {
    const seenManual = new Set<string>();
    const dedupedManual: string[] = [];

    manualTags.forEach(tag => {
      const key = tag.toLowerCase();
      if (!seenManual.has(key)) {
        seenManual.add(key);
        dedupedManual.push(tag);
      }
    });

    return dedupedManual.slice(0, 10);
  }

  // Generate automatic tags
  const tags: string[] = [];
  const seen = new Set<string>();

  // Match words (letters) or numbers in the order they appear
  const matches = productName.match(/[A-Za-z]+|\d+/g) ?? [];

  matches.forEach(match => {
    const trimmed = match.trim();
    if (!trimmed) return;

    const key = trimmed.toLowerCase();
    if (seen.has(key)) return;

    seen.add(key);

    // Use lowercase for alphabetic tags, keep numbers as-is
    const tag = /^[A-Za-z]+$/.test(trimmed) ? key : trimmed;
    tags.push(tag);
  });

  return tags.slice(0, 10);
}

/**
 * Extract all unique tags from a list of products
 * @param products List of products
 * @returns Array of unique tags sorted alphabetically
 */
export function extractAllTags(products: any[]): string[] {
  const allTags = new Set<string>();
  
  products.forEach(product => {
    if (product.tags && Array.isArray(product.tags)) {
      product.tags.forEach((tag: string) => {
        if (tag && tag.trim() !== '') {
          allTags.add(tag.trim());
        }
      });
    }
  });
  
  return Array.from(allTags).sort();
}

/**
 * Filter products by selected tags
 * @param products List of products to filter
 * @param selectedTags Array of selected tags
 * @returns Filtered list of products
 */
export function filterProductsByTags(products: any[], selectedTags: string[]): any[] {
  if (!selectedTags || selectedTags.length === 0) {
    return products;
  }
  
  return products.filter(product => {
    if (!product.tags || !Array.isArray(product.tags)) {
      return false;
    }
    
    // Check if product has any of the selected tags
    return selectedTags.some(selectedTag => 
      product.tags.some((productTag: string) => 
        productTag.toLowerCase() === selectedTag.toLowerCase()
      )
    );
  });
}
