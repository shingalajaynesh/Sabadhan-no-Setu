// Single source of truth for event facts shown on every screen (taken from the official poster).
export const EVENT = {
  id: "sns-2026",
  passPrefix: "SNS",
  nameGu: "સંબંધોનો સેતુ",
  nameEn: "Sambandho no Setu",
  dateISO: "2026-12-17T19:30:00+05:30",
  dateGu: "૧૭ ડીસેમ્બર, ૨૦૨૬ · ગુરુવાર",
  dateEn: "Thursday, 17 December 2026",
  timeGu: "સાંજે ૦૭:૩૦ થી ૧૦:૦૦",
  timeEn: "7:30 PM – 10:00 PM",
  venueGu: "ઇન્ડોર સ્ટેડિયમ, સુરત",
  venueEn: "Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat",
  mapsUrl: "https://maps.google.com/?q=Pandit+Dindayal+Upadhyay+Indoor+Stadium+Athwalines+Surat",
  speakerGu: "પૂજ્ય ડૉ. જ્ઞાનવત્સલ સ્વામીજી",
  speakerEn: "Pujya Dr. Gnanvatsal Swamiji",
  speakerRoleGu: "લાઇફ કોચ અને પ્રેરણાદાયી વક્તા · BAPS સ્વામિનારાયણ સંસ્થા",
  causeGu: "સંસ્કૃતિધામ માવતર ભવન, ૫૦૦ વૃદ્ધ માવતરોનો આશરો",
  taglineGu: "વડીલોના સ્નેહ, સત્કાર અને સન્માનનું ધામ - સંસ્કૃતિધામ",
  organisedByGu: "Vedant Group, યુવા સંસ્કૃતિ ચેરીટેબલ ટ્રસ્ટ અને સંસ્કૃતિધામ દ્વારા આયોજિત",
} as const;

// Organiser facts, taken only from each organiser's own website or social page (checked 4 Dec 2026).
// Keep these short; the organisers should approve the text before launch.
export const ORGANISERS = {
  sanskrutidham: {
    nameGu: "સંસ્કૃતિધામ",
    mottoGu: "સેવા એજ સંસ્કાર",
    addressGu: "બ્લોક નં. ૫૦૪, ટોરેન્ટ પાવર મેઈન ગેટ સામે, ધોરણ પારડી, કામરેજ, સુરત",
  },
  yuva: {
    nameGu: "યુવા સંસ્કૃતિ ચેરીટેબલ ટ્રસ્ટ",
    regNo: "E/9077/Surat",
    // Their own words (Facebook "About"), spelling kept as published.
    aimGu: "ટ્રસ્ટનો એક માત્ર ઉદ્દેશ રાષ્ટ્ર હીતના સામાજીક સેવાકીય કાર્યો અને લોક જાગૃતિના કાર્યો કરવાનો છે.",
    url: "https://yuvasanskruti.org",
    phone: "+91 74300 47000",
    // Vadil Vandana Yatra 32, from the trust's own YouTube channel.
    videoId: "ZhxW1Xm1MY0",
    videoTitleGu: "વડીલ વંદના યાત્રા - ૩૨",
  },
  vedant: { name: "Vedant Group", tagline: "Trust · Value · Growth", url: "https://vedant.group" },
  avadh: { name: "Avadh Elevators", tagline: "Technology with Best Service", url: "https://avadhelevators.com" },
} as const;

// About Swamiji: only what BAPS has published (baps.org news, 2025 Europe seminars). Photos: BAPS Swaminarayan Sanstha.
export const SWAMIJI = {
  photoCredit: "Photos: BAPS Swaminarayan Sanstha",
  book: "Inspired: Daily Wisdom for Holistic Living",
  bookPublisher: "Penguin Random House India",
} as const;
