# Google Maps in the Location box

The Location box on the search pages suggests towns, areas, roads and landmarks in Uganda. Without a Google key it uses
OpenStreetMap (free). With a key it uses Google Maps.

## Switch it on

1. Open <https://console.cloud.google.com> and create a project, e.g. "SchoolsPortal".
2. **Billing**: add a bank card. Google needs one even while you stay inside the free monthly use.
3. **APIs & Services → Library**: search **Places API (New)** and press **Enable**.
4. **APIs & Services → Credentials → Create credentials → API key**. Open the key and set:
   - _API restrictions_: only **Places API (New)**.
   - _Application restrictions_: **IP addresses**, with the address of the server.
5. Protect your money: **Billing → Budgets & alerts** (an e-mail when spending passes a limit), and
   **Places API (New) → Quotas** (a daily limit on requests). When the limit is reached the box uses OpenStreetMap.
6. In Coolify, add the variable `GOOGLE_MAPS_API_KEY` with the key, and press **Redeploy**.

Never send the key in a chat or put it in the code.

## Check it

On the Schools page open **Location** and type "Kireka". The list ends with the words "Google Maps". If it says
"© OpenStreetMap contributors", Google did not answer: look for "Google suggestions failed" in the API log (403 = the
key, the API or billing is not set up).

Current prices: <https://mapsplatform.google.com/pricing/>.
