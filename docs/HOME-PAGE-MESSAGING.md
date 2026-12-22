---
title: HOME-PAGE-MESSAGING
status: approved (GC plan #32462)
version: 0.3.0
date: 2026-12-22
owner: Al Liebl (Mesmer)
related:
  - WEBSITE-EXPANSION-PLAN (v0.6.0, the owner's working copy, not in docs/)
  - GC plan #32462
  - vettid.org home page as live on 2026-12-22
  - vettid.org/why
changelog:
  - 0.3.0: al-billie's review of 0.2.0, the owner's go 2026-12-22.
    §4.8 keeps "voting is paused" from the live page. §4.3 names
    calls, checks the signing claim against the spec, and is titled
    "built for" rather than "can do". §4.9 gives Desktop a line. §4.1
    and §2 use "thrive" once on the page (§4.2). §4.10 and §7 tie
    "Nothing else" to the list's one use. §4.4 adds a /security
    caveat. §6 adds the /why use of "concierge".
  - 0.2.0: owner decisions of 2026-12-22 on the five open questions.
    Headline stands (a vault is a closed network; no fake call inside
    VettID). "Know who's real" rewritten around the closed network and
    signing requests. Moved content gets new pages where needed (§5).
    /why picks up the "age of AI" frame (new §4.12). Playbooks are not
    touched now. §7 becomes a decisions record.
  - 0.1.0: first draft after the owner's review of the home page on
    2026-12-22. Retires the "personal concierge" frame. New frame: a
    trusted foundation for the age of AI, with hero direction 1
    ("vetted") chosen by the owner.
classification: public (no secrets; safe for github.com/vettid)
---

# Home page messaging rewrite (draft)

## 1. Summary

The home page today describes VettID through a concierge metaphor and
then lists ten features and four audience blocks. It never names the
visitor's problem or says why now.

This draft changes three things:

1. **Frame.** From "your personal concierge" to "your trusted
   foundation for the age of AI."
2. **Tone.** Realistic and positive: one honest sentence about the
   risk, then straight to what the reader can do about it.
3. **Shape.** Three everyday outcomes on the home page. The feature
   list and the builder audiences move to their own pages.

Nothing here changes a product claim or a status note. Every status
line on the current page stays true and stays visible.

## 2. The message spine

**One sentence:** When anything can be faked, VettID gives you a few
things that are provably yours (your keys, your secrets, and the people
you've vetted) so you can thrive in the age of AI, not just get
through it.

**The three words stay.** Each one now answers a doubt:

| Word | The doubt | The answer |
|---|---|---|
| Secure | "Will my stuff get stolen?" | Your keys live in a vault only you can open. |
| Private | "Who's reading this?" | Not us. We can't. |
| Trusted | "Why should I believe you?" | Don't. Verify us. |

**Tone rules**

| Do | Don't |
|---|---|
| Name one real, specific risk (a cloned voice, a faked message) | Stack up threats until the reader feels helpless |
| Follow every risk with something the reader can do | Leave a fear hanging |
| Treat AI as something the reader will use and benefit from | Treat AI as the enemy, or as magic |
| Aim the snark at the surveillance economy | Aim it at the reader, or at people who got scammed |
| Say what is alpha, in build, or not open | Let "thrive" imply the product is finished |

## 3. Page order

| # | New section | Replaces |
|---|---|---|
| 1 | Hero | Hero |
| 2 | The moment | "Your Personal Concierge for Digital Life" intro |
| 3 | What you can build on it (three outcomes) | "What You Can Do" (ten cards) |
| 4 | Secure. Private. Trusted. | Security + Trust Model (summarized; detail stays on /security) |
| 5 | What we can and can't see | Same section, kept |
| 6 | Run for its members | Member Governance, kept and tightened |
| 7 | How it works | Same three steps, kept |
| 8 | Where we are | The status notes, gathered into one honest block |
| 9 | Building something? | For Businesses, For Developers, Desktop Client, For Web3, LEASH (one line each, linked out) |
| 10 | Closing call to action | Signup |

## 4. Copy

Text in a quote block is proposed page copy. Everything else is a note
to the owner.

### 4.1 Hero

> **Secure. Private. Trusted.**
>
> # AI can fake a voice, a face, a message. It can't fake a connection you've vetted.
>
> VettID is your trusted foundation for the age of AI: a private vault
> only you control, and connections you can count on.
>
> [ Membership opens soon — join the list ]
>
> Not ready yet? Start with our free Privacy Playbooks →

Notes:

- The current H1 is the word "VettID". The brand stays in the logo and
  the page title; the headline does the work.
- Both calls to action are the current ones, unchanged.
- The headline's claim stands as written (owner, 2026-12-22): a
  member's connections are a closed network that only the member can
  let someone into, so a fake call cannot arrive inside VettID.
- The "Alpha" label in the header stays.
- "Thrive" appears once on the page, at the end of §4.2. The spine
  (§2) uses it as a guide for writers, not as page copy.

### 4.2 The moment

> ## It's getting harder to know what's real.
>
> A voice on the phone that sounds like someone you love. A text from
> "your bank." A video, a job offer, a friend request. Any of them can
> be manufactured now, in seconds, for pennies.
>
> And the companies that collected everything about you "to keep you
> safe" keep losing it.
>
> **That's the realistic part. Here's the hopeful one.**
>
> AI is also going to do a lot of good for you. It will handle errands,
> answer questions, and get real work done on your behalf. You don't
> have to outsmart it, and you don't have to hide from it.
>
> You need solid ground: a few things that are provably yours. Your
> keys. Your secrets. The people you've vetted.
>
> That's what VettID is for. Not just getting through the age of AI.
> Thriving in it.

Notes:

- This is the only place on the page that dwells on the threat. Four
  sentences, then the turn.
- "Privacy should not be a luxury" (current intro) is worth keeping. It
  fits best in 4.6.

### 4.3 What you can build on it

> ## Three things VettID is built for
>
> ### Know who's real
>
> Your VettID connections are a closed network. Nobody gets in unless
> you let them in. Messages and calls come only from people you've
> connected with: no strangers, no spoofed numbers, no fake calls.
>
> Want to be extra sure? Ask a connection to sign. They have to enter
> their password to do it, so you know it's really them.
>
> *Private Connections, Encrypted Calls · in alpha testing*
>
> ### Share what's needed. Nothing more.
>
> Prove you're old enough without handing over your birthdate. Share
> your location for the afternoon, then cut it off. You decide what
> leaves your vault, who gets it, and for how long.
>
> *Identity Credentials, Location sharing · in alpha testing*
>
> ### Put AI to work without handing it your keys
>
> Your agent asks. Your vault acts. You approve on your phone. The
> agent gets the job done and never sees the secret.
>
> *AI Agent Access · in alpha testing · built on LEASH →*
>
> [ See everything VettID does → ]

Notes:

- The heading says "built for", not "can do": all three are in alpha
  and membership isn't open, so the copy promises what VettID is for,
  not what a visitor can do today.
- Calls are named because the hero and the moment lean on faked
  voices. The live page already says "make secure calls".
- The signing claim matches the spec: a member asks a connection to
  authenticate (`connection.authenticate`, VAULT-MESSAGING §10.4), and
  the connection approves by opening their credential with their
  password (§3.5.3). Confirm it is in the alpha apps on the day this
  ships.
- The other cards (Secure Secrets, Encrypted Backup, Bitcoin Wallet,
  Encrypted Agent Messaging, Service Connections, Democratic Voting)
  move to the page behind "See everything VettID does". See §5.
- Status tags repeat the current page's wording. `[FOUNDER INPUT]`
  confirm each tag is still right on the day this ships.

### 4.4 Secure. Private. Trusted.

> ## Secure. Private. Trusted. Here's what we mean.
>
> ### Secure
>
> Your keys live in a hardware-isolated vault that only you can open.
> No seed phrases to write down and lose. If your phone goes missing,
> you recover with your credential.
>
> ### Private
>
> We can't read your vault. Not "won't." Can't. You can't lose what you
> never had, and that goes for us too.
>
> ### Trusted
>
> Don't trust us. Verify us. The code is open source, and your vault
> proves it is running that code before you hand it anything.
>
> [ How the security works → ]

Notes:

- The Trust Model diagram and the crypto detail (Nitro Enclaves,
  attestation, ML-KEM-768 and X25519) stay on /security. The home page
  links to them.
- /security should keep saying plainly what still rests on trust in
  the enclave's attestation. The home page copy above does not claim
  otherwise.
- /security should not repeat "no fake calls" without its limit: a
  connection's own unlocked or stolen phone can still call as them.
  The closed network keeps strangers out; it does not prove who is
  holding a connection's phone. The headline ("a connection you've
  vetted") stays true as written.

### 4.5 What we can and can't see

> ## What we can and can't see
>
> **We can see:** that encrypted messages moved, how big they were and
> when; whether you're enrolled and whether your vault is locked; your
> account details.
>
> **We can never see:** what your messages say, your private keys, your
> vault keys, your PIN, your contact list, or anything in your vault in
> readable form.

Notes: same content as the current section, tightened.

### 4.6 Run for its members

> ## Run for its members. Not for advertisers.
>
> Privacy should not be a luxury, and it shouldn't be a product someone
> sells back to you. VettID is member-governed: members vote, costs are
> published, and there is no profit motive.
>
> *The legal entity is in formation.*

### 4.7 How it works

> ## How it works
>
> 1. **Become a member.**
> 2. **Create your vault.**
> 3. **Verify and connect.**
>
> *Membership isn't open yet. Join the list and we'll tell you when it
> is.*

### 4.8 Where we are

> ## Where we are, honestly
>
> VettID is in alpha. Most features are being tested on staging with
> test accounts only. Service Connections and Democratic Voting are
> still being built, and voting is paused. No production vault has
> been released, and membership isn't open yet.
>
> We'd rather tell you that than have you find out.

Notes: this gathers the status notes that are now scattered down the
page. `[FOUNDER INPUT]` confirm the wording on the day this ships.

### 4.9 Building something?

> ## Building something?
>
> - **Businesses:** ask for customer data when you need it, with
>   consent, instead of storing it. *Service Vaults · in build* →
> - **Developers:** an open-source sidecar that lets your AI agent use
>   secrets without holding them. *Agent Connector · alpha, AGPL-3.0* →
> - **Desktop:** your vault's messages and connections on your
>   computer. *Desktop Client · alpha, AGPL-3.0* →
> - **Web3:** keys made inside the vault, with no seed phrase. *Design,
>   not yet product* →
> - **Standards:** LEASH, a proposed model for how AI agents use
>   secrets →

### 4.10 Closing call to action

> ## The age of AI is here. Start from something that's yours.
>
> [ Join the list ]
>
> We'll email you when membership opens. Nothing else.

Notes:

- "Nothing else" is true today: the list is only the opt-in for the
  membership notice (SES identity verification is the opt-in). If the
  list is ever used for playbooks or updates, this line changes first.
  `[FOUNDER INPUT]` confirm on the day this ships.

### 4.11 Page title and description

> **Title:** VettID — Your trusted foundation for the age of AI
>
> **Description:** AI can fake a voice, a face, a message. It can't
> fake a connection you've vetted. A private vault only you control,
> and connections you can count on.

### 4.12 /why: add the age of AI

The current headline stays: "Why VettID: Prove who you are without
giving up everything else". A new section goes directly under it,
before the existing argument:

> ## Why now: the age of AI
>
> For years the deal online was simple and bad: hand over your data to
> take part. AI raises the stakes. What was collected about you can now
> be used to sound like you, write like you, and pass for you. And soon
> AI agents will act for you, which only works if they can do the job
> without holding your keys.
>
> None of that is a reason to fear AI. It's a reason to own your
> foundation.

Notes:

- The page's existing mentions of voice cloning and of scoped,
  revocable credentials for agents stay; this section sets them up.
- A full pass on /why happens against the page source in the site
  repo, in the same change as the home page.

## 5. What moves off the home page

Decided by the owner on 2026-12-22: content moves as suggested, and new
pages are created where none exists. Exact paths are settled against
the site repo.

| Content | Goes to |
|---|---|
| The seven feature cards not in §4.3 | A new features page ("See everything VettID does") |
| Trust Model diagram and component list | /security |
| For Businesses (Service Vaults) | Its own page, new if needed |
| For Developers (Agent Connector), Desktop Client | Their own pages, new if needed; link from Open Source and Get the App |
| For Web3 | Its own page, new if needed |
| LEASH detail | The existing LEASH page |

## 6. Retiring "concierge"

Known uses on the home page:

- Hero: "Your personal concierge — protecting your identity, your
  connections, and your AI agents."
- Intro heading: "Your Personal Concierge for Digital Life"
- Intro body: "A good concierge keeps your keys safe, watches the door,
  and acts only on your instructions."

On /why: "a concierge who reports to someone else isn't a concierge,
it's a chaperone." §4.12 puts the new section above that argument, so
the old frame would sit right under the new one. Rewrite it in the
same change, for example: "guidance that answers to you alone, because
help that reports to someone else isn't help, it's surveillance."

Before shipping, search the site repo for "concierge" (pages, page
titles, descriptions, social cards, playbooks) and the app store
listings and README files.

## 7. Decisions and what is left

Decided by the owner on 2026-12-22:

1. **The headline stands.** A vault's connections are a closed network
   that only the member can let someone into. A fake call cannot arrive
   inside VettID.
2. **"Know who's real" in practice.** A member can ask a connection to
   sign; the connection must use their password to do it. §4.3 now says
   so.
3. **Moved content** goes where §5 says, with new pages where needed.
4. **/why** picks up the "age of AI" frame (§4.12).
5. **Playbooks** are not touched now. AI playbooks come later.

Still to confirm before shipping:

- Each status tag in §4.3, §4.8 and §4.9, against the live page and
  the release state on the day this ships, including "voting is
  paused" and the Encrypted Calls tag. `[FOUNDER INPUT]`
- That `connection.authenticate` (§4.3, "Ask a connection to sign") is
  in the alpha apps.
- "We'll email you when membership opens. Nothing else." (§4.10)
  `[FOUNDER INPUT]`

## 8. Alternates kept for reference

- "Thrive in the age of AI." / "Not sure what to trust anymore? Start
  with something that's yours. Your keys, your connections, your call."
- "The future isn't the problem. Building on someone else's foundation
  is."
