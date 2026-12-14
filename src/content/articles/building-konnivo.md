---
title: "Building Konnivo: from a founder's framework to a live directory in three weeks"
description: "How I worked with Konnivo's founder from the first brief to launch: shaping what the directory should be, how it can make money without selling trust, and how the site and its admin actually work."
date: 2026-12-13
format: essay
tags: [konnivo, client-work, building, lagos, nextjs]
image: /articles/building-konnivo/cover.jpg
links:
  - label: Konnivo
    url: https://www.konnivo.world
---

[Konnivo](https://www.konnivo.world) went live on 5 December. It's a free, curated guide to the businesses worth knowing in Lagos and Abuja: beauty, wellness, style, hospitality and more, picked by people who've actually been. Anyone can browse it without an account. An account lets you save places, leave reviews and unlock the offers businesses give Konnivo's members.

I worked on it with Simi, Konnivo's founder, from her first brief to launch day. On paper my job was the web app. In practice a lot of it was helping decide what Konnivo should be, what it shouldn't be yet, and how it can make money one day without selling the one thing a directory has: people's trust that the listings are real picks.

This is how that went, what we built, and how it works.

## Where it started

Simi didn't come with a vague idea. She came with a framework: a document called "Discovery Categories & How They Work", a register of vendors she'd already been gathering, and a clear sense of who Konnivo was for. I think the first thing I asked her was, "So, a directory for the girls?" That stuck with both of us, and honestly, it became my north star for the creative direction.

What she didn't have yet was the shape of the product: what a visitor sees first, what needs an account and what doesn't, where her own judgement shows up on the page, and what would have to exist behind the scenes for her to run it day to day without a developer. Giving her that autonomy was very important to me, because I wanted to create something she could keep pouring herself into.

I had a first version working the day after we started, on 13 November: a plain Lagos directory with reviews, built from her vendor list. It was there to give us something real to argue about, not to launch.

## Shaping the direction

Most of the decisions that made Konnivo what it is weren't technical. A few of the ones I'm glad we got right:

**Seven worlds, not fifty categories.** Simi's principle was a small number of top-level categories, each with its own name and personality: The Glam Room, Wellness & Fitness, Style, Space & Structure, Products & Brands, Dine & Dwell, Biz & Beyond and Passport Diaries. Anything narrower (braids, lashes, padel, pilates) became a filter chip inside a category instead of a category of its own. That kept the home page calm and made the site easier to grow: a new kind of business is a new chip, not a redesign.

![The Glam Room category page on Konnivo, with chips for makeup, hair, braids, nails and lashes, a Near filter and listing cards](/articles/building-konnivo/glam-room.jpg "The Glam Room, one of Konnivo's seven categories. Makeup, hair, braids, nails and lashes are chips inside it, and Near reorders the list instead of hiding anything.")

**Widening The Glam Room.** When we mapped her existing vendors and new leads onto the categories, most of the beauty businesses had nowhere to go. I suggested widening The Glam Room to cover all of beauty (makeup, hair, braids, nails, lashes and brows) rather than splitting it into thinner categories that would each look empty at launch.

**Cutting what wasn't ready.** The framework had an eighth category for events, The Social Scene. It had no vendors and no chips yet, so we took it out for launch rather than ship an empty room. The data model still supports events for when it comes back. Abuja went the other way: it had been hidden, and we brought it in, because a Lagos and Abuja guide is a stronger promise than a Lagos one with a footnote.

**Browsing is free and open.** You don't need an account to look at anything. That's a deliberate choice for a discovery product: the first visit has to be useful, or there isn't a second one.

**Introductions go through Konnivo.** Part of Simi's model is that Konnivo connects people, not just lists them. So a request for an introduction comes to her, not straight to the business, and enquiries from vendors abroad don't need an account at all.

**One number to judge the launch by.** Before launch we agreed on what success means, in Simi's words: unique visitors who take a meaningful action, meaning a WhatsApp, call or booking click, or an introduction request. Everything we track serves that number, and the admin shows it to her.

**No dark patterns.** I told her my goal was to make the site sticky without trapping anyone in it. We were building a business on trust, and I'm glad I convinced her that, at least in this version, Konnivo is a passageway to the next place, not a stand-in for it.

## How it can make money without selling trust

A curated directory lives or dies on whether people believe the picks. The moment a visitor suspects the top result is there because someone paid, the whole thing is worth less. So the money conversation started from that constraint, not from a pricing page.

What we built into launch:

- **Sponsored placements, always labelled and kept separate.** They can't touch ranking, ratings, reviews or Founder's Favourites, and that isn't just a policy: the data model has no field that could do it. A sponsor can buy visibility in a labelled slot. Nobody can buy a better rating.
- **KONNIVO offers.** Businesses give Konnivo members a one-off discount on a first visit or order. The code only appears once you're signed in. It gives people a reason to make an account and gives businesses a way to measure what Konnivo sends them. Simi was relentless here: she lined up offer codes from businesses before launch, before we even had anything to show them.

![A Konnivo listing for Kasa Greens, with product photos, a Founder's Favourite badge, Book online, WhatsApp, Instagram and Website buttons, and a KONNIVO offer box](/articles/building-konnivo/listing.jpg "A listing. The KONNIVO offer sits under the contact buttons, and the code itself only appears once you're signed in.")

What comes next, once there are numbers to back it up:

- **Paid tools for businesses**, such as extra profile features or insight into how people find them. Never better ratings or placement in the curated lists.
- **Aggregated insights for vendors**: what people search for, which areas they look in, what they click. Konnivo already collects this for its own admin, so it's a product waiting to be packaged.
- **Qualified referrals and introductions**, charged only once the tracking has proved that Konnivo really sends business. That's why the launch metric matters: it's the evidence a referral fee would rest on.
- **Sponsored guides and seasonal campaigns**, labelled the same way sponsored placements are.
- **Affiliate commissions**, disclosed on the page wherever they apply.
- **Onboarding services** for businesses that need help looking their best before they're listed.

**Guides** are already out and part of the experience. For the rest, I thought it best to build trust and make Konnivo a bit of a household name before we start selling to vendors, so that when we do, we sell with numbers that can be verified. Once that's done, releases will go out in related bunches: **onboarding services, paid tools and insights**, for example, would go out together.

## How the build works

I designed and built the web app; the brand (logo, colours, type) came from Konnivo's own brand guide. It went from a first commit on 12 November to launch on 5 December, with the design pass after her brand guide arrived on 23 November.

![Two phone screenshots of Konnivo: the home page with search and Popular this week, and the Hutano Studio listing](/articles/building-konnivo/phone.jpg "Konnivo on a phone: the home page, with Popular this week drawn from real visits, and a listing.")

**Two kinds of data, two homes.** Listings live in Sanity, a content platform, because they're edited content: descriptions, photos, areas, offers. People and what they do (accounts, reviews, saved places, enquiries, activity) live in Supabase, a Postgres database with row-level security, so each member can only touch their own data and the server checks every write.

**An admin built for the founder, not for a developer.** Simi runs Konnivo from an internal page. She reviews new vendor leads, approves or rejects them, edits listings, uploads and orders photos, manages editorials, travel guides and categories, sets offers and reads her numbers. She never has to open Sanity's own editor. Going live needs a description and at least one way to contact the business, and the server checks it.

**"Fill from the web".** Adding a business by hand is slow, so the admin backend can research one for her. It reads the business's own pages and returns suggested details (description, links, area, prices), each with a numbered source. It never saves anything by itself: she ticks what to keep, and anything that would overwrite what's already there starts unticked. Before launch we used the same approach to rewrite 222 listing descriptions as two or three lines about the business itself, and to bring in photos from businesses' own websites and booking pages (never from Instagram).

**"Near you" without a maps bill.** Lagos areas are grouped into zones (Island, Mainland), so the site ranks nearby businesses first by area and zone instead of filtering everything else out. There's no maps API to pay for at launch, and real distance can come later.

**Sign-in by code, no passwords.** You type your email and get a code. There's nothing to forget and nothing to leak.

**Measurement that respects consent.** Clicks are tracked against a fixed plan (anything not on the plan is dropped, and no personal details go in), and analytics run without cookies until a visitor accepts them. "Popular this week" on the home page comes from what people actually opened in the last seven days, with Simi's own picks filling the gaps. It was important to me that nothing was faked. We're building a trust layer with our users: it's an app for them, made by a user like them.

**The details people notice without knowing why.** Link previews are generated for every business and category, so a shared Konnivo link shows the place's photo and name. The logo reveal on the home page is rebuilt from the brand's own vector paths, not a video. The Help Centre carries Simi's 51 answers word for word, searchable. Passport Diaries travel guides only go live once the creator who wrote them has approved the page.

![The link preview card for Cil Beauty: the business's photo with the Konnivo logo, its category, name and area](/articles/building-konnivo/link-preview.jpg "What a shared listing looks like in a chat or on X, made from the business's own photo, name, category and area.")

At launch, 217 businesses were live across seven categories.

## What Simi says

> One thing I particularly appreciated was how well-informed I was at every stage. Any questions or concerns I had were addressed, and I was always guided through anything that required my input or support. The entire process, including the final handover, was seamless.
>
> I'm genuinely grateful that you were always willing to go the extra mile whenever necessary. Building this together was such a special experience, and I couldn't have asked for a better team to bring it to life.
>
> I'm always excited about creating something new, so hopefully this is just the beginning of many more collaborations. After all, I'd much rather be creating than just consuming!
>
> Simi, founder of Konnivo · SIMZSCO Advisory

## What I'd tell another founder

When you're building a product, it's usually easier to decide what you won't offer than what you will, so you have hard limits and things you won't bother with. You also need to decide who you are offering to, but it might be easier to decide who you are not offering to.

These, in my opinion, are the best guardrails you can use to make sure you're building something that you know you want to build in the best way you know how to build it, and for the people that you think will benefit from this the most.

I believe less is more, and in the product world it matters even more, because I think people should be more subtractive than additive. The life cycle of a program or a web app is not short-lived. At least the good ones aren't. Offering everything out of the gate would just not work in the best way because you could overwhelm your users.

Offer the most important things you think your users, your ICP, require from your product, and then, as the years go by, actually look at what your users are using your website for. Look at the analytics, look at the numbers, and then make decisions for future features off of these numbers. Don't build because you feel like building. I know you are the owner of the product, but the second it leaves your mind and goes out into the world, the users become its owners. You build for them, not for you.

Konnivo is live at [konnivo.world](https://www.konnivo.world). If you run a business in Lagos or Abuja that belongs on it, there's a way to get listed on the site.
