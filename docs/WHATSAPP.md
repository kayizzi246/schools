# WhatsApp alerts for schools and institutions

Schools and institutions get new parent messages (leads) and their other notices on **WhatsApp** and in the
dashboard bell, not by email (owner's choice, 2026-12-11). The platform sends them with the **Meta WhatsApp Cloud API**.

## Who gets what

| Notice                                                                                 | Goes to                                                                                                                 |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| New parent message (and parent follow-ups)                                             | The listing's **WhatsApp number** (Profile → WhatsApp). No number set: every team member's own phone. Team: in-app too. |
| Listing approved / needs changes, update reviewed, bursary, plan, receipt, staff added | Each team member's phone by WhatsApp + in-app                                                                           |
| Login codes (OTP), password reset                                                      | Unchanged (SMS / email)                                                                                                 |
| Parents / learners                                                                     | Unchanged (SMS / email / in-app)                                                                                        |

If WhatsApp cannot deliver (number not on WhatsApp, template not approved), a lead alert is sent by **SMS** instead.
If the server has no WhatsApp keys (`WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` empty) everything works the old
way (SMS + email), so nothing breaks before WhatsApp is set up.

## Set-up (once)

1. **Meta Business account** at business.facebook.com and verify the business (business documents).
2. **developers.facebook.com → My apps → Create app → Business**, add the **WhatsApp** product.
3. **Add a phone number** for the platform (a number that is not already on the WhatsApp app). Verify it by SMS
   or call. Copy its **Phone number ID**.
4. **System user token:** Business settings → Users → System users → Add (Admin) → Generate token for the app with
   `whatsapp_business_messaging` and `whatsapp_business_management`, no expiry. This is `WHATSAPP_TOKEN`.
5. **Payment method** in WhatsApp Manager (each alert is a paid "utility" conversation; Uganda ≈ UGX 30–100).
6. **Create the two message templates** below in WhatsApp Manager → Message templates. Category **Utility**,
   language **English** (`en`). Names and the order of `{{n}}` must match exactly. Wait for "Approved".
7. Set the env on the API (Coolify → api → Environment) and redeploy:

```
WHATSAPP_PROVIDER=cloud
WHATSAPP_TOKEN=<system user token>
WHATSAPP_PHONE_NUMBER_ID=<phone number id>
WHATSAPP_API_VERSION=v21.0
WHATSAPP_LANG=en
```

In development keep `WHATSAPP_PROVIDER=console`: the message is printed in the API log instead.

## Template 1: `lead_alert`

- Category: Utility · Language: English
- Body:

```
📩 New message from a parent

From: {{1}}
Phone: {{2}}
Class: {{3}}
Message: "{{4}}"

Parents choose the school that answers first. Reply now.
```

- Sample values: `Sarah Namuli`, `+256772000111`, `Primary 1`, `Do you still have boarding places for P1?`
- Button: **Visit website**, text `Open message`, URL type **Dynamic**: `https://<your domain>/{{1}}`,
  sample `https://<your domain>/dashboard/school/enquiries/abc123`

## Template 2: `school_update`

- Category: Utility · Language: English
- Body:

```
Update for {{1}}:

{{2}}

Open your dashboard for the details.
```

- Sample values: `St. Mary's College`, `your listing is verified and now live in search.`
- Button: **Visit website**, text `Open dashboard`, URL type **Dynamic**: `https://<your domain>/{{1}}`,
  sample `https://<your domain>/dashboard`

## Checking

- Every alert is a row in `NotificationLog` (channel `WHATSAPP`, status, error, Meta's reply).
- Common errors: `131026` number not on WhatsApp (SMS is sent instead), `132001` template name / language
  wrong or not approved, `190` token expired.
