/* ─────────────────────────────────────────────────────────────────────────
   DALVI FURNITURES — BUSINESS DETAILS
   This is the only file you need to edit to change contact information.
   Every page reads from it. Nothing else needs touching.

   A field left as null is HIDDEN across the whole site rather than shown
   as a placeholder — so the site never displays a number that doesn't work.
   ───────────────────────────────────────────────────────────────────────── */
window.SITE = {
  name: 'Dalvi Furnitures & Interiors',
  tagline: 'Office furniture, interiors and wooden flooring in Bengaluru',

  /* Phone — international format, digits and + only. e.g. '+919845012345' */
  phone: null,
  /* Shown to humans. e.g. '+91 98450 12345' */
  phoneDisplay: null,

  /* WhatsApp — country code + number, digits only, NO plus sign.
     e.g. '919845012345'  (91 = India) */
  whatsapp: null,

  email: null,

  address: {
    line1: 'No. 109, 1st Floor, Moto Chambers',
    line2: 'Behind Chandrika Hotel, Millers Road',
    city: 'Bengaluru',
    state: 'Karnataka',
    pin: '560051',
    country: 'IN',
    /* Paste the Google Maps share link for the showroom */
    mapUrl: null,
    /* From Google Maps: right-click the exact spot → the first item is "lat, lng" */
    lat: null,
    lng: null,
  },

  hours: [
    { days: 'Monday – Saturday', open: '10:00', close: '17:30' },
    { days: 'Sunday',            open: null,    close: null   },
  ],

  director: 'Shiva Narayana Dalvi',
  foundedYear: 2006,

  /* Optional — leave null to hide the icon */
  social: { instagram: null, facebook: null, linkedin: null, justdial: null },

  /* Canonical origin once deployed, e.g. 'https://dalvifurnitures.com'.
     Used for og: tags, canonical links and sitemap. */
  origin: null,
};
