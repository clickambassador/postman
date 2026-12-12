// The ten most common flows of each audience. Each step names an operation of the OpenAPI document; method and path
// come from there, and scripts/generate.mjs refuses a step the document does not allow (unknown operation, missing
// path value, body that fails its schema), so these examples cannot drift from the API.
//
// A value written "{campaignId}" is a variable: {{campaignId}} in the .http file, $CAMPAIGN_ID in the curl script.
// `save` takes a variable from the step's answer (curl scripts do it with jq; in a .http file you paste it at the top).

export const flows = [
  // ---------------------------------------------------------------- business
  {
    audience: "business",
    slug: "check-the-token",
    title: "Check the token, list what it can do, mint a narrower one",
    steps: [
      { op: "me.get", note: "Who the token acts as, its scopes and its daily spending cap." },
      { op: "operations.list", note: "Every operation, with audience, scope and flags. Needs no token." },
      {
        op: "tokens.create",
        note: "A read-only token for a reporting job. The secret is shown once.",
        body: { name: "Reporting job", scopes: ["campaigns:read", "analytics:read"] },
        save: { tokenId: "data.token.id" },
      },
      { op: "tokens.revoke", path: { id: "{tokenId}" } },
    ],
  },
  {
    audience: "business",
    slug: "create-and-publish-a-clipping-campaign",
    title: "Create a clipping campaign (paid per verified view) and publish it",
    steps: [
      {
        op: "campaigns.create",
        note: "A draft. Money is integer cents: cpmCents 500 pays 5.00 per thousand verified views.",
        body: {
          type: "clipping",
          name: "Spring launch clips",
          description: "Short clips of the spring launch video.",
          platforms: ["tiktok", "instagram"],
          currency: "USD",
          budgetCents: 500000,
          config: { cpmCents: 500 },
          brief: { objective: "Show the product in the first three seconds." },
          useDefaults: true,
        },
        save: { campaignId: "data.id" },
      },
      { op: "campaigns.publish", path: { id: "{campaignId}" }, dryRun: true, note: "Is the draft complete? Changes nothing." },
      { op: "campaigns.publish", path: { id: "{campaignId}" } },
      { op: "campaigns.get", path: { id: "{campaignId}" } },
    ],
  },
  {
    audience: "business",
    slug: "fund-a-campaign",
    title: "Fund a campaign's budget",
    steps: [
      { op: "campaigns.budget.get", path: { id: "{campaignId}" }, note: "Funded, earned, paid and remaining." },
      {
        op: "campaigns.fund",
        path: { id: "{campaignId}" },
        dryRun: true,
        note: "What funding 1,000.00 would do. Changes nothing.",
        body: { amountCents: 100000 },
      },
      {
        op: "campaigns.fund",
        path: { id: "{campaignId}" },
        note: "Moves money: the token needs money:write and the amount counts against its daily cap.",
        body: { amountCents: 100000 },
      },
    ],
  },
  {
    audience: "business",
    slug: "find-and-invite-creators",
    title: "Find creators and invite them to a campaign",
    steps: [
      { op: "creators.search", query: { platform: "tiktok", minFollowers: 10000, verified: true } },
      { op: "creators.get", path: { creatorId: "{creatorId}" } },
      {
        op: "invitations.create",
        body: {
          campaignId: "{campaignId}",
          target: { kind: "creators", creatorIds: ["{creatorId}"] },
          message: "We think your audience would like this.",
        },
      },
      { op: "invitations.list", query: { campaignId: "{campaignId}" } },
    ],
  },
  {
    audience: "business",
    slug: "review-applications",
    title: "Review the creators who applied to a campaign",
    steps: [
      { op: "participations.list", query: { campaignId: "{campaignId}", status: "pending_approval" } },
      { op: "participations.approve", path: { id: "{participationId}" } },
      { op: "participations.reject", path: { id: "{participationId}" }, body: { note: "Not a fit for this campaign." } },
    ],
  },
  {
    audience: "business",
    slug: "review-publications",
    title: "Review what creators published",
    steps: [
      { op: "publications.list", query: { campaignId: "{campaignId}", status: "submitted" } },
      { op: "publications.get", path: { id: "{publicationId}" }, note: "The post, its view history and fraud signals." },
      { op: "publications.review", path: { id: "{publicationId}" }, body: { decision: "approve" } },
    ],
  },
  {
    audience: "business",
    slug: "run-an-ambassador-campaign",
    title: "Run an ambassador campaign (paid per referral outcome) and report conversions",
    steps: [
      { op: "campaigns.program.connect", path: { id: "{campaignId}" }, body: { source: "managed" }, note: "Click Ambassador tracks the referrals itself." },
      { op: "campaigns.program.check", path: { id: "{campaignId}" } },
      { op: "campaigns.compensation.describe", path: { id: "{campaignId}" }, note: "One sentence saying what the saved terms pay." },
      {
        op: "conversions.report",
        note: "A purchase worth 49.00 by a customer who arrived with a creator's code. Repeating an eventId changes nothing.",
        body: { campaignId: "{campaignId}", externalCustomerId: "customer-42", kind: "purchase", creatorCode: "{creatorCode}", amountCents: 4900, currency: "USD", eventId: "order-1001", orderId: "1001" },
      },
      { op: "conversions.list", query: { campaignId: "{campaignId}" } },
    ],
  },
  {
    audience: "business",
    slug: "read-analytics-and-spend",
    title: "Read analytics, earnings and payouts",
    steps: [
      { op: "analytics.organization.get", query: { from: "2027-01-01", to: "2027-01-31" } },
      { op: "analytics.campaign.get", path: { id: "{campaignId}" }, query: { from: "2027-01-01", to: "2027-01-31" } },
      { op: "earnings.list", query: { limit: 50 }, note: "What creators earned from the organization's campaigns." },
      { op: "payouts.list", query: { limit: 50 } },
    ],
  },
  {
    audience: "business",
    slug: "message-a-creator",
    title: "Message a creator",
    steps: [
      { op: "conversations.start", body: { creatorId: "{creatorId}", subject: { type: "direct" } }, save: { conversationId: "data.id" } },
      { op: "messages.send", path: { id: "{conversationId}" }, body: { body: "Thanks for joining. The brief is in the campaign page." } },
      { op: "conversations.list", query: { unreadOnly: true } },
    ],
  },
  {
    audience: "business",
    slug: "buy-a-creator-package",
    title: "Buy a creator's package and approve the delivery",
    steps: [
      { op: "packages.get", path: { id: "{packageId}" } },
      {
        op: "orders.place",
        dryRun: true,
        note: "What the order would cost. Changes nothing.",
        body: { packageId: "{packageId}", tierName: "Standard", brief: "One 30-second clip showing the unboxing.", orderKey: "spring-launch-order-1" },
      },
      {
        op: "orders.place",
        note: "Moves money.",
        body: { packageId: "{packageId}", tierName: "Standard", brief: "One 30-second clip showing the unboxing.", orderKey: "spring-launch-order-1" },
        save: { orderId: "data.order.id" },
      },
      { op: "orders.get", path: { id: "{orderId}" } },
      { op: "orders.approve", path: { id: "{orderId}" }, note: "Accepts the delivery and releases the payment to the creator. Moves money." },
    ],
  },

  // ----------------------------------------------------------------- creator
  {
    audience: "creator",
    slug: "check-the-token-and-profile",
    title: "Check the token and update the public profile",
    steps: [
      { op: "me.get" },
      { op: "profile.get" },
      { op: "profile.update", body: { headline: "Tech clips, three times a week", availability: "open", listedPublicly: true } },
      { op: "profile.trust.get", note: "Level, verified views and approval rate, as businesses see them." },
    ],
  },
  {
    audience: "creator",
    slug: "add-and-verify-a-social-account",
    title: "Add a social account and prove it is yours",
    steps: [
      { op: "social_accounts.add", body: { platform: "tiktok", account: "yourhandle" }, save: { socialAccountId: "data.id" } },
      { op: "social_accounts.verification.start", path: { id: "{socialAccountId}" }, note: "Answers a code to put in the account's bio.", save: { code: "data.code" } },
      { op: "social_accounts.verification.check", path: { id: "{socialAccountId}" }, note: "Run it once the code is in the bio." },
      { op: "social_accounts.list" },
    ],
  },
  {
    audience: "creator",
    slug: "find-campaigns",
    title: "Find campaigns worth joining",
    steps: [
      { op: "marketplace.campaigns.search", query: { type: "clipping", platform: "tiktok", sort: "highest_cpm", availableOnly: true } },
      { op: "marketplace.recommendations.list" },
      { op: "public.campaigns.get", path: { id: "{campaignId}" }, note: "The public page of one campaign. Needs no token." },
      { op: "favorites.add", path: { kind: "campaign", targetId: "{campaignId}" } },
    ],
  },
  {
    audience: "creator",
    slug: "join-a-campaign",
    title: "Join a campaign",
    steps: [
      { op: "creator.campaigns.get", path: { id: "{campaignId}" } },
      { op: "creator.campaigns.join", path: { id: "{campaignId}" }, dryRun: true, note: "Am I eligible? Changes nothing.", body: { socialAccountIds: ["{socialAccountId}"] } },
      { op: "creator.campaigns.join", path: { id: "{campaignId}" }, body: { socialAccountIds: ["{socialAccountId}"], applicationNote: "I post tech clips daily." } },
      { op: "creator.campaigns.assets.list", path: { id: "{campaignId}" }, note: "The source material to clip." },
      { op: "creator.campaigns.list", query: { group: "clipping" } },
    ],
  },
  {
    audience: "creator",
    slug: "submit-a-publication",
    title: "Submit a post and follow its review",
    steps: [
      {
        op: "creator.publications.submit",
        dryRun: true,
        note: "Would this post be accepted? Changes nothing.",
        body: { campaignId: "{campaignId}", socialAccountId: "{socialAccountId}", url: "https://www.tiktok.com/@yourhandle/video/7300000000000000000" },
      },
      {
        op: "creator.publications.submit",
        body: { campaignId: "{campaignId}", socialAccountId: "{socialAccountId}", url: "https://www.tiktok.com/@yourhandle/video/7300000000000000000" },
        save: { publicationId: "data.id" },
      },
      { op: "creator.publications.get", path: { id: "{publicationId}" } },
      { op: "creator.publications.list", query: { limit: 25 } },
    ],
  },
  {
    audience: "creator",
    slug: "share-referral-links",
    title: "Get referral links and see what they bring",
    steps: [
      { op: "creator.campaigns.list", query: { group: "ambassador" } },
      { op: "referral_links.list" },
      { op: "referral_links.get", path: { participationId: "{participationId}" }, note: "The link, the code, clicks and conversions." },
      { op: "creator.analytics.performance.get", query: { from: "2027-01-01", to: "2027-01-31" } },
    ],
  },
  {
    audience: "creator",
    slug: "track-earnings",
    title: "Track earnings and balance",
    steps: [
      { op: "creator.balance.get", note: "Pending, approved, available and paid, in integer cents." },
      { op: "creator.ledger.list", query: { status: "available", limit: 50 } },
      { op: "creator.analytics.overview.get", query: { from: "2027-01-01", to: "2027-01-31" } },
    ],
  },
  {
    audience: "creator",
    slug: "get-paid",
    title: "Set up payouts and request one",
    steps: [
      { op: "payout_profile.get" },
      { op: "payout_methods.list" },
      { op: "payout_account.onboarding.start", note: "Answers a URL a person must open in a browser." },
      { op: "creator.payouts.request", dryRun: true, note: "What a payout of 50.00 would do. Changes nothing.", body: { amountCents: 5000 } },
      { op: "creator.payouts.request", note: "Moves money: the token needs money:write.", body: { amountCents: 5000 } },
      { op: "creator.payouts.list" },
    ],
  },
  {
    audience: "creator",
    slug: "sell-packages-and-fulfil-orders",
    title: "Sell a package and fulfil an order",
    steps: [
      {
        op: "packages.create",
        body: {
          title: "One TikTok clip",
          description: "A 30-second clip of your product, posted to my account.",
          platform: "tiktok",
          tiers: [{ name: "Standard", priceCents: 15000, deliveryDays: 5, revisions: 1 }],
        },
      },
      { op: "creator.orders.list", query: { status: "requested" } },
      { op: "creator.orders.accept", path: { id: "{orderId}" } },
      { op: "creator.orders.deliver", path: { id: "{orderId}" }, body: { url: "https://www.tiktok.com/@yourhandle/video/7300000000000000001" } },
    ],
  },
  {
    audience: "creator",
    slug: "answer-invitations-and-messages",
    title: "Answer invitations, messages and notifications",
    steps: [
      { op: "creator.invitations.get", path: { token: "{invitationToken}" } },
      { op: "creator.invitations.accept", path: { token: "{invitationToken}" } },
      { op: "creator.conversations.list" },
      { op: "creator.messages.send", path: { id: "{conversationId}" }, body: { body: "Thanks, I will post on Friday." } },
      { op: "creator.notifications.list", query: { unreadOnly: true } },
      { op: "creator.notifications.mark_read", body: {} },
    ],
  },
];
