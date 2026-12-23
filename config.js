// ============================================================
// OrbitRush Monetization & Creator Payout Configuration
// Replace these placeholders with your own links to receive money!
// ============================================================

window.ORBITRUSH_CONFIG = {
  gameTitle: "OrbitRush",

  // 1. OPTIONAL VIP SKINS + AD-FREE PASS (100% optional, non-gambling)
  vipPriceDisplay: "₹49",
  paymentLink: "https://rzp.io/l/your-game-vip-link", // <-- Paste your Razorpay / Gumroad URL
  ownerUpiId: "yourname@upi", // <-- Replace with your real UPI ID
  ownerName: "OrbitRush Creator",

  // License keys you can share with buyers after payment
  validVipKeys: ["ORBIT-VIP-2026", "NEON-PRO"],

  // 2. GOOGLE ADSENSE / SPONSOR BANNER (Optional)
  // Set enabled: true and insert your AdSense code in index.html once approved
  ads: {
    enabled: true,
    sponsorText: "Ad Space Available — Sponsor OrbitRush or connect Google AdSense",
    sponsorCta: "Learn More →",
    sponsorUrl: "https://adsense.google.com/",
  },
};
