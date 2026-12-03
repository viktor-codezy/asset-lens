/** Only paths inside this app are allowed, so a crafted link cannot send people to another site after sign-in. */
export function safeReturnPath(path: string | null | undefined): string {
  if (!path || !/^\/(?![/\\])/.test(path) || /[\\\u0000-\u001f]/.test(path) || path.startsWith("/login")) return "/";
  return path;
}
