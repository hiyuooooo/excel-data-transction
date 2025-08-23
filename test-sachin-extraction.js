// Test the specific extraction case mentioned by the user
const testTransaction = "MPAYUPITRTR518237214561SACHIN SINGH AUBINXX 518258792141/01-07-25 20:04:26";

// Simulate the extraction logic
function testExtraction(description) {
  console.log("Testing transaction:", description);
  
  // Test the secondary MPAY pattern (numbers directly attached)
  const mpaySecondaryMatch = description.match(/MPAY(?:UPI)?(?:TR|TRTR)(\d+)([A-Z][A-Z\s]+?)(?:SBIN|PUNB|BARB|JIOPXXX|UCBA|IBKL|HDFC|ICIC|AXIS|YESB|KKBK|UBIN|CNRB|IOBA|ALLA|CBIN|CORP|IDIB|INDB|MAHB|ORBC|PSIB|RATN|SIBL|SRCB|SYNC|TMBL|VIJB|BKDN|BKID|CSBK|ESAF|FSFB|NKGS|SBLS|UTIB|KVBL|RZBX|AUBINXX|XXX)/i);
  
  if (mpaySecondaryMatch) {
    console.log("✅ Match found!");
    console.log("Transaction ID:", mpaySecondaryMatch[1]);
    console.log("Customer Name:", mpaySecondaryMatch[2].trim());
    console.log("Full match:", mpaySecondaryMatch[0]);
  } else {
    console.log("❌ No match found");
  }
}

testExtraction(testTransaction);
