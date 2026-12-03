/**
 * Security utilities for sanitizing user input before passing to system commands.
 */

/**
 * Sanitizes a string for use inside a PowerShell double-quoted string.
 * Strips control characters/newlines, neutralizes smart quotes, and escapes backticks, quotes, and dollar signs.
 */
export const sanitizeForPowerShell = (input: string): string => {
  if (!input) return '';
  return input
    .replace(/[\r\n\0\u2028\u2029]/g, '')
    .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
    .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
    .replace(/`/g, '``')
    .replace(/"/g, '`"')
    .replace(/\$/g, '`$');
};

/**
 * Validates if a string contains only characters allowed for Windows usernames.
 * Windows usernames cannot contain: / \ [ ] : ; | = , + * ? < > @
 */
export const isValidWindowsUsername = (username: string): boolean => {
  const invalidChars = /[/\\\[\]:;|=,+*?< >@]/;
  return !invalidChars.test(username) && username.length > 0 && username.length <= 20;
};

/**
 * Sanitizes a filename to prevent path traversal and invalid characters.
 */
export const sanitizeFilename = (filename: string): string => {
  return filename.replace(/[^a-z0-9ㄱ-ㅎㅏ-ㅣ가-힣._-]/gi, '_');
};
