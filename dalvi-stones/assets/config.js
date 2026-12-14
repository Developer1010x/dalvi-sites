/* ─────────────────────────────────────────────────────────────────────────
   DALVI STONES — BUSINESS DETAILS
   This is the only file you need to edit to change contact information.
   Every page reads from it. Nothing else needs touching.

   A field left as null is HIDDEN across the whole site rather than shown
   as a placeholder — so the site never displays a number that doesn't work.
   ───────────────────────────────────────────────────────────────────────── */
window.SITE = {
  name: 'Dalvi Stones',
  tagline: 'Natural stone blocks, direct from Indian quarries',

  /* Phone — international format, digits and + only. e.g. '+919829012345' */
  phone: null,
  phoneDisplay: null,

  /* WhatsApp — country code + number, digits only, NO plus sign. */
  whatsapp: null,

  email: null,

  address: {
    line1: null,
    line2: null,
    city: null,
    state: 'Rajasthan',
    pin: null,
    country: 'IN',
    mapUrl: null,
    lat: null,
    lng: null,
  },

  hours: [
    { days: 'Monday – Saturday', open: '09:30', close: '18:30' },
    { days: 'Sunday',            open: null,    close: null   },
  ],

  foundedYear: null,

  /* Export / trade credentials — strong trust signals for overseas buyers.
     Leave null until verified; the site hides what it cannot prove. */
  credentials: {
    gstin: null,
    iecCode: null,        /* Importer-Exporter Code (DGFT) */
    udyamNumber: null,    /* Udyam / MSME registration */
    iso9001: false,       /* set true ONLY when genuinely certified */
    iso9001Certificate: null,
  },

  social: { instagram: null, facebook: null, linkedin: null, indiamart: null },

  origin: null,
};
