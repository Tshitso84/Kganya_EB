export const SOUTH_AFRICAN_LANGUAGES = [
  'Afrikaans',
  'English',
  'isiNdebele',
  'isiXhosa',
  'isiZulu',
  'Sepedi',
  'Sesotho',
  'Setswana',
  'siSwati',
  'South African Sign Language',
  'Tshivenda',
  'Xitsonga',
] as const;

const CORE_SUBJECTS = [
  'Accounting',
  'Business Studies',
  'Economics',
  'Geography',
  'History',
  'Life Orientation',
  'Life Sciences',
  'Mathematical Literacy',
  'Mathematics',
  'Physical Sciences',
] as const;

export const DEFAULT_SUBJECTS: string[] = Array.from(
  new Set<string>([...CORE_SUBJECTS, ...SOUTH_AFRICAN_LANGUAGES]),
).sort((a, b) => a.localeCompare(b));

export const MASTERCLASS_SUBJECTS: string[] = Array.from(
  new Set<string>([...DEFAULT_SUBJECTS, 'Digital Pedagogy']),
).sort((a, b) => a.localeCompare(b));

export const SOUTH_AFRICAN_PROVINCES = [
  'Eastern Cape',
  'Free State',
  'Gauteng',
  'KwaZulu-Natal',
  'Limpopo',
  'Mpumalanga',
  'Northern Cape',
  'North West',
  'Western Cape',
] as const;

export type SouthAfricanProvince = (typeof SOUTH_AFRICAN_PROVINCES)[number];

/** All 52 official South African metropolitan (8) and district (44) municipalities, grouped by province. */
export const SOUTH_AFRICAN_REGIONS_BY_PROVINCE: Record<SouthAfricanProvince, readonly string[]> = {
  'Eastern Cape': [
    'Buffalo City Metro',
    'Nelson Mandela Bay Metro',
    'Alfred Nzo District',
    'Amathole District',
    'Chris Hani District',
    'Joe Gqabi District',
    'OR Tambo District',
    'Sarah Baartman District',
  ],
  'Free State': [
    'Mangaung Metro',
    'Fezile Dabi District',
    'Lejweleputswa District',
    'Thabo Mofutsanyana District',
    'Xhariep District',
  ],
  Gauteng: [
    'City of Johannesburg Metro',
    'City of Tshwane Metro',
    'Ekurhuleni Metro',
    'Sedibeng District',
    'West Rand District',
  ],
  'KwaZulu-Natal': [
    'eThekwini Metro',
    'Amajuba District',
    'Harry Gwala District',
    'iLembe District',
    'King Cetshwayo District',
    'Ugu District',
    'uMgungundlovu District',
    'uMkhanyakude District',
    'uMzinyathi District',
    'uThukela District',
    'Zululand District',
  ],
  Limpopo: [
    'Capricorn District',
    'Mopani District',
    'Sekhukhune District',
    'Vhembe District',
    'Waterberg District',
  ],
  Mpumalanga: [
    'Ehlanzeni District',
    'Gert Sibande District',
    'Nkangala District',
  ],
  'Northern Cape': [
    'Frances Baard District',
    'John Taolo Gaetsewe District',
    'Namakwa District',
    'Pixley ka Seme District',
    'ZF Mgcawu District',
  ],
  'North West': [
    'Bojanala Platinum District',
    'Dr Kenneth Kaunda District',
    'Dr Ruth Segomotsi Mompati District',
    'Ngaka Modiri Molema District',
  ],
  'Western Cape': [
    'City of Cape Town Metro',
    'Cape Winelands District',
    'Central Karoo District',
    'Garden Route District',
    'Overberg District',
    'West Coast District',
  ],
};
