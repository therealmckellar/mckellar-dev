---
title: "MCA CRM Setup: How to Structure Salesforce for Funders and ISOs"
seoTitle: "MCA CRM Setup: Salesforce for Funders & ISOs"
description: "How to structure a CRM for MCA funders and ISO shops: merchant accounts vs. submissions, ISO attribution, stipulation tracking, commissions, renewals, and syndication splits."
date: "June 10, 2026"
dateModified: "December 30, 2026"
category: "funding"
readTime: "6 min read"
author: "Richard McKellar"
tags:
  - "CRM Architecture"
  - "MCA Operations"
  - "My Commercial Funding"
  - "ISO Channel"
keywords:
  - "MCA CRM setup buildout"
  - "commercial lending Salesforce HubSpot"
  - "ISO commission tracking CRM"
---

A CRM for an MCA funder or ISO shop needs four things a standard sales pipeline does not have: a merchant account that holds many submissions and renewals, ISO intake with duplicate protection, underwriting stages that track stipulations, and commission and renewal tracking tied to each funded deal.

Once deal flow picks up across multiple ISOs, sales reps, and syndication partners, the CRM becomes the financial spine of the business. Stretch a generic sales pipeline or a set of spreadsheets to cover MCA and revenue-based financing (RBF) and the same problems show up: deals get double-submitted, renewal windows get missed, commission splits turn manual, and underwriters chase missing documents.

I have seen this across 15+ years in alternative business lending, at Whetstone Holdings (Everest Funding, Vader Funding, Granite Mountain Funding) and now as CRO of My Commercial Funding. More on that background is on my [profile page](/richard-mckellar), and help with this kind of buildout is part of [funding advisory](/funding-advisory).

## Why Out-of-the-Box CRMs Break in Alternative Lending

Standard B2B SaaS CRMs assume a simple linear deal: Lead → Discovery → Proposal → Closed Won. Commercial funding does not work like that. Every funded file carries interconnected moving parts:

- **One merchant, multiple submissions and renewals:** Returning borrowers should trigger automatic early-payoff and reload tracking—never look like a cold new lead.
- **ISO & Partner Attribution:** Submissions arrive from dozens of external brokerages with varying tier splits, clawback windows, and protection rules.
- **Underwriting Stipulation Loops:** Deals pause waiting on updated bank statements, merchant verification interviews, landlord checks, or UCC lookups.
- **Syndication & Ledger Splits:** Direct funders have to track funded amount, factor rate, RTR (right to receive), holdbacks, and participant shares cleanly down to the dollar.

If those objects live outside your CRM, reps fly blind and back-office staff spend hours reconciling CSV exports every Friday afternoon.

## Core Data Model for a High-Velocity Lending CRM

When building out Salesforce, HubSpot, or a custom funding CRM, I organize objects around four practical realities so reps, underwriters, and finance teams operate off the same source of truth:

### 1. Parent Account vs. Submission Deal Objects
Separating the **Merchant Entity** (EIN, legal name, DBA, owners, SIC/NAICS) from individual **Funding Applications** lets you see complete funding history, prior balances, NSF flags, and renewal timing immediately without cluttering active underwriting stages.

### 2. Automated ISO Intake & Duplicate Protection
When a broker emails a deal packet or submits via portal, automated parsing should check normalized EIN, legal name, and phone numbers against active protection windows right away. Good [AI intake triage](/blog/workflow-audits) catches duplicates in seconds instead of letting two reps burn goodwill quoting the same merchant.

### 3. Underwriting Staging & Clear Stipulation Tracking
Underwriters move faster when missing stips are explicit structured checklist fields—not buried in free-text notes. Connecting underwriting stage changes back to rep notifications and broker status emails eliminates constant "any update on this file?" calls.

### 4. Commission, Renewal & Portfolio Triggers
The highest-margin volume for most funding shops comes from renewals and repeat relationships. Tracking funded pay-down percentage inside the CRM allows automated renewal alerts at clear milestones (such as 50% or 60% paid in) while keeping commission splits auditable from Day One.

## Layering AI Safely Onto a Clean System of Record

Teams often ask whether they need to rip out Salesforce or rebuild their CRM from scratch to use AI. The answer is almost always **no**. Once your core CRM objects and underwriting states are cleanly structured, deploying targeted [Fractional FDE](/fractional-fde) automations—such as bank statement ingestion, deal-summary generation, and automated ISO status updates—gives reps immediate leverage inside the exact screens they already work in. See how that looks in practice across our [operational case studies](/case-studies).
