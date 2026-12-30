# Admin guide

This guide is for the people who run the platform: **moderators** check listings, materials and reviews, and
**super admins** also manage plans, money, users and settings. Log in at `/login`. Your menu is under
**Dashboard → Admin**.

![Admin overview](img/admin-overview.png)

The **Overview** shows what needs you today: items waiting in the queue, payout requests, and new sign-ups.

---

## 1. Verify listings, materials and reviews (Verification queue)

Nothing goes public until someone approves it here. That covers new schools, institutions, materials and reviews,
and **edits** to fees, programmes or documents.

![Verification queue](img/admin-queue.png)

1. Open **Verification queue**. Items are listed oldest first. Use the tabs to filter: Schools, Institutions,
   Materials, Reviews, Edits.
2. Click **Review** to open an item.

![Queue item](img/admin-queue-detail.png)

3. Check it:
   - **School / institution:** the name and district match the registration document, the phone number works
     (call it if unsure), the location pin is in the right place, and the photos are real and not stock images.
   - **Material:** the preview opens, the title and level are correct, the price is sensible, and it is not
     copied from someone else.
   - **Review:** it is about the school, and has no insults, phone numbers or advertising.
   - **Edit:** the left column shows the live version and the right column the new one. The live version stays
     public until you approve the edit.
4. Choose a decision on the right:
   - **Approve:** goes live straight away. The owner gets an SMS or email and an in-app note.
   - **Ask for changes:** write what is missing. The owner fixes it and resubmits.
   - **Reject:** a reason is required, and the owner sees it.
5. Every decision is saved in the **Audit log** with your name and the time.

**Target:** clear the queue within 2 working days. That is the time the "For schools" page promises.

### Imported listings and owners

Listings loaded in bulk (see [IMPORT_GUIDE.md](IMPORT_GUIDE.md)) arrive in the queue as **Pending** with no owner.

1. Verify them as above.
2. When the school or institution wants to manage its page, the owner registers at `/register` and chooses
   **"I represent a school"** (or an institution).
3. A **super admin** opens the listing in the queue. In the **Owner account** box, enter the owner's phone number
   and click **Link owner**. One account can manage one school and/or one institution.

### Edit any school (super admin)

1. Open **Schools** in the menu. Search by name, school ID or phone, or tap a card such as **No fees** or **No photos**.
2. Press **Edit**. All information is on one page: details, facilities, photos, fees, admissions, UNEB, co-curricular,
   personnel, bursaries. Each part has its own **Save**. Messages, applications, team, plan and numbers have their own tab.
   Everything is free for you, on any plan.
3. Save. Your changes are live at once. A school that is not online yet has a **Put online** button at the top.

Universities and colleges work the same way, under **Institutions**.

**Pause** takes a page offline for now and keeps everything; **Resume** puts it back as it was. A paid plan runs on
meanwhile.

The **bin** button on a line deletes that school, university or college for good, after one more question. A university
goes with all its courses. Payments stay in your records.

You can answer a school's messages. The parent sees **SchoolsPortal UG** as the sender, not the school.

### A school that wants to manage its page

Put the phone number of the head teacher, bursar or director on the page. At sign-up the school taps **Yes**, finds its
name, picks that number and types the SMS code. The first person is the owner, the next ones join the team. You only need
**Link owner** (above) when SMS is off.

### SMS to many schools (super admin)

Open **Marketing**.

1. Pick a ready message, or write your own. The page says how many SMS each school costs. Stay under 160 signs, without
   emoji: then it is one.
2. Choose who gets it: schools or institutions, district, level, with or without an account, plan, whose number.
3. Read the cost. Press **Test on my phone** first, then **Send**.

It goes out between 7:00 and 18:00 only, about 240 a minute. You can pause or stop it. When the SMS company refuses ten in
a row (no money left), it pauses by itself.

**Who may get it.** The rules for text messages in Uganda (2019) forbid automatic SMS to people who did not say yes
before. So a number gets our news only after you wrote down that it agreed, and how. Do that only when it is true. Every
SMS has a stop link; who said stop never gets one again. If somebody calls to stop, use the box at the bottom.

Sign-up codes use the same SMS money. Always keep some for them.

## 2. Plans and commission (super admin)

![Plans and commission](img/admin-plans.png)

- **Plans:** Basic (free), Standard (UGX 50,000 per term) and Premium (UGX 100,000 per term) are the defaults. After a test with a small price, put the real one back: schools see and pay what stands here. Change
  the price, length or included features and click Save. New prices apply to new payments only.
- **Commission on paid materials:** 20% by default. Provider earnings = price − commission − Pesapal fee. The
  setting next to it says who bears the Pesapal fee.
- **Minimum payout:** UGX 50,000 by default.

## 3. Featured listings

![Featured](img/admin-featured.png)

A listing is featured when it pays for the Featured plan, or when you feature it by hand here (for example for a
partner, with an end date).

- Featured cards are always labelled "Featured".
- At most 3 appear per results page.
- They only appear when they match the parent's filters.

## 4. Payouts to providers (super admin)

![Payouts](img/admin-payouts.png)

1. A provider asks for a payout from their Earnings page. It appears here as **Requested**.
2. Check that the amount is at or below their balance, and that the Mobile Money or bank details look right.
   Then click **Approve**, or **Reject** with a reason.
3. Send the money by MTN MoMo, Airtel Money or bank transfer. In the MVP this is done by hand, outside the
   platform.
4. Click **Mark paid** and enter the transaction reference. The provider is notified, and their balance and the
   reports update.

## 5. Reports

![Reports](img/admin-reports.png)

Download as CSV (for Excel) or PDF:

- **Listings:** listings by status and district.
- **Enquiries:** enquiries and response times.
- **Sales and earnings:** sales by provider.
- **Subscriptions:** active plans and renewals.
- **Payouts:** payouts by status.
- **Reconciliation:** each payment against its order and earnings. Check this weekly: the **Check** column
  flags anything that needs a look (amount differs, paid but not delivered, reversed).

**Search analytics** shows what people search for and which searches find nothing. That list is a good guide to
which schools to recruit next.

## 6. Users (super admin)

![Users](img/admin-users.png)

Search by name, phone or email.

- **Change role:** for example, make a trusted staff member a Moderator.
- **Block:** stops spam or abuse. The user is logged out and cannot come back with that number.
- **Delete** (the bin): login, passes, messages, applications and reviews go for good. A school they ran stays online.
  Payments stay as records, without the name. They can sign up again with the same number, so use Block to keep
  someone out. A payment that is still open must finish first (two days at most).
- You cannot change or delete your own account here.

The bin is also in the review queue, on e-learning materials and on sent SMS.

## 7. Categories and lists (super admin)

Add or rename districts, subjects and facilities. These lists feed the filters and the forms. Avoid deleting
entries that listings already use; rename them instead.

## 8. Good habits

- Never approve your own school's listing or your own material.
- When rejecting, write the reason as you would say it to the head teacher: short, clear and polite.
- Suspicious payment (paid but nothing delivered)? Check Reports → Reconciliation first, then the Pesapal
  dashboard, before refunding anyone.
- Questions about deployment, backups or keys are covered in [DEPLOY.md](DEPLOY.md).
