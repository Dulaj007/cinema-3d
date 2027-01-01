# From the demo to a real ticket office

Every step works on its own. The page **Connections** in the admin panel shows what is connected, without showing a secret.

## 1. A place to run

**Vercel** is the shortest way: import the repository, and every change is online a minute later. Their free plan is [not for business](https://vercel.com/docs/limits/fair-use-guidelines), so a cinema that sells tickets needs the paid one.

**Your own server** works as well: Node.js 22, `npm ci`, `npm run build`, `npm start`, and a web server with HTTPS in front of it that passes on `X-Forwarded-For`. Set `NEXT_PUBLIC_SITE_URL` to the address before the build.

## 2. The database

Postgres 15 or newer. On Vercel: Storage, create a Neon database, connect it to the project. Elsewhere set `DATABASE_URL=postgres://user:password@host/name`.

Tables are built on the first start, and after an update by themselves. Switch on backups, and try once whether you can get one back.

## 3. The owner

1. Set `ADMIN_SETUP_KEY` to a long random text, and start the site again.
2. Open `/admin`. It asks for the key, a name, an email and a password. That person is the owner.
3. Remove the key. It only works for the first owner anyway.
4. Invite the others under **Admins**. Managers run the cinema, people at the door only sell and check tickets.

## 4. Name, cinema and hall

Under **Name and texts**: name, logo, icon, search texts, contact, front page, questions, terms and privacy. Under **Cinemas and halls**: address, map, phone, prices and the plan of every hall.

The terms and the privacy text describe how the program works. They are a start and no legal advice, so let somebody read them who knows the law. PayHere also wants to see terms, a privacy text and your rules for money back on the site.

## 5. Payments with PayHere

1. Open a merchant account on [payhere.lk](https://www.payhere.lk). They check the business first.
2. There: Integrations, Add Domain, the domain of this site. Copy the merchant ID and the secret that belongs to this domain.
3. Set `PAYHERE_MERCHANT_ID` and `PAYHERE_MERCHANT_SECRET`.
4. **Try it first** with an account of [sandbox.payhere.lk](https://sandbox.payhere.lk) and `PAYHERE_SANDBOX=true`. Cards for it: 4916 2175 0161 1292 works, 4024 0071 9434 9121 is declined. Any date in the future and any three digits.
5. Buy one cheap ticket with a real card, and pay it back.

The site has to be reachable from outside, because PayHere tells the server about every payment. What a browser says is never believed. Money goes back in the PayHere account (Payments, Refund). Then say so on the page of the order, and the visitor hears about it.

Without PayHere people reserve and pay at the counter. How long a reservation is kept is under **Name and texts, Selling tickets**.

## 6. Sign in with Google (free)

In [console.cloud.google.com](https://console.cloud.google.com): a project, Google Auth Platform, Clients, Create client, Web application.

- Authorized redirect URI: `https://your-address/api/google/back`
- Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
- Publish the app there. Before that only test users can sign in.

## 7. Emails

An account on [resend.com](https://resend.com), your domain added there, and a key. Set `RESEND_API_KEY` and `MAIL_FROM="Your Cinema <tickets@your-domain.lk>"`. Tickets then also come by mail, and people hear when a show moves.

## 8. Film data

An account on [themoviedb.org](https://www.themoviedb.org), Settings, API. Set `TMDB_TOKEN` to the key or the token. A link or a name then fills in a film with poster, still and trailer.

**It is free for private use only.** [Their terms](https://www.themoviedb.org/api-terms-of-use) ask for a written agreement as soon as a business uses the data, and for their logo. Without TMDB the facts come from Wikidata, which is free for everybody, and the pictures come from your distributor: upload them on the page of the film.

## 9. Real times

Remove the samples under **Name and texts, Samples**, or simply add the first real time to a hall. The note about the demo disappears, payments are real, and the times may be found in search engines.

Then tell Google: add the site to Search Console, send `/sitemap.xml`, and put the address into the Google Business profile of the cinema.

## Every setting

| Name                                                                | For                                                                       |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`                                              | Address of the site. Vercel knows it, except for your own domain          |
| `DATABASE_URL`                                                      | Postgres. Without it: files in `.data`, and on Vercel a demo that forgets |
| `DATA_DIR`                                                          | Another folder than `.data`                                               |
| `ADMIN_SETUP_KEY`                                                   | Asked once, for the first owner                                           |
| `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET`, `PAYHERE_SANDBOX` | Payments                                                                  |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                          | Sign in with Google                                                       |
| `RESEND_API_KEY`, `MAIL_FROM`                                       | Emails                                                                    |
| `TMDB_TOKEN`                                                        | Film data                                                                 |

Pages are built ahead, so start a new build after changing a setting. On Vercel that is Deployments, Redeploy.
