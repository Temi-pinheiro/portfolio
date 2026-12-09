// The ICP finder at /icp: the questions' fixed choices and the server's checks
// on what comes back. Shared by the page (components/Icp) and its function
// (netlify/functions/icp.mts), so it stays free of the DOM and of
// dependencies. Built on the same lines as lib/intake.ts.

export const CRAFTS = [
  'Design',
  'Development',
  'Marketing',
  'Writing and content',
  'Video and photography',
  'Consulting and strategy',
  'Coaching and training',
  'Operations and admin',
  'Sales and lead generation',
  'Finance and bookkeeping',
  'Data and AI',
  'Something else',
] as const;

export const CLIENTS_SO_FAR = [
  'No paying clients yet',
  'Friends and referrals',
  'Solo founders and freelancers',
  'Small local businesses',
  'Startups',
  'Agencies, as a subcontractor',
  'Mid-size companies',
  'Large companies',
  'Nonprofits or public sector',
] as const;

export const PRICE_BANDS = [
  'Under $500',
  '$500–2,000',
  '$2,000–10,000',
  '$10,000–50,000',
  'Over $50,000',
  'Not sure yet',
] as const;

export const PRICING = [
  'By the hour',
  'Fixed price per project',
  'Monthly retainer',
  'Packages',
  'A share of results',
] as const;

export const REACH = ['People near me', 'Anywhere in my country', 'Anywhere, remotely'] as const;

export const WANTS = [
  'Higher fees',
  'Steady, repeat work',
  'Work I enjoy more',
  'My first paying clients',
  'Less chasing and haggling',
  'Room to grow a team',
] as const;

export type IcpAnswers = {
  name: string;
  brand: string;
  website: string;
  craft: string;
  craftOther: string;
  services: string;
  strengths: string;
  industries: string;
  clients: string[];
  bestClient: string;
  worstClient: string;
  price: string;
  pricing: string[];
  based: string;
  reach: string;
  wants: string[];
  notes: string;
};

export const EMPTY_ICP: IcpAnswers = {
  name: '',
  brand: '',
  website: '',
  craft: '',
  craftOther: '',
  services: '',
  strengths: '',
  industries: '',
  clients: [],
  bestClient: '',
  worstClient: '',
  price: '',
  pricing: [],
  based: '',
  reach: '',
  wants: [],
  notes: '',
};

// Character limits for the typed answers. The form uses them as maxLength.
export const ICP_LIMITS = {
  name: 120,
  brand: 120,
  website: 300,
  craftOther: 80,
  services: 1200,
  strengths: 1200,
  industries: 800,
  bestClient: 1000,
  worstClient: 1000,
  based: 120,
  notes: 800,
} as const;

type TextField = keyof typeof ICP_LIMITS;
const REQUIRED_TEXT: ReadonlySet<TextField> = new Set(['name', 'services', 'strengths', 'based']);

const CHOICES = { craft: CRAFTS, price: PRICE_BANDS, reach: REACH } as const;
const MULTI = { clients: CLIENTS_SO_FAR, pricing: PRICING, wants: WANTS } as const;

export type IcpError = { field: keyof IcpAnswers };

// Checks a submission and returns it cleaned, or the first field that's
// wrong. Unknown keys are dropped.
export const checkIcpAnswers = (body: unknown): IcpAnswers | IcpError => {
  if (!body || typeof body !== 'object') return { field: 'name' };
  const input = body as Record<string, unknown>;
  const out = { ...EMPTY_ICP, clients: [], pricing: [], wants: [] } as IcpAnswers;

  for (const field of Object.keys(ICP_LIMITS) as TextField[]) {
    const raw = input[field];
    const value = typeof raw === 'string' ? raw.trim() : '';
    if ((!value && REQUIRED_TEXT.has(field)) || value.length > ICP_LIMITS[field]) {
      return { field };
    }
    out[field] = value;
  }

  for (const field of Object.keys(CHOICES) as (keyof typeof CHOICES)[]) {
    const value = input[field];
    const allowed: readonly string[] = CHOICES[field];
    if (typeof value !== 'string' || !allowed.includes(value)) return { field };
    out[field] = value;
  }
  if (out.craft === 'Something else' && !out.craftOther) return { field: 'craftOther' };

  for (const field of Object.keys(MULTI) as (keyof typeof MULTI)[]) {
    const value = input[field];
    const allowed: readonly string[] = MULTI[field];
    if (value === undefined) continue;
    if (
      !Array.isArray(value) ||
      value.length > allowed.length ||
      value.some((item) => typeof item !== 'string' || !allowed.includes(item))
    ) {
      return { field };
    }
    out[field] = [...new Set(value as string[])];
  }
  if (out.clients.length === 0) return { field: 'clients' };

  return out;
};

// The answers as labelled plain text: for the prompt, and for Temi's email.
export const icpAnswersAsText = (a: IcpAnswers): [string, string][] => {
  const or = (value: string, none = 'Not given') => value || none;
  const list = (items: string[]) => items.join('; ') || 'Not given';
  return [
    ['Name', a.name],
    ['Business or brand', or(a.brand)],
    ['Website or portfolio', or(a.website)],
    ['What they sell, mostly', a.craft === 'Something else' ? a.craftOther : a.craft],
    ['Their services, in their words', a.services],
    ['What they’re best at', a.strengths],
    ['Industries they know from the inside', or(a.industries)],
    ['Who they’ve worked for so far', list(a.clients)],
    ['Their best client', or(a.bestClient)],
    ['Their worst client', or(a.worstClient)],
    ['A typical project or month costs a client', a.price],
    ['How they charge', list(a.pricing)],
    ['Where they’re based', a.based],
    ['Who they can work with', a.reach],
    ['What they want from their next clients', list(a.wants)],
    ['Anything else', or(a.notes)],
  ];
};
