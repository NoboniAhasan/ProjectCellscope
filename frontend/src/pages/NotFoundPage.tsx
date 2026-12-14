import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { buttonVariants } from '../components/ui/Button';

export default function NotFoundPage() {
  return (
    <div className="page-heading mx-auto max-w-5xl" data-tone="sand" data-image="amber">
      <h1 className="max-w-lg text-4xl sm:text-5xl">Lost in the field of view</h1>
      <p className="mt-4 text-muted-foreground">We couldn’t find the page you were looking for.</p>
      <Link to="/" className={buttonVariants({ variant: 'primary', className: 'mt-6' })}>
        Back to home <ArrowUpRight size={16} />
      </Link>
    </div>
  );
}
