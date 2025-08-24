/**
 * Utility function to extract customer names from transaction descriptions
 */

export function extractCustomerName(transactionDescription: string): string {
  if (!transactionDescription || typeof transactionDescription !== "string") {
    return "Unknown Customer";
  }

  const description = transactionDescription.trim();

  // Pattern 1: Simple "Transfer to NAME" or "UPI Transfer to NAME"
  const simpleTransferMatch = description.match(
    /(?:transfer|upi transfer)\s+to\s+([A-Z][A-Z\s]+)$/i,
  );
  if (simpleTransferMatch) {
    return cleanCustomerName(simpleTransferMatch[1]);
  }

  // Pattern 2: Enhanced MPAY/UPI patterns with greedy matching
  if (description.includes("MPAY") || description.includes("UPI")) {
    // Primary MPAY pattern: MPAYUPITRTR[numbers with spaces][CUSTOMER NAME][BANK_CODE]
    // Examples: "MPAYUPITRTR51828041 1 171SANJAY SINGH DUBINXX"
    const mpayPrimaryMatch = description.match(
      /MPAYUPITRTR([\d\s]+)([A-Za-z][A-Za-z\s]+?)(?:SBIN|PUNB|BARB|JIOPXXX|UCBA|IBKL|HDFC|ICIC|AXIS|YESB|KKBK|UBIN|CNRB|IOBA|ALLA|CBIN|CBINXXX|CORP|IDIB|INDB|MAHB|ORBC|PSIB|RATN|SIBL|SRCB|SYNC|TMBL|VIJB|BKDN|BKID|CSBK|ESAF|FSFB|NKGS|SBLS|UTIB|KVBL|RZBX|DUBINXX|AUBINXX|[A-Z]{2,6}XX|XXX)(?:\s|$)/i,
    );
    if (mpayPrimaryMatch) {
      const extractedName = mpayPrimaryMatch[2].trim();
      if (isValidName(extractedName)) {
        return cleanCustomerName(extractedName);
      }
    }

    // Secondary MPAY pattern: MPAYUPITRTR[numbers directly attached][CUSTOMER NAME][BANK_CODE]
    // Use greedy matching to get full names
    const mpaySecondaryMatch = description.match(
      /MPAYUPITRTR(\d+)([A-Za-z][A-Za-z\s]+?)(?:SBIN|PUNB|BARB|JIOPXXX|UCBA|IBKL|HDFC|ICIC|AXIS|YESB|KKBK|UBIN|CNRB|IOBA|ALLA|CBIN|CBINXXX|CORP|IDIB|INDB|MAHB|ORBC|PSIB|RATN|SIBL|SRCB|SYNC|TMBL|VIJB|BKDN|BKID|CSBK|ESAF|FSFB|NKGS|SBLS|UTIB|KVBL|RZBX|AUBINXX|XXX)(?:\s|$)/i,
    );
    if (mpaySecondaryMatch) {
      const extractedName = mpaySecondaryMatch[2].trim();
      if (isValidName(extractedName)) {
        return cleanCustomerName(extractedName);
      }
    }

    // Flexible MPAY pattern for cases where bank codes might be missing or unknown
    const mpayFlexibleMatch = description.match(
      /MPAYUPITRTR\d+\s*([A-Za-z][A-Za-z\s]{2,80})/i,
    );
    if (mpayFlexibleMatch) {
      const candidateName = mpayFlexibleMatch[1].trim();
      // Remove known bank codes and numbers from the end
      const cleanedName = candidateName
        .replace(
          /(?:SBIN|PUNB|BARB|JIOPXXX|UCBA|IBKL|HDFC|ICIC|AXIS|YESB|KKBK|UBIN|CNRB|IOBA|ALLA|CBIN|CBINXXX|CORP|IDIB|INDB|MAHB|ORBC|PSIB|RATN|SIBL|SRCB|SYNC|TMBL|VIJB|BKDN|BKID|CSBK|ESAF|FSFB|NKGS|SBLS|UTIB|KVBL|RZBX|DUBINXX|AUBINXX|[A-Z]{2,6}XX|XXX).*$/i,
          "",
        )
        .trim();
      if (isValidName(cleanedName)) {
        return cleanCustomerName(cleanedName);
      }
    }

    // Fallback UPI pattern
    const upiMatch = description.match(
      /UPI.*?\d+\s*([A-Za-z][A-Za-z\s]{3,80}?)(?:SBIN|PUNB|BARB|JIOPXXX|UCBA|IBKL|HDFC|ICIC|AXIS|YESB|KKBK|UBIN|CBIN|CBINXXX|AUBINXX|XXX)(?:\s|$)/i,
    );
    if (upiMatch) {
      const extractedName = upiMatch[1].trim();
      if (isValidName(extractedName)) {
        return cleanCustomerName(extractedName);
      }
    }
  }

  // Pattern 3: NEFT/RTGS patterns
  if (description.includes("NEFT") || description.includes("RTGS")) {
    const neftMatch = description.match(
      /(?:NEFT|RTGS).*?([A-Za-z][A-Za-z\s]{3,80})/i,
    );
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
    /AMAZON\s+PAY/i,
  ];

  for (const pattern of businessPatterns) {
    const match = description.match(pattern);
    if (match) {
      return cleanCustomerName(match[0]);
    }
  }

  // Pattern 5: Look for names after common keywords
  const keywordPatterns = [
    /(?:from|to|by)\s+([A-Za-z][A-Za-z\s]{3,80})/i,
    /(?:dr|cr)\s+([A-Za-z][A-Za-z\s]{3,80})/i,
  ];

  for (const pattern of keywordPatterns) {
    const match = description.match(pattern);
    if (match && isValidName(match[1])) {
      return cleanCustomerName(match[1]);
    }
  }

  // Pattern 6: Extract any name sequence (more flexible)
  // But exclude transaction codes at the beginning
  const nameMatch = description.match(
    /(?!MPAY)\b([A-Za-z][A-Za-z\s]{2,80}?)\b/,
  );
  if (nameMatch && isValidName(nameMatch[1])) {
    return cleanCustomerName(nameMatch[1]);
  }

  // If no pattern matches, return a meaningful fallback
  return extractFallbackName(description);
}

function cleanCustomerName(name: string): string {
  return name
    .trim()
    .replace(/\s+/g, " ") // Replace multiple spaces with single space
    .replace(/[^\w\s]/g, "") // Remove special characters except spaces
    .replace(/\d+.*$/, "") // Remove any trailing numbers and everything after
    .toUpperCase(); // No character limit - preserve full names
}

function isValidName(name: string): boolean {
  const trimmedName = name.trim();

  // Must have at least 2 characters (reduced from 3)
  if (trimmedName.length < 2) return false;

  // Must contain at least one letter
  if (!/[A-Za-z]/.test(trimmedName)) return false;

  // Should not be all numbers
  if (/^\d+$/.test(trimmedName)) return false;

  // Reject common transaction codes and terms
  const invalidTerms = [
    "TRANSFER",
    "TRANSACTION",
    "PAYMENT",
    "CHARGE",
    "FEE",
    "BALANCE",
    "DEBIT",
    "CREDIT",
    "WITHDRAWAL",
    "DEPOSIT",
    "ATM",
    "CARD",
    "BANK",
    "ACCOUNT",
    "SERVICE",
    "REVERSAL",
    "REFUND",
    "UPITRTR",
    "MPAYUPI",
    "MPAYUPITRT",
    "MPAYUPITRTR",
    "TRTR",
    "IMPS",
    "RTGS",
    "NEFT",
    "UPI",
    "MPAY",
    "REF",
    "TXN",
    "SBIN",
    "PUNB",
    "BARB",
    "JIOPXXX",
    "UCBA",
    "IBKL",
    "HDFC",
    "ICIC",
    "AXIS",
    "XXX",
    "DUBINXX",
    "AUBINXX",
    "CBINXXX",
    "OD",
    "AC",
    "CHRG",
  ];

  const upperName = trimmedName.toUpperCase();
  if (invalidTerms.some((term) => upperName.includes(term))) {
    return false;
  }

  // Additional check: reject if it looks like part of a transaction code
  if (
    upperName.includes("MPAY") ||
    upperName.includes("TRTR") ||
    upperName.includes("UPITRT")
  ) {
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

  // More flexible name validation - allow single names or multiple words
  const words = trimmedName.split(/\s+/).filter((word) => word.length > 0);
  if (words.length < 1) {
    return false;
  }

  // Allow single names that are at least 3 characters
  if (words.length === 1 && words[0].length < 3) {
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
  const words = description
    .split(/\s+/)
    .filter(
      (word) =>
        word.length > 2 &&
        !/^\d+$/.test(word) &&
        !["THE", "AND", "FOR", "FROM", "TO"].includes(word.toUpperCase()),
    );

  if (words.length > 0) {
    return words.slice(0, 2).join(" ").toUpperCase().substring(0, 20);
  }

  return "Unknown Customer";
}

/**
 * Extract customer names from multiple transaction descriptions
 * and return unique customer list
 */
export function extractUniqueCustomers(
  transactions: Array<{ particulars: string; depositor?: string }>,
): string[] {
  const customers = new Set<string>();

  transactions.forEach((transaction) => {
    // If depositor is already set and not generic, use it
    if (
      transaction.depositor &&
      transaction.depositor !== "Unknown Customer" &&
      transaction.depositor.trim().length > 0
    ) {
      customers.add(transaction.depositor);
    } else {
      // Extract from particulars
      const extractedName = extractCustomerName(transaction.particulars);
      if (extractedName && extractedName !== "Unknown Customer") {
        customers.add(extractedName);
      }
    }
  });

  return Array.from(customers).sort();
}

/**
 * Update transaction with extracted customer name
 */
export function updateTransactionWithCustomerName(
  transaction: any,
  customers: any[] = [],
): any {
  if (!transaction.depositor || transaction.depositor === "Unknown Customer") {
    const extractedName = extractCustomerName(transaction.particulars || "");

    // Use customer matcher to expand partial names if customers are provided
    if (customers.length > 0) {
      const { customerMatcher } = require("./customer-matcher");
      customerMatcher.updateCustomers(customers);
      transaction.depositor = customerMatcher.expandPartialName(extractedName);
    } else {
      transaction.depositor = extractedName;
    }
  }
  return transaction;
}
