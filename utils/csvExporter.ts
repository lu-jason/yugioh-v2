import { CardsState } from "@/features/cards/cardSlice";

/**
 * Export cards to CSV format
 */
export function exportToCSV(cards: CardsState[]): string {
  // CSV header
  const headers = ['Name', 'Rarity', 'Qty', 'Card Type', 'Set', 'Location', 'Notes', 'Tag 1', 'Tag 2', 'Price'];
  
  // Convert cards to CSV rows
  const rows = cards.map(card => {
    const cardType = card.cardType ? card.cardType.join(', ') : '';
    const name = escapeCSVField(card.cardName);
    const rarity = escapeCSVField(card.rarity);
    const qty = card.quantity.toString();
    const cardTypeField = escapeCSVField(cardType);
    const setName = escapeCSVField(card.setName);
    const location = ''; // Not stored in CardsState
    const notes = ''; // Not stored in CardsState
    const tag1 = ''; // Not stored in CardsState
    const tag2 = ''; // Not stored in CardsState
    const price = card.price.toString();
    
    return [name, rarity, qty, cardTypeField, setName, location, notes, tag1, tag2, price].join(',');
  });
  
  return [headers.join(','), ...rows].join('\n');
}

/**
 * Escape CSV field (handle commas, quotes, newlines)
 */
function escapeCSVField(field: string): string {
  if (field.includes(',') || field.includes('"') || field.includes('\n')) {
    return `"${field.replace(/"/g, '""')}"`;
  }
  return field;
}

/**
 * Export cards to JSON format
 */
export function exportToJSON(cards: CardsState[]): string {
  return JSON.stringify(cards, null, 2);
}

/**
 * Download file in browser
 */
export function downloadFile(content: string, filename: string, mimeType: string) {
  if (typeof window === 'undefined') {
    return; // Not in browser
  }
  
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}


