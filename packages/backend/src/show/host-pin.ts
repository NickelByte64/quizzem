/** Host login for now (accounts → step 09). */
export function hostPin(): string {
  return process.env.HOST_PIN ?? '1234';
}
