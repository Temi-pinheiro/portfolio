import { ogContentType, ogImage, ogSize } from '~~/lib/og';

export const alt = 'The ICP finder: find your ideal clients in ten questions, by Temitope Pinheiro';
export const size = ogSize;
export const contentType = ogContentType;

export default function OpengraphImage() {
  return ogImage({
    label: 'THE ICP FINDER',
    title: 'Find your ideal clients in ten questions.',
    path: '/icp',
  });
}
