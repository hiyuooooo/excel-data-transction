// Quick test script to verify the customer name extraction
import { extractCustomerName } from './client/lib/customer-name-extractor.ts';

// Test the problematic transaction
const testTransactions = [
  "MPAYUPITRTR51828041 1 171SANJAY SINGH DUBINXX 518253855034/01-07-25 16:28:28",
  "MPAYUPITRTR545721108548SURESH LALSBINXXX18",
  "UPI Transfer to GOVIND RAM",
  "Transfer - MBS MPAY Transaction"
];

console.log("Testing customer name extraction:");
testTransactions.forEach((transaction, index) => {
  const extractedName = extractCustomerName(transaction);
  console.log(`${index + 1}. "${transaction.substring(0, 50)}..."`);
  console.log(`   -> Extracted: "${extractedName}"`);
  console.log('');
});
