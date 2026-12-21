import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Mail, Trash2, UserPlus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { Modal } from '../../components/ui/Modal';
import { useCollaborators, useResearchers } from '../../hooks/queries';
import { api } from '../../services/api';
import { errorMessage } from '../../services/errors';

export function CollaboratorsModal({
  open,
  onClose,
  experimentId,
  isOwner,
}: {
  open: boolean;
  onClose: () => void;
  experimentId: number;
  isOwner: boolean;
}) {
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const collabsQ = useCollaborators(open ? experimentId : NaN);
  const researchersQ = useResearchers(open && isOwner);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['collaborators', experimentId] });
    qc.invalidateQueries({ queryKey: ['experiment', experimentId] });
    qc.invalidateQueries({ queryKey: ['experiments'] });
  };

  const add = useMutation({
    mutationFn: (targetEmail: string) => api.addCollaborator(experimentId, targetEmail.trim()),
    onSuccess: (c) => {
      refresh();
      setEmail('');
      setError('');
      toast.success(`${c.name} added as a collaborator`);
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: (userId: number) => api.removeCollaborator(experimentId, userId),
    onSuccess: () => {
      refresh();
      toast.success('Collaborator removed');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const submit = () => {
    setError('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid researcher email address.');
    add.mutate(email);
  };

  const currentEmails = new Set((collabsQ.data ?? []).map((c) => c.email.toLowerCase()));
  const availableResearchers = (researchersQ.data ?? []).filter(
    (r) => !currentEmails.has(r.email.toLowerCase()),
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Research collaborators"
      description={
        isOwner
          ? 'Invite other registered researchers to upload images, run analyses, and save corrections on this experiment.'
          : 'Researchers collaborating on this experiment. Only the owner can add or remove members.'
      }
      footer={<Button variant="ghost" onClick={onClose}>Close</Button>}
    >
      <div className="space-y-5">
        {isOwner && (
          <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-3 rounded-2xl border border-border bg-muted/40 p-4">
            {availableResearchers.length > 0 && (
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-foreground">Choose a registered researcher</span>
                <select
                  aria-label="Choose a registered researcher"
                  value={availableResearchers.some((r) => r.email === email) ? email : ''}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError('');
                  }}
                  className="input"
                >
                  <option value="">Select a researcher…</option>
                  {availableResearchers.map((r) => (
                    <option key={r.id} value={r.email}>
                      {r.name} ({r.email})
                    </option>
                  ))}
                </select>
              </label>
            )}
            <Field
              label="Collaborator email"
              type="email"
              icon={<Mail className="h-4 w-4" />}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="colleague@lab.edu"
              error={error}
            />
            <Button
              type="submit"
              size="sm"
              variant="primary"
              loading={add.isPending}
              icon={<UserPlus className="h-4 w-4" />}
            >
              Add collaborator
            </Button>
          </form>
        )}

        <div>
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Users className="h-3.5 w-3.5" /> Current collaborators ({collabsQ.data?.length ?? 0})
          </p>
          {collabsQ.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading collaborators…</p>
          ) : !collabsQ.data?.length ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-4 text-sm text-muted-foreground">
              No collaborators added yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {collabsQ.data.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{c.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{c.email}</p>
                  </div>
                  {isOwner && (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Remove ${c.name}`}
                      loading={remove.isPending && remove.variables === c.userId}
                      onClick={() => remove.mutate(c.userId)}
                      icon={<Trash2 className="h-3.5 w-3.5 text-rose-700" />}
                    >
                      Remove
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
}
