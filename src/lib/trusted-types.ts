/**
 * The page's CSP turns on Trusted Types: strings can't become HTML or scripts unless this policy agrees.
 * It accepts plain text only (some UI libraries set style text this way) and our own key-derivation worker.
 */
interface Factory {
  createPolicy(name: string, rules: Record<string, (value: string) => string | null>): unknown
}
const factory = (window as { trustedTypes?: Factory }).trustedTypes
factory?.createPolicy("default", {
  createHTML: (s) => (s.includes("<") ? null : s),
  createScriptURL: (s) => (s.startsWith(`blob:${location.origin}/`) ? s : null),
  createScript: () => null,
})
export {}
