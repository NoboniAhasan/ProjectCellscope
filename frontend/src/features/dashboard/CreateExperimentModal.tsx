import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { toast } from 'sonner';
import { Button } from '../../components/ui/Button';
import { Field, TextArea } from '../../components/ui/Field';
import { Modal } from '../../components/ui/Modal';
import { api } from '../../services/api';
import { errorMessage } from '../../services/errors';

export const experimentSchema = z.object({
  title: z.string().trim().min(3, 'Give your experiment a title (3+ characters)').max(120),
  description: z.string().max(500, 'Keep the description under 500 characters').optional(),
  sampleReference: z.string().max(60).optional(),
});
type Values = z.infer<typeof experimentSchema>;

export function CreateExperimentModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState('');
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(experimentSchema) });

  const submit = async (v: Values) => {
    setError('');
    try {
      const e = await api.createExperiment(v);
      await qc.invalidateQueries({ queryKey: ['experiments'] });
      toast.success('Experiment created');
      reset();
      onClose();
      navigate(`/experiments/${e.id}`);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New experiment"
      description="Group your images and analyses under one experiment."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={isSubmitting} onClick={handleSubmit(submit)}>
            Create experiment
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        <Field label="Title" placeholder="e.g. HeLa nuclei, 24 h treatment" error={errors.title?.message} {...register('title')} />
        <TextArea label="Description (optional)" placeholder="What are you studying?" error={errors.description?.message} {...register('description')} />
        <Field label="Sample reference (optional)" placeholder="e.g. SMP-014" error={errors.sampleReference?.message} {...register('sampleReference')} />
        {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
