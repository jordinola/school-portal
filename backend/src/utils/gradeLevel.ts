/**
 * Returns a grade level string ("K", "1" through "12") based on date of birth.
 * Uses September 1 of the current calendar year as the cutoff date.
 * Returns null if the age falls outside the K-12 range.
 */
export function calculateGradeLevel(dateOfBirth: Date): string | null {
  const cutoff = new Date(new Date().getFullYear(), 8, 1); // Sept 1 this year
  const ageAtCutoff = Math.floor(
    (cutoff.getTime() - dateOfBirth.getTime()) / (365.25 * 24 * 60 * 60 * 1000),
  );

  // Standard US/Latin American mapping: age 5 = Kindergarten, age 6 = Grade 1, ...
  if (ageAtCutoff === 5) return 'K';
  if (ageAtCutoff >= 6 && ageAtCutoff <= 17) return String(ageAtCutoff - 5);
  return null; // outside K-12 range
}
