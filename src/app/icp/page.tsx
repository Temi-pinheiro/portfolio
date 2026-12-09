import type { Metadata } from 'next';
import { IcpPage } from '~~/components/Icp';

// The ICP finder: a free tool for freelancers, consultants and small studios.
// Unlike /mariposa/intake it's in the sitemap, so search can find it.
const title = 'Find your ideal clients in ten questions';
const description =
  'A free ICP finder for freelancers, consultants and small studios. Tell me what you sell and what you’re best at, and get a read on who to sell to, where to find them and what to say first.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/icp' },
  openGraph: {
    title: `${title} | Temi Pinheiro`,
    description,
    url: 'https://temipinheiro.com/icp',
  },
};

export default function IcpFinderPage() {
  return <IcpPage />;
}
