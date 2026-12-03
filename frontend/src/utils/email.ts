const emailFormat = /^[a-z0-9!#$%&'*+/=?^_\x60{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_\x60{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i

export function emailError(email: string): string | undefined {
  if (!email) return 'Enter your email address'
  if (email.length > 254 || email.indexOf('@') > 64 || !emailFormat.test(email)) {
    return 'Enter a valid email address, such as name@example.com'
  }
}
