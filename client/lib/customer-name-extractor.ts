/**
 * Utility function to extract customer names from transaction descriptions
 */

export function extractCustomerName(transactionDescription: string): string {
  if (!transactionDescription || typeof transactionDescription !== 'string') {
    return 'Unknown Customer';
  }

  const description = transactionDescription.trim();
  
  // Pattern 1: Simple "Transfer to NAME" or "UPI Transfer to NAME"
  const simpleTransferMatch = description.match(/(?:transfer|upi transfer)\s+to\s+([A-Z][A-Z\s]+)$/i);
  if (simpleTransferMatch) {
    return cleanCustomerName(simpleTransferMatch[1]);
  }

  // Pattern 2: MPAY/UPI patterns like "MPAYUPITRTR545721108548SURESH LALSBINXXX18"
  if (description.includes('MPAY') || description.includes('UPI')) {
    // Look for name patterns within MPAY strings
    const mpayMatch = description.match(/MPAY(?:UPI)?TR[TR]*\d+([A-Z][A-Z\s]+?)(?:SBIN|PUNB|BARB|JIOPXXX|UCBA|IBKL|HDFC|ICIC|AXIS|XXX)/i);
    if (mpayMatch) {
      return cleanCustomerName(mpayMatch[1]);
    }

    // Alternative MPAY pattern
    const mpayMatch2 = description.match(/MPAY.*?([A-Z][A-Z\s]{2,25}?)(?:[A-Z]{3,4}XXX|\d|$)/i);
    if (mpayMatch2) {
      return cleanCustomerName(mpayMatch2[1]);
    }

    // UPI pattern with name
    const upiMatch = description.match(/UPI.*?([A-Z][A-Z\s]{2,25}?)(?:SBIN|PUNB|BARB|JIOPXXX|UCBA|IBKL|HDFC|ICIC|AXIS|XXX)/i);
    if (upiMatch) {
      return cleanCustomerName(upiMatch[1]);
    }
  }

  // Pattern 3: NEFT/RTGS patterns
  if (description.includes('NEFT') || description.includes('RTGS')) {
    const neftMatch = description.match(/(?:NEFT|RTGS).*?([A-Z][A-Z\s]{2,25})/i);
    if (neftMatch) {
      return cleanCustomerName(neftMatch[1]);
    }
  }

  // Pattern 4: Business names or organizations
  const businessPatterns = [
    /MBS\s+MPAY/i,
    /PAYTM/i,
    /PHONEPE/i,
    /GOOGLE\s+PAY/i,
    /AMAZON\s+PAY/i
  ];

  for (const pattern of businessPatterns) {
    const match = description.match(pattern);
    if (match) {
      return cleanCustomerName(match[0]);
    }
  }

  // Pattern 5: Extract any capitalized name sequence (2-4 words)
  const nameMatch = description.match(/\b([A-Z][A-Z\s]{2,25}?)\b(?=\s|$)/);
  if (nameMatch && isValidName(nameMatch[1])) {
    return cleanCustomerName(nameMatch[1]);
  }

  // Pattern 6: Look for names after common keywords
  const keywordPatterns = [
    /(?:from|to|by)\s+([A-Z][A-Z\s]{2,25})/i,
    /(?:dr|cr)\s+([A-Z][A-Z\s]{2,25})/i
  ];

  for (const pattern of keywordPatterns) {
    const match = description.match(pattern);
    if (match && isValidName(match[1])) {
      return cleanCustomerName(match[1]);
    }
  }

  // If no pattern matches, return a meaningful fallback
  return extractFallbackName(description);
}

function cleanCustomerName(name: string): string {
  return name
    .trim()
    .replace(/\s+/g, ' ') // Replace multiple spaces with single space
    .replace(/[^\w\s]/g, '') // Remove special characters except spaces
    .toUpperCase()
    .substring(0, 30); // Limit to 30 characters
}

function isValidName(name: string): boolean {
  const trimmedName = name.trim();
  
  // Must have at least 2 characters
  if (trimmedName.length < 2) return false;
  
  // Must contain at least one letter
  if (!/[A-Za-z]/.test(trimmedName)) return false;
  
  // Should not be all numbers
  if (/^\d+$/.test(trimmedName)) return false;
  
  // Should not contain only common transaction terms
  const invalidTerms = [
    'TRANSFER', 'TRANSACTION', 'PAYMENT', 'CHARGE', 'FEE', 'BALANCE',
    'DEBIT', 'CREDIT', 'WITHDRAWAL', 'DEPOSIT', 'ATM', 'CARD',
    'BANK', 'ACCOUNT', 'SERVICE', 'REVERSAL', 'REFUND'
  ];
  
  if (invalidTerms.some(term => trimmedName.toUpperCase().includes(term))) {
    return false;
  }
  
  return true;
}

function extractFallbackName(description: string): string {
  // Try to extract any meaningful identifier from the description
  
  // Look for account numbers or reference numbers as last resort
  const refMatch = description.match(/REF[:\s]*([A-Z0-9]+)/i);
  if (refMatch) {
    return `REF ${refMatch[1].substring(0, 10)}`;
  }
  
  // Look for any alphanumeric identifier
  const idMatch = description.match(/([A-Z0-9]{6,15})/);
  if (idMatch) {
    return `ID ${idMatch[1].substring(0, 10)}`;
  }
  
  // Use first few words if they seem meaningful
  const words = description.split(/\s+/).filter(word => 
    word.length > 2 && 
    !/^\d+$/.test(word) && 
    !['THE', 'AND', 'FOR', 'FROM', 'TO'].includes(word.toUpperCase())
  );
  
  if (words.length > 0) {
    return words.slice(0, 2).join(' ').toUpperCase().substring(0, 20);
  }
  
  return 'Unknown Customer';
}

/**
 * Extract customer names from multiple transaction descriptions
 * and return unique customer list
 */
export function extractUniqueCustomers(transactions: Array<{particulars: string, depositor?: string}>): string[] {
  const customers = new Set<string>();
  
  transactions.forEach(transaction => {
    // If depositor is already set and not generic, use it
    if (transaction.depositor && 
        transaction.depositor !== 'Unknown Customer' && 
        transaction.depositor.trim().length > 0) {
      customers.add(transaction.depositor);
    } else {
      // Extract from particulars
      const extractedName = extractCustomerName(transaction.particulars);
      if (extractedName && extractedName !== 'Unknown Customer') {
        customers.add(extractedName);
      }
    }
  });
  
  return Array.from(customers).sort();
}

/**
 * Update transaction with extracted customer name
 */
export function updateTransactionWithCustomerName(transaction: any): any {
  if (!transaction.depositor || transaction.depositor === 'Unknown Customer') {
    transaction.depositor = extractCustomerName(transaction.particulars || '');
  }
  return transaction;
}
