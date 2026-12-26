import { PublicMenuClient } from '@/components/PublicMenuClient';
import { DEMO_CATEGORIES, DEMO_RESTAURANT } from '@/lib/demo-data';

export const metadata = {
  title: 'Live Demo Menu — Spice Garden Bistro | MenuQR SaaS',
};

export default function DemoMenuPage() {
  return (
    <PublicMenuClient
      restaurant={DEMO_RESTAURANT}
      categories={DEMO_CATEGORIES}
      tableLabel="Table 4 (Demo)"
      showLangSwitch={true}
      removeBranding={false}
    />
  );
}
