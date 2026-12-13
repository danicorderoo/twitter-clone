import type { Metadata } from 'next';
import { HomeTabs } from '@/features/tweets/HomeTabs';

export const metadata: Metadata = { title: 'Home' };

export default function HomePage() {
  return <HomeTabs />;
}
