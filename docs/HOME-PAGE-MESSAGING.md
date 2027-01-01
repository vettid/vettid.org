---
title: HOME-PAGE-MESSAGING
status: approved (GC plan #32462)
version: 0.6.0
date: 2027-01-01
owner: Al Liebl (Mesmer)
related:
  - WEBSITE-EXPANSION-PLAN (v0.6.0, the owner's working copy, not in docs/)
  - GC plan #32462
  - GC #32725 (the owner's tweaks), #32736 (decision)
  - GC #32986 (the owner's language pass), #32988 (decision)
  - GC plan #39693 (the owner's addendum 2), #39701 (decision)
  - vettid.org home page as live on 2026-12-22
  - vettid.org/why
changelog:
  - 0.6.0: the owner's addendum 2 (GC plan #39693), with al-billie's
    four wording changes (GC #39699, decided a in #39701). VettID is
    positioned as a **private trust network**: lowercase, all three
    words, never shortened. §4.1 new sub. New §4.2a ("What's a private
    trust network?"). §4.3 new heading. §4.7 gains a paragraph on
    organizations and AI agents. §4.11 new title and description.
    §4.12 new last line. New §4.13 (the rest of /why, /use-cases,
    /build, /about, footer, llms.txt) with the claims that are not
    used any more. §6: the "Help in your corner" card is gone.
  - 0.5.0: the owner's language pass (GC #32986), decided in GC #32988
    (a: with al-billie's three accuracy tweaks, #32987; step 2's
    wording, GC #32996). The frame,
    headline and three-card structure stay; the status tags stay.
    §4.1 new sub. §4.2 rewritten ("Do you know who you're really
    talking to?"). §4.7 becomes "How you vet a connection", placed
    right after §4.2, and the old "How it works" steps are dropped
    (§3). §4.3 new heading and card copy. §4.4 new heading and copy.
    §4.5 "seed phrases" becomes "the secrets you store". §4.8 new
    heading, last line dropped. §4.10 new heading. §4.11 new
    description.
  - 0.4.0: the owner's tweaks (GC #32725), decided in GC #32736 (a).
    §4.1: the "Secure. Private. Trusted." eyebrow is dropped and the
    sub is new. §4.3: the three cards are labeled People, Organizations
    and AI agents; the second card is about sharing with organizations
    (Service Connections, in build), and location sharing moves to the
    features page; the section ends with the promise line. §4.11
    follows the new sub. §5 and §7 updated.
  - 0.3.1: Opus review of vettid.org#812. Copy brought back to what is
    true today: Identity Credentials are in build (§4.3); the list also
    sends VettID updates, as the privacy notice says (§4.10);
    governance in the future tense with cost recovery (§4.6); recovery
    needs the backup on (§4.4); an agent uses a key without seeing it,
    under the member's rules (§4.3); §4.5 restores the live lists.
    Signing worded to what it proves (§4.3). /why and "concierge"
    corrected against the live page (§4.12, §6). "No fake calls" goes
    back to the owner (§7).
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

# Home page messaging rewrite

## 1. Summary

The home page today describes VettID through a concierge metaphor and
then lists ten features and four audience blocks. It never names the
visitor's problem or says why now.

This draft changes three things (0.6.0: the frame is now "private trust
network", §4.2a; the list below is the first draft's):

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
| 2a | What's a private trust network? (§4.2a, 0.6.0) | New |
| 3 | How you vet a connection (§4.7, 0.5.0) | "How it works" (become a member, create your vault, verify and connect), dropped |
| 4 | What your network does for you (three outcomes) | "What You Can Do" (ten cards) |
| 5 | Security you can check for yourself | Security + Trust Model (summarized; detail stays on /security) |
| 6 | What we can and can't see | Same section, kept |
| 7 | Run for its members | Member Governance, kept and tightened |
| 8 | Where we are today | The status notes, gathered into one block |
| 9 | Building something? | For Businesses, For Developers, Desktop Client, For Web3, LEASH (one line each, linked out) |
| 10 | Closing call to action | Signup |

## 4. Copy

Text in a quote block is proposed page copy. Everything else is a note
to the owner.

### 4.1 Hero

> # AI can fake a voice, a face, a message. It can't fake a connection you've vetted.
>
> VettID is the app for your private trust network: the people,
> organizations, services, and AI agents you've vetted, and nobody
> else.
>
> [ Membership opens soon — join the list ]
>
> Not ready yet? Start with our free Privacy Playbooks →

Notes:

- The current H1 is the word "VettID". The brand stays in the logo and
  the page title; the headline does the work.
- Both calls to action keep their targets. The secondary one is
  shortened from "While you're waiting for VettID, see what you can do
  right now — free Privacy Playbooks →".
- The headline's claim stands as written (owner, 2026-12-22): a
  member's connections are a closed network that only the member can
  let someone into, so a fake call cannot arrive inside VettID.
- The "Alpha" label in the header stays.
- (0.4.0) No eyebrow above the headline. (0.5.0) The sub says what
  VettID is and who decides; §4.4 explains security.
- (0.5.0) "Thrive" and "the age of AI" no longer appear in the page
  copy. (0.6.0) The page title drops "the age of AI" too. The spine
  (§2) still guides writers.
- (0.6.0) The sub keeps the word "app", so that a first-time visitor
  learns what VettID is.

### 4.2 The moment

> ## Do you know who you're really talking to?
>
> A familiar voice on the phone. A text from your bank. A job offer
> that looks perfect. AI can now fake any of them in seconds, well
> enough to fool careful people.
>
> AI will also do a lot of good. It can run your errands, answer your
> questions, and take work off your plate. To make the most of it, you
> need to know who you're dealing with and stay in control of what you
> share. VettID helps you do both.

Notes:

- This is the only place on the page that dwells on the threat. One
  short paragraph, then the turn. (0.5.0) The line about companies
  losing data is dropped.
- "Privacy should not be a luxury" (current intro) is worth keeping. It
  fits best in 4.6.

### 4.2a What's a private trust network? (0.6.0)

Placed after §4.2 and before §4.7.

> ## What's a private trust network?
>
> A social network is for socializing. A private trust network is for
> what matters most: hearing only from people you've let in, keeping
> your secrets safe, and letting AI act for you. You choose every
> member, decide what each one can see and do, and can remove any of
> them at any time.

Note: it does not say "knowing who's really calling". A connection's
own stolen, unlocked phone can still call as them (/security).

### 4.3 What your network does for you

> ## What your network does for you
>
> ### Hear only from people you've let in
>
> Messages and calls come only from your connections, so strangers and
> spoofed numbers can't reach you. If a request ever feels off, ask
> the person to confirm it in VettID, with a password only they know.
>
> *Private Connections, Encrypted Calls · in alpha testing*
>
> ### Share only what you choose
>
> When a business needs your information, it has to ask. You choose
> what to share and for how long, and you can end access at any time.
> Soon, you'll be able to prove your age without revealing your
> birthday.
>
> *Service Connections · in build · Identity Credentials · in build*
>
> ### Put AI to work without giving up your keys
>
> Your AI agent can use the keys you store to get things done without
> ever seeing them. You set the rules, and your phone asks for approval
> whenever you want the final say.
>
> *AI Agent Access · in alpha testing · built on LEASH →*
>
> You decide who to trust, and with what. VettID does the rest. And
> all of it is open source, so you can verify it.
>
> [ See everything VettID does → ]

Notes:

- (0.6.0) The heading is "What your network does for you" (addendum 2;
  0.5.0 had "What you can do with VettID"). The status tags and §4.8 say what is in alpha or in
  build.
- Calls are named because the hero and the moment lean on faked
  voices. The live page already says "make secure calls".
- (0.5.0) "confirm it in VettID, with a password only they know"
  (al-billie's tweak, #32987): the connection does not tell anyone a
  password; they approve in VettID, and their vault signs.
- The signing claim matches the spec: a member asks a connection to
  authenticate (`connection.authenticate`, VAULT-MESSAGING §10.4), and
  the connection approves with their credential, which their password
  opens (§3.5.3). The open credential stays usable for a short window
  (default 5 minutes) and each use extends it, so the copy says what
  signs, not "it's really them". Confirm the feature is in the alpha
  apps on the day this ships.
- The agent line follows the live page ("can use a stored key without
  seeing it"). (0.5.0) "the keys you store", not "your keys", so it
  can't be read as the vault's own keys (#32987). An agent can still be given a secret to read
  (`item.get`, §10.11, referred to an app), and grants can approve
  automatically, so the copy does not say "never sees the secret" or
  "you approve" for every use.
- (0.4.0) The Organizations card is about sharing with businesses
  and services, which is Service Connections (in build). Location
  sharing, which is with people, moves to the features page.
- (0.4.0) The promise line says "open source, so you can verify it"
  (the owner, GC #32736): all of VettID's code is open source, and the
  vault proves which code it runs. The relay sees only encrypted
  traffic, and the account service holds only what §4.5 lists (name,
  email, membership, sign-ins); /security says what rests on them.
- Age proofs are in build (/use-cases: "verified credentials and the
  proof-without-revealing flows … are still being built"), so they
  are "soon" and tagged so.
- The other cards (Location sharing, Android only for now; Secure
  Secrets, Encrypted Backup, Bitcoin Wallet,
  Encrypted Agent Messaging, Service Connections, Democratic Voting)
  move to the page behind "See everything VettID does". See §5.
  (0.4.0) Service Connections keeps its full card there; on the home
  page it is only the Organizations card's tag.
- The live home page has one shared status line, not a tag per
  feature. These tags follow /use-cases and the release state today;
  video calls are "in testing" there, and voice calls are what the
  Encrypted Calls tag means. `[FOUNDER INPUT]` confirm each tag on the
  day this ships.

### 4.4 Security you can check for yourself

> ## Security you can check for yourself
>
> ### Secure
>
> Only you can unlock your vault, which runs in a hardware-isolated
> enclave. With encrypted backup turned on, you can recover on a new
> phone if you lose yours.
>
> ### Private
>
> We can't read what's in your vault, which means we can't snoop on it
> or sell it.
>
> ### Trusted
>
> Don't trust us. Verify us. The code is open source, and your vault
> proves it's running that code before you put anything in it.
>
> [ How the security works → ]

Notes:

- (0.5.0) "a hardware-isolated enclave", not "isolated hardware"
  (#32987): the vault runs in an enclave on a shared host, not on
  hardware of its own.
- The Trust Model diagram and the crypto detail (Nitro Enclaves,
  attestation, ML-KEM-768 and X25519) stay on /security. The home page
  links to them.
- Recovery follows the live page: it needs the credential backup on
  (with it off there is no recovery at all), and the recovery itself
  takes the PIN, the password and a 24-hour wait (VAULT-MESSAGING
  §11.11).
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
> **We can see:** encrypted messages passing through, with their size
> and timing but not their content; when your vault is enrolled,
> unlocked or locked; your account details (name, email, membership,
> sign-ins); traffic patterns and encrypted data sizes.
>
> **We can never see:** your messages, your private keys, the secrets
> you store, your vault keys, your PIN or credential password, the
> contact lists stored in your vault, or anything in your vault in
> readable form.

Notes:

- Same items as the live section, in shorter sentences.
- /security should carry the fuller list from VAULT-MESSAGING §2.2:
  per-vault activity times and state size, whether the credential
  backup is on, name-change requests, the kind of client, network
  endpoints, and that VettID could correlate host and relay timing.

### 4.6 Run for its members

> ## Run for its members. Not for advertisers.
>
> Privacy should not be a luxury, and it shouldn't be a product someone
> sells back to you. VettID will be member-governed: one member, one
> vote on major decisions. It runs on a cost-recovery basis, with no
> profit motive.
>
> *The legal entity is in formation.*

### 4.7 How you vet a connection

(0.5.0) Placed right after §4.2; it replaces "How it works" (become a
member, create your vault, verify and connect), which is dropped.

> ## How you vet a connection
>
> 1. **Invite someone you know.** Every connection starts with a
>    personal invitation.
> 2. **Look each other over.** You each see who's on the other end,
>    and you both have to say yes.
> 3. **Match the code.** You'll both see the same unique code. Compare
>    it in person, or call them on a number you already know, before
>    you confirm.
>
> *Nothing happens unless you both choose it.*
>
> Organizations and AI agents need your approval too. An AI agent pairs
> with your vault, and you approve it from your phone. Soon, you'll be
> able to connect with organizations too, and nothing connects until
> you agree.

Notes:

- (0.6.0) The line on organizations doesn't say that the member sees
  what one wants: today they accept its invitation and see who it is
  (VAULT-MESSAGING §6.4, "Service connections").
- The steps follow the handshake (VAULT-MESSAGING §6.4): an
  invitation; the inviter sees the requester's name, the accepter the
  inviter's (the invitation's `hint.name`, if set); each approves; and
  the SAS (§6.3), compared before confirming. Neither side shares a
  profile before both approve, so step 2 says "who's on the other
  end", not "profile" (the owner, GC #32996).
- With in-person auto-approval on (`connections.auto_approve_in_person`,
  §10.8, off by default), the inviter's yes is given in advance for a
  10-minute invite; the accepter always approves, and the code is
  still shown.
- Step 3 sends people to an in-person check or a number they already
  know, because a matching code proves there is no one in the middle,
  not who the other person is.
- "Membership isn't open yet" now appears only in §4.8 and the hero
  and closing calls to action.

### 4.8 Where we are

> ## Where we are today
>
> VettID is in alpha. Most features are being tested on staging with
> test accounts only. Service Connections and Democratic Voting are
> still being built, and voting is paused. No production vault has
> been released, and membership isn't open yet.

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

> ## Start with the people you trust.
>
> [ Join the list ]
>
> We'll email you when membership opens, and send the occasional
> VettID update.

Notes:

- The privacy notice says the list is used "to tell you when
  membership opens and to send VettID updates", so the line says both.
  If the owner wants "nothing else", the privacy notice changes first,
  in the same release. `[FOUNDER INPUT]`

### 4.11 Page title and description

> **Title:** VettID — Your private trust network
>
> **Description:** AI can fake a voice, a face, a message. It can't
> fake a connection you've vetted. VettID is your private trust network
> of the people, organizations, services, and AI agents you trust.

### 4.12 /why: add the age of AI

The page's heading ("Why VettID") stays. A new section goes directly
under it, before the existing argument:

> ## Why now: the age of AI
>
> For years the deal online was simple and bad: hand over your data to
> take part. AI raises the stakes. What was collected about you can now
> be used to sound like you, write like you, and pass for you. And soon
> AI agents will act for you, which only works if they can do the job
> without holding your keys.
>
> None of that is a reason to fear AI. It's a reason to build a private
> trust network: the people, organizations, services, and AI agents
> you've vetted, each seeing only what you allow.

Notes:

- The page's existing mentions of voice cloning and of scoped,
  revocable credentials for agents stay; this section sets them up.
- A full pass on /why happens against the page source in the site
  repo, in the same change as the home page.

### 4.13 The other pages (0.6.0)

- **/why:** a paragraph on accounts, apps and guesswork before "The
  internet asks you to trade your privacy for participation."; "A
  private trust network is what you build with it." ends the paragraph
  under the comparison; "Verification runs both ways" and "Connections
  you can believe" are reworded; the "Help in your corner" card is
  removed.
- **/use-cases:** the ten use cases are grouped under People,
  Organizations and services, AI agents, and Your own vault. Their
  addresses (#private-connections and so on), texts and status lines
  stay, except the text of Private Connections.
- **/build, /about, llms.txt:** the term replaces the older
  descriptions.
- **Footer:** © 2026–2027.

Claims that are not used any more, and why:

| Not | Because | Instead |
|---|---|---|
| "Both ends prove who they are, every time, automatically" | A connection's own stolen, unlocked phone can still call as them, and a person can confirm the code without comparing it | "Only people you've connected with can reach you" |
| "No middleman" | The relay carries the traffic; it cannot read it | "Encrypted end to end, so nobody in the middle can read them" |
| "Who you know stays yours" | VettID could correlate timing between the relay and the vault hosts | "Your contact list stays in your vault, where we can't read it" |

## 5. What moves off the home page

Decided by the owner on 2026-12-22: content moves as suggested, and new
pages are created where none exists. Exact paths are settled against
the site repo.

| Content | Goes to |
|---|---|
| The feature cards not in §4.3, Location sharing among them | A new features page ("See everything VettID does") |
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

On /why, under "Where this goes": the card "A concierge in your
corner.", which opens "The digital concierge from our front page,
grown into its job" and ends "a concierge who reports to someone else
isn't a concierge, it's a chaperone." Once the home page drops
concierge, "from our front page" is false. Rewrite the card in the
same change, for example "Help in your corner. … Guidance that answers
to you alone, because help that reports to someone else isn't help,
it's surveillance."

(0.6.0) The "Help in your corner" card is removed as well.

Before shipping, search the site repo for "concierge" (pages, page
titles, descriptions, social cards, website/llms.txt, playbooks) and
the app store listings and README files.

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

Decided by the owner on 2026-12-23 (GC #32736, on the tweaks in
GC #32725):

6. **Hero:** no eyebrow; the new sub (§4.1).
7. **Cards** labeled People, Organizations and AI agents; the
   Organizations card as in §4.3; the promise line ends the section.

Decided by the owner on 2027-01-01 (GC #39701, on addendum 2):

8. **"Private trust network"** is how VettID is described on the site,
   in the words of §4.1, §4.2a, §4.11 and §4.13.

Still to confirm before shipping:

- Each status tag in §4.3, §4.8 and §4.9, against the live page and
  the release state on the day this ships, including "voting is
  paused" and the Encrypted Calls tag. `[FOUNDER INPUT]`
- That `connection.authenticate` (§4.3, "Ask a connection to sign") is
  in the alpha apps.
- The closing line of §4.10 and the privacy notice agree.
  `[FOUNDER INPUT]`
- **"No fake calls" (§4.3), for the owner.** Decision 1 stands for the
  headline ("a connection you've vetted"). §4.3's "no fake calls" is
  wider: a connection's own unlocked or stolen phone can still call as
  them. Keep it as decided, or say "no calls from strangers or spoofed
  numbers". `[FOUNDER INPUT]`

## 8. Alternates kept for reference

- "Thrive in the age of AI." / "Not sure what to trust anymore? Start
  with something that's yours. Your keys, your connections, your call."
- "The future isn't the problem. Building on someone else's foundation
  is."
