/**
 * Customer name matching and auto-completion system
 */

export interface Customer {
  id: number;
  name: string;
  totalDeposits: number;
  transactionCount: number;
  lastTransaction: string;
  isActive: boolean;
}

export class CustomerMatcher {
  private customers: Customer[] = [];

  constructor(customers: Customer[] = []) {
    this.customers = customers;
  }

  /**
   * Update the customer list
   */
  updateCustomers(customers: Customer[]) {
    this.customers = customers;
  }

  /**
   * Add a new customer if not already exists
   */
  addCustomer(name: string): Customer {
    const existingCustomer = this.findExactMatch(name);
    if (existingCustomer) {
      return existingCustomer;
    }

    const newCustomer: Customer = {
      id: Date.now(),
      name: name.toUpperCase().trim(),
      totalDeposits: 0,
      transactionCount: 0,
      lastTransaction: new Date().toISOString().split("T")[0],
      isActive: true,
    };

    this.customers.push(newCustomer);
    return newCustomer;
  }

  /**
   * Find exact match for a customer name
   */
  findExactMatch(name: string): Customer | null {
    const cleanName = name.toUpperCase().trim();
    return (
      this.customers.find((customer) => customer.name === cleanName) || null
    );
  }

  /**
   * Find customers that match partially (first name + partial second name)
   * Example: "SANJAY SI" matches "SANJAY SINGH"
   */
  findPartialMatches(partialName: string): Customer[] {
    const cleanPartial = partialName.toUpperCase().trim();
    const words = cleanPartial.split(/\s+/);

    if (words.length === 0) return [];

    return this.customers.filter((customer) => {
      const customerWords = customer.name.split(/\s+/);

      // Single word matching
      if (words.length === 1) {
        return customerWords.some(
          (word) => word.startsWith(words[0]) && word.length >= words[0].length,
        );
      }

      // Multi-word matching
      if (words.length >= 2 && customerWords.length >= 2) {
        // First word must match exactly
        if (customerWords[0] !== words[0]) {
          return false;
        }

        // Second word can be partial (at least 2-3 characters)
        if (words[1].length >= 2) {
          return customerWords[1] && customerWords[1].startsWith(words[1]);
        }
      }

      return false;
    });
  }

  /**
   * Get the best matching customer name for a partial name
   * Returns the full customer name if found, otherwise returns the original name
   */
  expandPartialName(partialName: string): string {
    if (!partialName || partialName.trim().length === 0) {
      return partialName;
    }

    // First try exact match
    const exactMatch = this.findExactMatch(partialName);
    if (exactMatch) {
      return exactMatch.name;
    }

    // Then try partial matches
    const partialMatches = this.findPartialMatches(partialName);

    if (partialMatches.length === 1) {
      // Single match - use it
      return partialMatches[0].name;
    } else if (partialMatches.length > 1) {
      // Multiple matches - use the one with most transactions (most active customer)
      const bestMatch = partialMatches.reduce((best, current) =>
        current.transactionCount > best.transactionCount ? current : best,
      );
      return bestMatch.name;
    }

    // No matches found - return original name (but cleaned)
    return partialName.toUpperCase().trim();
  }

  /**
   * Get customer suggestions for auto-completion
   */
  getSuggestions(input: string, limit: number = 10): Customer[] {
    if (!input || input.trim().length < 2) {
      // Return most active customers if no input
      return this.customers
        .filter((c) => c.isActive)
        .sort((a, b) => b.transactionCount - a.transactionCount)
        .slice(0, limit);
    }

    const cleanInput = input.toUpperCase().trim();
    const suggestions: { customer: Customer; score: number }[] = [];

    this.customers.forEach((customer) => {
      const score = this.calculateMatchScore(cleanInput, customer.name);
      if (score > 0) {
        suggestions.push({ customer, score });
      }
    });

    return suggestions
      .sort((a, b) => b.score - a.score) // Sort by best match
      .slice(0, limit)
      .map((s) => s.customer);
  }

  /**
   * Calculate match score for auto-completion ranking
   */
  private calculateMatchScore(input: string, customerName: string): number {
    const inputWords = input.split(/\s+/);
    const nameWords = customerName.split(/\s+/);
    let score = 0;

    // Exact match gets highest score
    if (input === customerName) {
      return 1000;
    }

    // Check word-by-word matching
    inputWords.forEach((inputWord, index) => {
      if (nameWords[index]) {
        if (nameWords[index] === inputWord) {
          score += 100; // Exact word match
        } else if (nameWords[index].startsWith(inputWord)) {
          score += 50 + inputWord.length * 10; // Prefix match, longer = better
        }
      }
    });

    // Bonus for matching customer with more transactions (more likely to be correct)
    const customer = this.customers.find((c) => c.name === customerName);
    if (customer) {
      score += Math.min(customer.transactionCount * 2, 50);
    }

    return score;
  }

  /**
   * Update customer statistics when a transaction is added
   */
  updateCustomerStats(
    customerName: string,
    amount: number,
    date: string,
    isDeposit: boolean,
  ) {
    let customer = this.findExactMatch(customerName);

    if (!customer) {
      customer = this.addCustomer(customerName);
    }

    // Update statistics
    customer.transactionCount++;
    customer.lastTransaction = date;
    customer.isActive = true;

    if (isDeposit) {
      customer.totalDeposits += amount;
    }
  }

  /**
   * Get all customers sorted by activity
   */
  getAllCustomers(): Customer[] {
    return [...this.customers].sort((a, b) => {
      // Sort by activity (transaction count) then by last transaction date
      if (a.transactionCount !== b.transactionCount) {
        return b.transactionCount - a.transactionCount;
      }
      return (
        new Date(b.lastTransaction).getTime() -
        new Date(a.lastTransaction).getTime()
      );
    });
  }

  /**
   * Search customers by name
   */
  searchCustomers(query: string): Customer[] {
    if (!query || query.trim().length === 0) {
      return this.getAllCustomers();
    }

    const cleanQuery = query.toUpperCase().trim();
    return this.customers
      .filter((customer) => customer.name.includes(cleanQuery))
      .sort((a, b) => b.transactionCount - a.transactionCount);
  }
}

// Global instance for the application
export const customerMatcher = new CustomerMatcher();

/**
 * Enhanced customer name extraction that uses the matcher
 */
export function extractAndExpandCustomerName(
  transactionDescription: string,
  customers: Customer[] = [],
): string {
  // Update matcher with current customers
  customerMatcher.updateCustomers(customers);

  // First extract the raw name using existing logic
  const { extractCustomerName } = require("./customer-name-extractor");
  const extractedName = extractCustomerName(transactionDescription);

  if (!extractedName || extractedName === "Unknown Customer") {
    return extractedName;
  }

  // Then expand it using the matcher
  return customerMatcher.expandPartialName(extractedName);
}
