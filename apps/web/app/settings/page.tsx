export const dynamic = 'force-dynamic';

import { getWeights } from '@/lib/db/queries/settings';
import { WeightsForm } from './weights-form';
import { PageHeading } from '@/components/ui';

export default function SettingsPage() {
  const weights = getWeights();
  return (
    <>
      <PageHeading
        overline="Configuration"
        title="Settings"
        subtitle="Tune the True Value formula weights. Saving triggers a full recompute across all players."
      />
      <WeightsForm initialWeights={weights} />
    </>
  );
}
