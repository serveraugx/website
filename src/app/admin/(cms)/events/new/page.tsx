import { actor } from '@/lib/admin/guard';
import { PageHeader } from '@/components/admin/ui';
import EventForm from '../EventForm';

export default async function NewEvent() {
  const user = await actor('AUTHOR');
  return (
    <div>
      <PageHeader title="New event" back={{ href: '/admin/events', label: 'Events' }} />
      <EventForm event={null} user={user} />
    </div>
  );
}
