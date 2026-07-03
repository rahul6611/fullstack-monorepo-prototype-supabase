const CUSTOM_LINE_TYPES_KEY = 'customLineTypes';

export function getCustomLineTypes(): string[] {
  try {
    const stored = localStorage.getItem(CUSTOM_LINE_TYPES_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (error) {
    console.error('Error reading custom line types:', error);
  }
  return [];
}

export function saveCustomLineType(lineType: string): void {
  if (!lineType || lineType.trim() === '') return;
  
  const trimmed = lineType.trim();
  const customTypes = getCustomLineTypes();
  
  if (customTypes.includes(trimmed)) return;
  
  const standardTypes = ['Sthayi', 'Manjha', 'Partial Sthayi', 'Short Taan 1', 'Short Taan 2', 'Short Taan 3', 'Antara Line 1', 'Antara Line 2', 'Long Taan', 'Jhala'];
  if (standardTypes.includes(trimmed)) return;
  
  customTypes.push(trimmed);
  try {
    localStorage.setItem(CUSTOM_LINE_TYPES_KEY, JSON.stringify(customTypes));
  } catch (error) {
    console.error('Error saving custom line type:', error);
  }
}

export function getAllLineTypeOptions(): string[] {
  const standardTypes = ['Sthayi', 'Manjha', 'Partial Sthayi', 'Short Taan 1', 'Short Taan 2', 'Short Taan 3', 'Antara Line 1', 'Antara Line 2', 'Long Taan', 'Jhala'];
  const customTypes = getCustomLineTypes();
  return [...standardTypes, ...customTypes];
}

