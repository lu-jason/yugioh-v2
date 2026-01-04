export interface CSVRow {
  Name: string;
  Rarity: string;
  Qty: string;
  "Card Type": string;
  Set: string;
  Location?: string;
  Notes?: string;
  "Tag 1"?: string;
  "Tag 2"?: string;
  Price: string;
}

/**
 * Parse CSV text into an array of objects
 */
export function parseCSV(csvText: string): CSVRow[] {
  const lines = csvText.split('\n').filter(line => line.trim() !== '');
  if (lines.length === 0) return [];

  // Parse header - clean up any newlines or extra whitespace
  const headerLine = lines[0].replace(/\r/g, '').trim();
  const headers = parseCSVLine(headerLine).map(h => h.trim());
  
  // Find column indices (case-insensitive, handle variations)
  const nameIndex = headers.findIndex(h => h.toLowerCase().replace(/\s+/g, ' ').includes('name'));
  const rarityIndex = headers.findIndex(h => h.toLowerCase().replace(/\s+/g, ' ').includes('rarity'));
  const qtyIndex = headers.findIndex(h => {
    const lower = h.toLowerCase().replace(/\s+/g, ' ');
    return lower.includes('qty') || lower.includes('quantity');
  });
  const cardTypeIndex = headers.findIndex(h => {
    const lower = h.toLowerCase().replace(/\s+/g, ' ');
    return lower.includes('card type') || lower.includes('cardtype');
  });
  const setIndex = headers.findIndex(h => h.toLowerCase().replace(/\s+/g, ' ').includes('set') && !h.toLowerCase().includes('set code'));
  const locationIndex = headers.findIndex(h => h.toLowerCase().replace(/\s+/g, ' ').includes('location'));
  const notesIndex = headers.findIndex(h => h.toLowerCase().replace(/\s+/g, ' ').includes('notes'));
  const tag1Index = headers.findIndex(h => {
    const lower = h.toLowerCase().replace(/\s+/g, ' ');
    return lower.includes('tag 1') || lower.includes('tag1');
  });
  const tag2Index = headers.findIndex(h => {
    const lower = h.toLowerCase().replace(/\s+/g, ' ');
    return lower.includes('tag 2') || lower.includes('tag2');
  });
  const priceIndex = headers.findIndex(h => h.toLowerCase().replace(/\s+/g, ' ').includes('price'));

  const rows: CSVRow[] = [];

  // Parse data rows
  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    
    // Skip empty rows
    if (values.every(v => !v || v.trim() === '')) continue;

    const row: CSVRow = {
      Name: nameIndex >= 0 ? (values[nameIndex] || '').trim() : '',
      Rarity: rarityIndex >= 0 ? (values[rarityIndex] || '').trim() : '',
      Qty: qtyIndex >= 0 ? (values[qtyIndex] || '').trim() : '1',
      "Card Type": cardTypeIndex >= 0 ? (values[cardTypeIndex] || '').trim() : '',
      Set: setIndex >= 0 ? (values[setIndex] || '').trim() : '',
      Location: locationIndex >= 0 ? (values[locationIndex] || '').trim() : undefined,
      Notes: notesIndex >= 0 ? (values[notesIndex] || '').trim() : undefined,
      "Tag 1": tag1Index >= 0 ? (values[tag1Index] || '').trim() : undefined,
      "Tag 2": tag2Index >= 0 ? (values[tag2Index] || '').trim() : undefined,
      Price: priceIndex >= 0 ? (values[priceIndex] || '').trim() : '0',
    };

    // Only add rows with at least a name
    if (row.Name) {
      rows.push(row);
    }
  }

  return rows;
}

/**
 * Parse a single CSV line, handling quoted fields
 */
function parseCSVLine(line: string): string[] {
  const values: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        // Escaped quote
        current += '"';
        i++; // Skip next quote
      } else {
        // Toggle quote state
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      // End of field
      values.push(current);
      current = '';
    } else {
      current += char;
    }
  }

  // Add last field
  values.push(current);

  return values;
}

/**
 * Generate a simple hash ID from card name, set, and rarity
 * This is used when we can't find the card ID from the API
 */
export function generateCardId(cardName: string, setName: string, rarity: string): number {
  const str = `${cardName}|${setName}|${rarity}`;
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  // Ensure positive number and use a large range to avoid collisions
  return Math.abs(hash) + 1000000000;
}

