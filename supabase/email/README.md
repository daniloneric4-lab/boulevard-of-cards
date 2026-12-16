# Mejlovi za Supabase Auth (BOC izgled)

U Supabase: Authentication → Emails → Templates. Za svaki šablon nalepi HTML i naslov:

- potvrda-naloga.html: naslov mejla „Potvrdi nalog na Boulevard of Cards”
- nova-lozinka.html: naslov mejla „Nova lozinka za Boulevard of Cards”
- magicni-link.html: naslov mejla „Tvoj link za prijavu”
- promena-mejla.html: naslov mejla „Potvrdi novu mejl adresu”

- Confirm signup → potvrda-naloga.html
- Reset password → nova-lozinka.html
- Magic link → magicni-link.html
- Change email address → promena-mejla.html

Resend (kad kupite domen): Authentication → Emails → SMTP Settings → Enable custom SMTP.
Host smtp.resend.com, port 465, korisnik resend, lozinka = Resend API ključ, pošiljalac npr. no-reply@<domen>.
Slike u mejlu (logo, og.jpg) tada prebaciti na pravi domen.
