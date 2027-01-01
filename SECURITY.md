# Security

## Report a problem

Use GitHub's private vulnerability reporting under the repository's **Security** tab if it is enabled. Otherwise open an issue asking a maintainer for a private contact, without the details of the problem.

## Public website

- Static files only, served over HTTPS. There is no server database or login.
- A Content Security Policy allows scripts from the site only.
- Progress is encrypted in the browser. See [PRIVACY.md](PRIVACY.md) for the limits.
- Text from the dictionary service is shown as text and never run.

## Optional server

The server in `server/` hashes passwords with scrypt, uses HttpOnly cookies, limits repeated requests, blocks cross-site requests and encrypts learner data. Keep `DATA_ENCRYPTION_KEY` and other secrets out of the repository.

No independent security audit has been done on either.
