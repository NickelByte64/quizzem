# Review: sign-up flow (second pass)

Good progress. Sessions now store only a hash of the token, host and session are created in one transaction, the cookie settings live in a single constant, and the CORS setup is gone. The changes below are what's left.

## Fixed since the first review

- The token goes in the cookie and only its sha256 hash is stored in the database.
- `cookieParser()` no longer has an empty secret.
- The cookie is set in the controller, and the service returns the token.
- `AuthModule` imports `HostsModule` instead of registering its providers again.
- `SessionModule` is no longer in `FeaturesModule`.
- `@Transactional()` makes host and session creation all-or-nothing, and the repositories use `txHost.tx`.
- CORS is removed because the Vite proxy puts the frontend and API on one address.

## Must fix

1. **`http.ts` still discards response bodies, and now 201 responses too.** The condition is now `status >= 201 || content-length`. Express sets `Content-Length` on almost every response, so a 200 with JSON still returns `undefined`. `GET /auth/me` won't work. Return early only when there's no body:
   ```ts
   if (res.status === 204 || res.headers.get('content-length') === '0') {
     return undefined as Res;
   }
   ```

## Should fix

2. **Unused leftovers in `AuthService`.** The `cookieSessionName` and `cookieOptions` fields and the `CookieOptions` import aren't used. `SessionConstants` replaced them.
3. **`generateRandomHash(input)` is misnamed.** It hashes the value you pass in and isn't random, and its doc comment still says "16 random bytes". Rename it to something like `sha256(input)`.
4. **The password hash still leaves the hosts layer.** `HostDto` includes `password`. Before adding `GET /auth/me`, add a public DTO without the password.
5. **Unfinished stubs.** The empty `find()` and `delete()` in the session repository and service can go until sign-in and sign-out need them.

## Nice to have

6. **Two sign-ups with the same name at once.** If both pass the `findByName` check, the second insert hits the unique constraint and returns a 500. Catch Postgres error `23505` and return a 409.
7. **`SessionConstants` is a static-only class.** A plain object (`export const SESSION_COOKIE = { name, options, ttl } as const`) is simpler. This is a style choice.
8. **Mixed line endings.** Git warns about CRLF and LF in these files. A `.gitattributes` with `* text=auto eol=lf` would make them consistent.

Next steps: sign-in, which should also create a session and set the cookie; `GET /auth/me`; sign-out; and a guard that reads the cookie in place of the header-based `HostsGuard`.
