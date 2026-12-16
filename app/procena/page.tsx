import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth';
import PageHero from '@/components/PageHero';
import ProcenaForm from './ProcenaForm';

export const metadata: Metadata = { title: 'AI procena kartice' };
export const dynamic = 'force-dynamic';

// Samostalna procena: slikaš karticu i saznaš koliko otprilike vredi, bez postavljanja oglasa.
export default async function Procena() {
  const { user } = await requireUser('/procena');
  return (
    <>
      <PageHero
        kicker="AI procena kartice"
        title="Koliko vredi tvoja kartica?"
        lead="Slikaj karticu. AI je prepozna, pogleda nedavne prodaje i kaže okvirnu cenu u dinarima i evrima. Besplatno, bez postavljanja oglasa."
      />
      <div className="page" style={{ maxWidth: 760 }}>
        <ProcenaForm userId={user.id} />
      </div>
    </>
  );
}
