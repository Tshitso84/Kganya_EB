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
