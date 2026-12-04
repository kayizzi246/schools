import { Button } from '@/components/ui/button';

export default function HomePage() {
  return (
    <main className="container-page py-16">
      <h1 className="text-3xl font-bold">
        EDUCATION<span className="text-orange">LISTING</span>
      </h1>
      <p className="mt-2 text-muted">Project skeleton is running.</p>
      <Button className="mt-6">Search</Button>
    </main>
  );
}
