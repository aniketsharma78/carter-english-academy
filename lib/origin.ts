export function validOrigin(
  request: Request,
  configuredOrigin?: string,
  production = false,
) {
  const value = request.headers.get("origin");
  if (!value) return true;
  try {
    const incoming = new URL(value),
      target = new URL(configuredOrigin || request.url);
    if (incoming.origin === target.origin) return true;
    const local = (u: URL) =>
      ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
    return (
      !production &&
      local(incoming) &&
      local(target) &&
      incoming.port === target.port &&
      incoming.protocol === target.protocol
    );
  } catch {
    return false;
  }
}
