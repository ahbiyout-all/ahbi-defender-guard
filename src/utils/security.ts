import {
  sanitizeForPowerShell as sharedSanitizeForPowerShell,
  isValidIpOrCidr as sharedIsValidIpOrCidr
} from '../../shared/powerShellActions.mjs';

/**
 * Security utilities for sanitizing user input before passing to system commands.
 */

/**
 * Sanitizes a string for use inside a PowerShell double-quoted string.
 * Strips control characters/newlines, neutralizes smart quotes, and escapes backticks, quotes, and dollar signs.
 */
export const sanitizeForPowerShell = (input: string): string => {
  return sharedSanitizeForPowerShell(input);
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

/**
 * Validates IPv4 / IPv6 address or CIDR range for Defender ExclusionIpAddress.
 */
export const isValidIpOrCidr = (value: string): boolean => {
  return sharedIsValidIpOrCidr(value);
};
