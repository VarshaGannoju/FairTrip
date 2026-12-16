import { CalendarClock, CheckCircle2, MapPin, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="space-y-12 py-6 sm:py-12">
      <section className="mx-auto max-w-3xl text-center">
        <Badge variant="teal">Group Travel · Fair Expense Splitting</Badge>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl sm:leading-tight">
          Plan trips together. Split stays fairly when friends join late or leave early.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
          TripSplit combines a multi-stop route map, member participation dates, time-based
          person-night splitting, and a minimal settlement plan with UPI QR codes in one clean app.
        </p>

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          {user ? (
            <Link to="/dashboard">
              <Button size="lg">Go to My Trips</Button>
            </Link>
          ) : (
            <>
              <Link to="/register">
                <Button size="lg">Get Started Free</Button>
              </Link>
              <Link to="/login">
                <Button variant="secondary" size="lg">
                  Log In
                </Button>
              </Link>
            </>
          )}
        </div>

        <p className="mt-5 text-xs text-slate-500">
          Demo account (seeded): <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-700">demo@tripsplit.dev</code> /{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-700">Demo@1234</code>
        </p>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="space-y-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            <MapPin className="h-5 w-5" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">Route & Itinerary Map</h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Plot every stop on an OpenStreetMap route, reorder legs, and see spend per stop and per
            day on a unified timeline.
          </p>
        </Card>

        <Card className="space-y-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-coral-50 text-coral-600">
            <CalendarClock className="h-5 w-5" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">Time-Based Splitting</h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Track each friend&apos;s join and leave dates. Hotel stays split by exact person-nights
            overlap using integer paise math.
          </p>
        </Card>

        <Card className="space-y-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">n-1 Settlements & UPI QR</h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Minimize transfers greedily, pay via UPI deep links or QR codes, and export a polished
            PDF summary of your trip.
          </p>
        </Card>
      </section>

      <Card className="flex flex-col items-start justify-between gap-4 bg-brand-900 text-white sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-200" />
          <div>
            <p className="text-sm font-semibold">Exact integer-paise accounting</p>
            <p className="text-xs text-brand-100">
              Every rupee is stored as integer paise so splits always sum cleanly to the last paisa.
            </p>
          </div>
        </div>
        {!user && (
          <Link to="/login" className="shrink-0">
            <Button variant="accent" size="sm">
              Try Goa Demo Trip
            </Button>
          </Link>
        )}
      </Card>
    </div>
  );
}
