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

  // Pattern 2: Enhanced MPAY/UPI patterns
  if (description.includes('MPAY') || description.includes('UPI')) {
    // Primary MPAY pattern: MPAYUPITRTR[numbers with spaces][CUSTOMER NAME][BANK_CODE]
    // Examples: "MPAYUPITRTR51828041 1 171SANJAY SINGH DUBINXX" or "MPAYUPITRTR518283186218HARISH SINGH SSBINXX"
    const mpayPrimaryMatch = description.match(/MPAY(?:UPI)?(?:TR|TRTR)([\d\s]+)([A-Z][A-Z\s]+?)(?:SBIN|PUNB|BARB|JIOPXXX|UCBA|IBKL|HDFC|ICIC|AXIS|YESB|KKBK|UBIN|CNRB|IOBA|ALLA|CBIN|CORP|IDIB|INDB|MAHB|ORBC|PSIB|RATN|SIBL|SRCB|SYNC|TMBL|VIJB|BKDN|BKID|CSBK|ESAF|FSFB|NKGS|SBLS|UTIB|KVBL|RZBX|DUBINXX|AUBINXX|[A-Z]{2,6}XX|XXX)/i);
    if (mpayPrimaryMatch) {
      const extractedName = mpayPrimaryMatch[2].trim();
      if (isValidName(extractedName)) {
        return cleanCustomerName(extractedName);
      }
    }

    // Secondary MPAY pattern: MPAYUPITRTR[numbers directly attached][CUSTOMER NAME][BANK_CODE]
    // For cases like "MPAYUPITRTR545721108548SURESH LALSBINXXX18"
    const mpaySecondaryMatch = description.match(/MPAY(?:UPI)?(?:TR|TRTR)(\d+)([A-Z][A-Z\s]+?)(?:SBIN|PUNB|BARB|JIOPXXX|UCBA|IBKL|HDFC|ICIC|AXIS|YESB|KKBK|UBIN|CNRB|IOBA|ALLA|CBIN|CORP|IDIB|INDB|MAHB|ORBC|PSIB|RATN|SIBL|SRCB|SYNC|TMBL|VIJB|BKDN|BKID|CSBK|ESAF|FSFB|NKGS|SBLS|UTIB|KVBL|RZBX|AUBINXX|XXX)/i);
    if (mpaySecondaryMatch) {
      const extractedName = mpaySecondaryMatch[2].trim();
      if (isValidName(extractedName)) {
        return cleanCustomerName(extractedName);
      }
    }

    // Fallback UPI pattern
    const upiMatch = description.match(/UPI.*?\d+\s*([A-Z][A-Z\s]{3,25}?)(?:SBIN|PUNB|BARB|JIOPXXX|UCBA|IBKL|HDFC|ICIC|AXIS|YESB|KKBK|UBIN|AUBINXX|XXX)/i);
    if (upiMatch) {
      const extractedName = upiMatch[1].trim();
      if (isValidName(extractedName)) {
        return cleanCustomerName(extractedName);
      }
    }
  }

  // Pattern 3: NEFT/RTGS patterns
  if (description.includes('NEFT') || description.includes('RTGS')) {
    const neftMatch = description.match(/(?:NEFT|RTGS).*?([A-Z][A-Z\s]{3,25})/i);
    if (neftMatch && isValidName(neftMatch[1])) {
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

  // Pattern 5: Look for names after common keywords
  const keywordPatterns = [
    /(?:from|to|by)\s+([A-Z][A-Z\s]{3,25})/i,
    /(?:dr|cr)\s+([A-Z][A-Z\s]{3,25})/i
  ];

  for (const pattern of keywordPatterns) {
    const match = description.match(pattern);
    if (match && isValidName(match[1])) {
      return cleanCustomerName(match[1]);
    }
  }

  // Pattern 6: Extract any capitalized name sequence (as last resort)
  // This should only catch genuine names, not transaction codes
  const nameMatch = description.match(/\b([A-Z][A-Z\s]{3,25}?)\b/);
  if (nameMatch && isValidName(nameMatch[1])) {
    return cleanCustomerName(nameMatch[1]);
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
  
  // Must have at least 3 characters (increased from 2)
  if (trimmedName.length < 3) return false;
  
  // Must contain at least one letter
  if (!/[A-Za-z]/.test(trimmedName)) return false;
  
  // Should not be all numbers
  if (/^\d+$/.test(trimmedName)) return false;
  
  // Reject common transaction codes and terms
  const invalidTerms = [
    'TRANSFER', 'TRANSACTION', 'PAYMENT', 'CHARGE', 'FEE', 'BALANCE',
    'DEBIT', 'CREDIT', 'WITHDRAWAL', 'DEPOSIT', 'ATM', 'CARD',
    'BANK', 'ACCOUNT', 'SERVICE', 'REVERSAL', 'REFUND',
    'UPITRTR', 'MPAYUPI', 'TRTR', 'IMPS', 'RTGS', 'NEFT',
    'UPI', 'MPAY', 'REF', 'TXN', 'SBIN', 'PUNB', 'BARB',
    'JIOPXXX', 'UCBA', 'IBKL', 'HDFC', 'ICIC', 'AXIS',
    'XXX', 'DUBINXX', 'OD', 'AC', 'CHRG'
  ];
  
  const upperName = trimmedName.toUpperCase();
  if (invalidTerms.some(term => upperName.includes(term))) {
    return false;
  }
  
  // Reject if it looks like a transaction code (all caps, contains numbers mixed with letters)
  if (/^[A-Z]{3,}$/.test(trimmedName) && trimmedName.length <= 8) {
    return false;
  }
  
  // Reject sequences that are mostly numbers with few letters
  const letterCount = (trimmedName.match(/[A-Za-z]/g) || []).length;
  const numberCount = (trimmedName.match(/\d/g) || []).length;
  if (numberCount > letterCount) {
    return false;
  }
  
  // Must have at least 2 words for a proper name (first name + last name)
  const words = trimmedName.split(/\s+/).filter(word => word.length > 0);
  if (words.length < 2) {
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
