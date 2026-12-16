import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { getApiErrorMessage } from '../api/client';
import { ErrorBanner } from '../components/ErrorBanner';
import { Avatar, Button, Card, Input, useToast } from '../components/ui';
import { useAuth } from '../context/AuthContext';

const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  upiId: z
    .string()
    .optional()
    .refine((v) => !v || /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(v), {
      message: 'UPI ID must look like name@bank'
    })
});

type ProfileForm = z.infer<typeof profileSchema>;

export function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { toast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    values: {
      name: user?.name ?? '',
      upiId: user?.upiId ?? ''
    }
  });

  const onSubmit = async (values: ProfileForm) => {
    setServerError(null);
    try {
      await updateProfile({
        name: values.name,
        upiId: values.upiId?.trim() ? values.upiId.trim() : null
      });
      toast('Profile & UPI ID updated.', 'success');
    } catch (err) {
      setServerError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Profile & UPI Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Save your UPI ID so friends can pay you directly via UPI deep links and QR codes.
        </p>
      </div>

      <Card padding="lg" className="space-y-5">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <Avatar name={user?.name ?? 'User'} size="lg" />
          <div>
            <p className="font-semibold text-slate-900">{user?.name}</p>
            <p className="text-xs text-slate-500">{user?.email}</p>
          </div>
        </div>

        <ErrorBanner message={serverError} />

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Email" type="email" value={user?.email ?? ''} disabled />

          <Input
            label="Full Name"
            type="text"
            error={errors.name?.message}
            {...register('name')}
          />

          <Input
            label="UPI ID"
            type="text"
            className="font-mono"
            placeholder="yourname@okicici"
            hint="Leave blank to remove your UPI ID."
            error={errors.upiId?.message}
            {...register('upiId')}
          />

          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Profile'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
