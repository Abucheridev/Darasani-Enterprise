export function normalizeStudentUsername(value: string): string { return value.trim().toLowerCase(); }
export function studentLoginEmail(username: string): string { return normalizeStudentUsername(username) + "@students.darasani.invalid"; }
