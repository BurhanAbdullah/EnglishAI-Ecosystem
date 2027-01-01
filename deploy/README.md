# Free hosting (Oracle Cloud Always Free)

One server runs the app, the database and HTTPS. No paid service is needed.
Learners never pay. Oracle asks the owner for a card to verify the account.

1. Create an account at https://www.oracle.com/cloud/free/ and choose your home region carefully.
2. Create a compute instance: image **Ubuntu**, shape **VM.Standard.A1.Flex**, 2 OCPU, 12 GB, boot volume 100 GB. Keep the SSH key. Check it says "Always Free-eligible".
3. In the instance's subnet security list, add ingress rules for TCP ports 80 and 443 from `0.0.0.0/0`.
4. At https://www.duckdns.org create a free name and point it to the server's public IP.
5. Connect with SSH and run:

       git clone https://github.com/BurhanAbdullah/EnglishAI-Ecosystem
       cd EnglishAI-Ecosystem
       sudo bash deploy/setup.sh YOUR-NAME.duckdns.org you@example.org

6. Sign up on the site with that email, then run once:

       cd deploy && sudo docker compose -f compose.yml --env-file .env exec app node dist/server/make-admin.js you@example.org

7. Copy `deploy/.env` somewhere safe.

**Password reset emails** (optional): a free Resend account allows 100 emails a day and needs a domain you can add DNS records to. Set `EMAIL_FROM` and `EMAIL_PROVIDER_API_KEY` in `deploy/.env`.
**AI coach**: leave the `LLM_*` settings empty. The built-in coach is free.
**Update**: `git pull && sudo bash deploy/setup.sh YOUR-NAME.duckdns.org you@example.org`

## Limits to know

- Oracle can reclaim an Always Free server that stays idle for 7 days, and can change its free limits.
- Backups stay on the same server. Download `deploy/backups/` and `.env` regularly.
- There is one server, so a restart means a short outage.
